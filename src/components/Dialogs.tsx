import { XIcon } from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { go, href } from "../lib/route";
import { createPlaylist, renamePlaylist, useLibrary } from "../store/library";
import { useCurrentTrack } from "../store/player";
import { closeDialog, dismissToast, toast, useUi } from "../store/ui";

function Modal({ title, children }: { title: string; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!box.current?.open) box.current?.showModal();
    // Browsers focus the first button in a dialog. Where there is a name to type, start there.
    box.current?.querySelector<HTMLInputElement>("[data-start]")?.select();
  }, []);
  return (
    <dialog
      ref={box}
      onClose={closeDialog}
      onClick={(e) => e.target === box.current && box.current.close()}
      aria-label={title}
      className="max-h-[92dvh] w-[min(480px,calc(100vw-20px))] overflow-y-auto rounded-[24px] bg-paper shadow-[0_24px_70px_rgb(0_0_0/0.35)]"
    >
      <div className="px-5 pt-3 pb-6 sm:px-6">
        <div className="mx-auto mb-3 h-[5px] w-10 rounded-full bg-ink/20" aria-hidden="true" />
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="text-[21px] leading-tight font-extrabold tracking-[-0.01em]">{title}</h2>
          <button type="button" onClick={() => box.current?.close()} aria-label="Close" className="grid size-9 flex-none place-items-center rounded-full bg-ink/[0.07] hover:bg-ink/12">
            <XIcon size={16} weight="bold" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

const FIELD = "h-12 w-full min-w-0 rounded-[12px] bg-ink/[0.07] px-3.5 text-[17px] focus:bg-ink/10 focus:outline-none";
const SUBMIT = "min-h-12 flex-none rounded-full bg-accent px-5 text-[16px] font-bold text-white shadow-[0_6px_18px_rgb(250_45_72/0.35)] hover:bg-accent-deep disabled:opacity-50";

function NameForm({ label, start, action, onSave }: { label: string; start: string; action: string; onSave: (name: string) => void }) {
  const [name, setName] = useState(start);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSave(name);
      }}
    >
      <label className="mb-1.5 block text-[16px] font-semibold" htmlFor="playlist-name">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id="playlist-name"
          data-start
          value={name}
          maxLength={40}
          autoComplete="off"
          placeholder="Sunday morning"
          onChange={(e) => setName(e.target.value)}
          className={FIELD}
        />
        <button type="submit" disabled={!name.trim()} className={SUBMIT}>
          {action}
        </button>
      </div>
    </form>
  );
}

export function Dialogs() {
  const dialog = useUi((s) => s.dialog);
  const playlists = useLibrary((s) => s.playlists);
  if (!dialog) return null;

  if (dialog.kind === "rename-playlist") {
    const playlist = playlists.find((p) => p.id === dialog.id);
    if (!playlist) return null;
    return (
      <Modal title="Rename playlist">
        <NameForm
          label="Name"
          start={playlist.name}
          action="Rename"
          onSave={(name) => {
            renamePlaylist(playlist.id, name);
            closeDialog();
          }}
        />
      </Modal>
    );
  }

  const { tracks, suggestedName } = dialog;
  return (
    <Modal title="New playlist">
      <NameForm
        label={tracks.length === 1 ? `Name the playlist for ${tracks[0].title}` : "Name"}
        start={suggestedName ?? ""}
        action="Create"
        onSave={(name) => {
          const made = createPlaylist(name, tracks);
          closeDialog();
          if (tracks.length === 1) toast(`Added to ${made.name}`, { label: "Open", run: () => go(href.playlist(made.id)) });
          else go(href.playlist(made.id));
        }}
      />
    </Modal>
  );
}

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  // Float above the tab bar and mini player while a track is loaded, so a
  // toast never covers the bottom play bar.
  const hasTrack = useCurrentTrack() != null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-3 z-50 flex flex-col items-center gap-2 deck:right-[380px] deck:bottom-6 deck:left-[268px] ${
        hasTrack
          ? "bottom-[calc(182px+env(safe-area-inset-bottom))]"
          : "bottom-[calc(80px+env(safe-area-inset-bottom))]"
      }`}
    >
      {toasts.map((t) => (
        <div key={t.id} className="pop pointer-events-auto flex min-h-12 max-w-[460px] items-center gap-4 rounded-full bg-ink py-2 pr-3 pl-5 text-[15.5px] font-semibold text-paper shadow-[0_10px_30px_rgb(0_0_0/0.35)]">
          <span className="pt-0.5">{t.text}</span>
          {t.action && (
            <button
              type="button"
              onClick={() => {
                t.action?.run();
                dismissToast(t.id);
              }}
              className="min-h-9 rounded-full px-3 font-bold text-lamp hover:bg-white/10"
              style={{ "--focus": "var(--color-lamp)" } as React.CSSProperties}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
