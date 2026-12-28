package com.humsafar.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;

import androidx.core.app.NotificationCompat;
import androidx.media.app.NotificationCompat.MediaStyle;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import android.support.v4.media.MediaMetadataCompat;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Foreground media service: keeps playback important to the system while the
 * screen is locked or the app is minimised, and shows the media notification
 * (artwork, title, Previous / Play-Pause / Next) in the shade and on the lock
 * screen. Button taps are forwarded to the web player through the plugin.
 */
public class MediaPlaybackService extends Service {

    public static final String ACTION_UPDATE = "com.humsafar.app.MEDIA_UPDATE";
    public static final String ACTION_PREV = "com.humsafar.app.MEDIA_PREV";
    public static final String ACTION_PLAY_PAUSE = "com.humsafar.app.MEDIA_PLAY_PAUSE";
    public static final String ACTION_NEXT = "com.humsafar.app.MEDIA_NEXT";

    private static final String CHANNEL_ID = "humsafar_media";
    private static final int NOTIFICATION_ID = 1001;

    public interface ActionListener {
        void onMediaAction(String action, long positionMs);
    }

    private static volatile ActionListener listener;

    public static void setActionListener(ActionListener l) {
        listener = l;
    }

    public static Intent updateIntent(
            Context ctx, String title, String artist, String album,
            String artworkUrl, String state, long durationMs, long positionMs) {
        Intent intent = new Intent(ctx, MediaPlaybackService.class);
        intent.setAction(ACTION_UPDATE);
        intent.putExtra("title", title == null ? "" : title);
        intent.putExtra("artist", artist == null ? "" : artist);
        intent.putExtra("album", album == null ? "" : album);
        intent.putExtra("artworkUrl", artworkUrl);
        intent.putExtra("state", state == null ? "none" : state);
        intent.putExtra("durationMs", durationMs);
        intent.putExtra("positionMs", positionMs);
        return intent;
    }

    private MediaSessionCompat session;
    private String title = "";
    private String artist = "";
    private String album = "";
    private String artworkUrl = null;
    private String state = "none";
    private long durationMs = 0;
    private long positionMs = 0;
    private Bitmap artwork = null;
    private PowerManager.WakeLock wakeLock = null;
    private BroadcastReceiver receiver = null;
    private final ExecutorService loader = Executors.newSingleThreadExecutor();

    private void fire(String action, long pos) {
        ActionListener l = listener;
        if (l != null) {
            l.onMediaAction(action, pos);
        }
    }

