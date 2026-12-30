import {
  ArrowLeftIcon,
  ArrowsClockwiseIcon,
  CaretRightIcon,
  CheckIcon,
  FolderOpenIcon,
  MonitorIcon,
  MonitorPlayIcon,
  MoonIcon,
  SquaresFourIcon,
  SunIcon,
  type Icon,
} from "@phosphor-icons/react";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { CATEGORIES } from "../data/categories";
import { clearQuranCache } from "../lib/quran";
import { go, href } from "../lib/route";
import { clearLiveCache } from "../lib/sources";
import { clearAudioCache } from "../lib/offline";
import { clearSearchCache } from "../lib/youtube-search";
import { APP_VERSION, CURRENT_BUILD, GITHUB_RELEASES_URL, fetchLatestVersion, type LatestVersion } from "../lib/update-check";
import { setShowMusicVideo, setTheme, toggleCategory, togglePanel, usePrefs, type ThemeChoice } from "../store/prefs";
import { toast } from "../store/ui";
import { cn } from "../utils/cn";
import { CATEGORY_ICON } from "./CategoriesView";

/** An empty list that never changes, so the page can compare it safely */
const NO_HIDDEN: string[] = [];

/** The iOS-style switch on the right of a settings row */
function Switch({ on, name, onChange }: { on: boolean; name: string; onChange: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={`${on ? "Hide" : "Show"} ${name}`}
      onClick={onChange}
      className={cn(
        "relative h-7 w-12 flex-none rounded-full transition-colors",
        on ? "bg-[#2196f3]" : "bg-ink/25",
      )}
    >
      <span
        className={cn(
          "switch-knob absolute top-1 size-5 rounded-full bg-white shadow transition-all",
          on ? "left-6" : "left-1",
        )}
      />
    </button>
  );
}

function Row({
  icon: Glyph,
  name,
  sub,
  right,
  onClick,
}: {
  icon: Icon;
  name: string;
  sub?: string;
  right?: ReactNode;
  onClick?: () => void;
}) {
  const inner = (
    <>
      <Glyph size={24} className="flex-none text-ink" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[16.5px]">{name}</span>
        {sub && <span className="mt-0.5 block truncate text-[13.5px] text-ink-2">{sub}</span>}
      </span>
      {right}
    </>
  );
  const cls = "flex w-full items-center gap-4 px-5 py-[13px] text-left";
  return onClick ? (
    <button type="button" onClick={onClick} className={cn(cls, "active:bg-ink/[0.04]")}>
      {inner}
    </button>
  ) : (
    <div className={cls}>{inner}</div>
  );
}

/** The hairline between two rows, starting after the icon like native settings */
function Divider() {
  return <div className="mr-5 ml-[60px] h-px bg-black/[0.06]" aria-hidden="true" />;
}

/** One grouped card: white, generously rounded, sitting on the page grey */
function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mt-2.5 overflow-hidden rounded-[26px] bg-white", className)}>{children}</div>;
}

function Section({ title, desc, children }: { title?: string; desc?: string; children: ReactNode }) {
  return (
    <section className="mt-7">
      {title && <h3 className="px-2 text-[16px] font-bold text-ink">{title}</h3>}
      {desc && <p className="mt-1 px-2 text-[13.5px] leading-snug text-ink-2/75">{desc}</p>}
      {children}
    </section>
  );
}

/** The child categories of one category, each with its own switch */
function PanelSection({ category }: { category: (typeof CATEGORIES)[number] }) {
  const hiddenPanelsMap = usePrefs((s) => s.hiddenPanels);
  const hiddenPanels = hiddenPanelsMap[category.id] ?? NO_HIDDEN;
  const Glyph = CATEGORY_ICON[category.id] ?? SquaresFourIcon;
  return (
    <Section title={`${category.name} parts`} desc={`Choose which parts of ${category.name} you want to see.`}>
      <Card>
        {(category.panels ?? []).map((panel, i) => (
          <Fragment key={panel.id}>
            {i > 0 && <Divider />}
            <Row
              icon={Glyph}
              name={panel.name}
              right={
                <Switch
                  name={panel.name}
                  on={!hiddenPanels.includes(panel.id)}
                  onChange={() => togglePanel(category.id, panel.id)}
                />
              }
            />
          </Fragment>
        ))}
      </Card>
    </Section>
  );
}

/** Light / dark / follow-the-device choice, shown as radio rows */
function AppearanceSection() {
  const theme = usePrefs((s) => s.theme);
  const options: { value: ThemeChoice; name: string; sub: string; icon: Icon }[] = [
    { value: "light", name: "Light", sub: "Always light on this device", icon: SunIcon },
    { value: "dark", name: "Dark", sub: "Always dark on this device", icon: MoonIcon },
    { value: "system", name: "System", sub: "Match your device setting", icon: MonitorIcon },
  ];
  return (
    <Section title="Appearance" desc="Choose how HumSafar looks on this device.">
      <Card>
        {options.map((opt, i) => (
          <Fragment key={opt.value}>
            {i > 0 && <Divider />}
            <Row
              icon={opt.icon}
              name={opt.name}
              sub={opt.sub}
              right={
                <span
                  aria-hidden="true"
                  className={cn(
                    "grid size-6 flex-none place-items-center rounded-full",
                    theme === opt.value ? "bg-[#2196f3] text-white" : "ring-1 ring-ink/25",
                  )}
                >
                  {theme === opt.value && <CheckIcon size={14} weight="bold" />}
                </span>
              }
              onClick={() => setTheme(opt.value)}
            />
          </Fragment>
        ))}
      </Card>
    </Section>
  );
}