    @Override
    public void onCreate() {
        super.onCreate();
        createChannel();
        session = new MediaSessionCompat(this, "HumSafarMedia");
        session.setCallback(new MediaSessionCompat.Callback() {
            @Override
            public void onPlay() {
                fire("playpause", positionMs);
            }

            @Override
            public void onPause() {
                fire("playpause", positionMs);
            }

            @Override
            public void onSkipToNext() {
                fire("next", positionMs);
            }

            @Override
            public void onSkipToPrevious() {
                fire("previous", positionMs);
            }

            @Override
            public void onSeekTo(long pos) {
                fire("seek", pos);
            }

            @Override
            public void onStop() {
                fire("stop", positionMs);
            }
        });
        session.setActive(true);

        receiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                String action = intent.getAction();
                if (ACTION_PREV.equals(action)) {
                    fire("previous", positionMs);
                } else if (ACTION_PLAY_PAUSE.equals(action)) {
                    fire("playpause", positionMs);
                } else if (ACTION_NEXT.equals(action)) {
                    fire("next", positionMs);
                }
            }
        };
        IntentFilter filter = new IntentFilter();
        filter.addAction(ACTION_PREV);
        filter.addAction(ACTION_PLAY_PAUSE);
        filter.addAction(ACTION_NEXT);
        filter.addAction(Intent.ACTION_MEDIA_BUTTON);
        if (Build.VERSION.SDK_INT >= 33) {
            registerReceiver(receiver, filter, Context.RECEIVER_NOT_EXPORTED);
        } else {
            registerReceiver(receiver, filter);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null || !ACTION_UPDATE.equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        title = value(intent.getStringExtra("title"));
        artist = value(intent.getStringExtra("artist"));
        album = value(intent.getStringExtra("album"));
        String newArtworkUrl = intent.getStringExtra("artworkUrl");
        boolean artChanged = newArtworkUrl == null ? artworkUrl != null : !newArtworkUrl.equals(artworkUrl);
        artworkUrl = newArtworkUrl;
        state = value(intent.getStringExtra("state"));
        durationMs = intent.getLongExtra("durationMs", 0);
        positionMs = intent.getLongExtra("positionMs", 0);

        if ("none".equals(state)) {
            stopSelf();
            return START_NOT_STICKY;
        }

        updateSession();
        Notification notification = buildNotification();
        if (Build.VERSION.SDK_INT >= 29) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(NOTIFICATION_ID, notification);
        }
        manageWakeLock("playing".equals(state));
        if (artChanged) {
            loadArtwork();
        }
        return START_STICKY;
    }

    private static String value(String s) {
        return s == null ? "" : s;
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel channel = new NotificationChannel(
                        CHANNEL_ID, "Playback", NotificationManager.IMPORTANCE_LOW);
                channel.setDescription("Music playback controls");
                channel.setShowBadge(false);
                nm.createNotificationChannel(channel);
            }
        }
    }

    private void updateSession() {
        MediaMetadataCompat.Builder meta = new MediaMetadataCompat.Builder()
                .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
                .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
                .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, album)
                .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs);
        if (artwork != null) {
            meta.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, artwork)
                    .putBitmap(MediaMetadataCompat.METADATA_KEY_DISPLAY_ICON, artwork);
        }
        session.setMetadata(meta.build());

        boolean playing = "playing".equals(state);
        int sessionState = playing ? PlaybackStateCompat.STATE_PLAYING : PlaybackStateCompat.STATE_PAUSED;
        session.setPlaybackState(new PlaybackStateCompat.Builder()
                .setActions(
                        PlaybackStateCompat.ACTION_PLAY
                                | PlaybackStateCompat.ACTION_PAUSE
                                | PlaybackStateCompat.ACTION_PLAY_PAUSE
                                | PlaybackStateCompat.ACTION_SKIP_TO_NEXT
                                | PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
                                | PlaybackStateCompat.ACTION_SEEK_TO
                                | PlaybackStateCompat.ACTION_STOP)
                .setState(sessionState, Math.max(0, positionMs), playing ? 1f : 0f,
                        SystemClock.elapsedRealtime())
                .build());
    }

    private PendingIntent actionIntent(String action, int requestCode) {
        Intent intent = new Intent(action);
        intent.setPackage(getPackageName());
        return PendingIntent.getBroadcast(
                this, requestCode, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification buildNotification() {
        boolean playing = "playing".equals(state);
        Intent openApp = new Intent(this, MainActivity.class);
        openApp.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
                this, 0, openApp,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setSmallIcon(android.R.drawable.ic_media_play)
                .setContentTitle(title.isEmpty() ? "HumSafar" : title)
                .setContentText(artist)
                .setSubText(album)
                .setContentIntent(contentIntent)
                .setOngoing(playing)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setShowWhen(false)
                .setOnlyAlertOnce(true);
        if (artwork != null) {
            builder.setLargeIcon(artwork);
        }
        builder.addAction(android.R.drawable.ic_media_previous, "Previous", actionIntent(ACTION_PREV, 1));
        builder.addAction(
                playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                playing ? "Pause" : "Play",
                actionIntent(ACTION_PLAY_PAUSE, 2));
        builder.addAction(android.R.drawable.ic_media_next, "Next", actionIntent(ACTION_NEXT, 3));

        MediaStyle style = new MediaStyle()
                .setMediaSession(session.getSessionToken())
                .setShowActionsInCompactView(0, 1, 2);
        builder.setStyle(style);
        return builder.build();
    }

    private void loadArtwork() {
        final String url = artworkUrl;
        artwork = null;
        if (url == null || url.isEmpty()) {
            updateSession();
            refreshNotification();
            return;
        }
        loader.execute(() -> {
            Bitmap bmp = fetchBitmap(url);
            if (bmp != null) {
                artwork = bmp;
                updateSession();
                refreshNotification();
            }
        });
    }

    private void refreshNotification() {
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null && session != null) {
            try {
                nm.notify(NOTIFICATION_ID, buildNotification());
            } catch (Exception ignored) {
                // Notification permission not granted yet: foreground stays silent
            }
        }
    }

    private Bitmap fetchBitmap(String urlString) {
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(urlString).openConnection();
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(8000);
            conn.setInstanceFollowRedirects(true);
            InputStream input = conn.getInputStream();
            Bitmap bmp = BitmapFactory.decodeStream(input);
            input.close();
            return bmp;
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    private void manageWakeLock(boolean keepAwake) {
        try {
            if (wakeLock == null) {
                PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
                if (pm != null) {
                    wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "HumSafar:playback");
                    wakeLock.setReferenceCounted(false);
                }
            }
            if (wakeLock == null) {
                return;
            }
            if (keepAwake && !wakeLock.isHeld()) {
                wakeLock.acquire();
            } else if (!keepAwake && wakeLock.isHeld()) {
                wakeLock.release();
            }
        } catch (Exception ignored) {
            // Wake lock is a help, not a requirement
        }
    }

    @Override
    public void onDestroy() {
        try {
            if (receiver != null) {
                unregisterReceiver(receiver);
            }
        } catch (Exception ignored) {
        }
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {
            }
        }
        if (session != null) {
            session.setActive(false);
            session.release();
        }
        loader.shutdownNow();
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