/**
 * Settings as a full page, like native settings screens: a back header, then
 * options grouped into labelled cards on the app's light grey background.
 */
export function SettingsView() {
  const hidden = usePrefs((s) => s.hidden);
  const showMusicVideo = usePrefs((s) => s.showMusicVideo);
  const back = () => (window.history.length > 1 ? window.history.back() : go(href.home));
  const [clearing, setClearing] = useState(false);
  const [github, setGithub] = useState<LatestVersion | null>(null);
  useEffect(() => {
    let live = true;
    fetchLatestVersion().then((v) => {
      if (live) setGithub(v);
    });
    return () => {
      live = false;
    };
  }, []);

  /**
   * Manual cache clear: drop the service-worker Cache Storage and the in-memory
   * chart/search caches, then reload fresh. Saved likes, history and settings
   * (in localStorage) are deliberately kept.
   */
  const clearCache = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Private windows can block Cache Storage: reload fresh anyway
    }
    try {
      window.sessionStorage.clear();
    } catch {
      // ignore
    }
    clearLiveCache();
    clearSearchCache();
    clearAudioCache();
    clearQuranCache();
    toast("Cache cleared — reloading fresh");
    window.setTimeout(() => window.location.reload(), 650);
  };

  return (
    <div className="pb-10">
      <header className="sticky top-0 z-20 border-b border-ink/[0.06] bg-metal/85 backdrop-blur-xl">
        <div className="mx-auto grid w-full max-w-[680px] grid-cols-[44px_1fr_44px] items-center px-3 pt-[calc(8px+env(safe-area-inset-top))] pb-2">
          <button
            type="button"
            onClick={back}
            aria-label="Back"
            className="grid size-11 place-items-center rounded-full text-ink active:bg-ink/[0.06]"
          >
            <ArrowLeftIcon size={22} />
          </button>
          <h1 className="text-center text-[17px] font-bold">Settings</h1>
          <span aria-hidden="true" />
        </div>
      </header>

      <div className="mx-auto w-full max-w-[680px] px-4 sm:px-6">
        <Card className="mt-5">
          <Row
            icon={MonitorPlayIcon}
            name="Show music video"
            sub={showMusicVideo ? "Music video on Now Playing · YouTube ads may play" : "Ad-free audio · video off"}
            right={
              <Switch
                name="Show music video"
                on={showMusicVideo}
                onChange={() => setShowMusicVideo(!showMusicVideo)}
              />
            }
          />
          <Divider />
          <Row
            icon={FolderOpenIcon}
            name="Songs on this device"
            sub="Choose a folder on this phone"
            right={<CaretRightIcon size={19} className="flex-none text-ink-2/50" />}
            onClick={() => go(href.local)}
          />
        </Card>

        <AppearanceSection />

        <Section
          title="Categories"
          desc="Switch off the categories you never use. They come back whenever you want them."
        >
          <Card>
            {CATEGORIES.map((c, i) => (
              <Fragment key={c.id}>
                {i > 0 && <Divider />}
                <Row
                  icon={CATEGORY_ICON[c.id] ?? SquaresFourIcon}
                  name={c.name}
                  right={
                    <Switch name={c.name} on={!hidden.includes(c.id)} onChange={() => toggleCategory(c.id)} />
                  }
                />
              </Fragment>
            ))}
          </Card>
        </Section>

        {CATEGORIES.filter((c) => c.panels?.length).map((c) => (
          <PanelSection key={c.id} category={c} />
        ))}

        <Section
          title="Cache"
          desc="If something looks stuck or won't update, clear the cache to start fresh. Your likes, history and settings stay untouched."
        >
          <Card>
            <Row
              icon={ArrowsClockwiseIcon}
              name="Clear cache"
              sub={clearing ? "Clearing…" : "Clears saved app data, then reloads"}
              onClick={() => void clearCache()}
            />
          </Card>
        </Section>

        <div className="mt-9 text-center">
          <p className="text-[14.5px] font-semibold">
            HumSafar <span className="font-medium text-ink-2">Version {github ? github.latestVersion : APP_VERSION}{github ? ` (build ${github.latestBuild})` : ""}</span>
          </p>
          {github && github.latestBuild > CURRENT_BUILD && (
            <p className="mt-1 text-[13.5px]">
              <a
                href={github.apkUrl ?? GITHUB_RELEASES_URL}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-accent underline underline-offset-2"
              >
                Update available — download from GitHub
              </a>
            </p>
          )}
          {github && github.latestBuild <= CURRENT_BUILD && (
            <p className="mt-1 text-[13px]">
              <a
                href={GITHUB_RELEASES_URL}
                target="_blank"
                rel="noreferrer"
                className="text-ink-2 underline underline-offset-2"
              >
                View releases on GitHub
              </a>
            </p>
          )}
          <p className="mt-0.5 text-[13.5px] text-ink-2">Developer: Shaikh Vajib</p>
        </div>
      </div>
    </div>
  );
}
