import { Settings2 } from "lucide-react";
import { useEffect, useState } from "react";
import { LOGO_URL } from "../config";

interface NavbarProps {
  onOpenSettings: () => void;
  onOpenGrid: () => void;
  onOpenGhost?: () => void;
  onNavigateHome?: () => void;
  activePage?: "home" | "ghost";
}

const MENU_LINKS = [
  { href: "#top", label: "The Canopy Orb" },
  { href: "#analyser", label: "Multimodal Analyser" },
  { href: "#how-it-works", label: "How It Works" },
  { href: "#robustness", label: "Robustness" },
  { href: "#adaption", label: "Adaption AI" },
];

export function Navbar({
  onOpenSettings,
  onOpenGrid,
  onOpenGhost,
  onNavigateHome,
  activePage = "home",
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-50 border-b border-[#2f4a41]/30 bg-[#050c0a]/45 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          {/* Left: Unaltered attached logo (~40px) + editorial serif wordmark */}
          <a
            href="#top"
            onClick={() => onNavigateHome?.()}
            className="flex shrink-0 items-center gap-3 whitespace-nowrap"
            aria-label="EcoVerse home"
          >
            <img
              src={LOGO_URL}
              alt="EcoVerse logo"
              className="h-10 w-auto rounded-md object-contain"
            />
            <span className="font-serif-display text-lg tracking-tight text-[#f2e9cf] sm:text-xl">
              EcoVerse
            </span>
          </a>

          {/* Center nav links on wide screens */}
          <nav
            aria-label="Primary"
            className="hidden items-center gap-7 lg:flex"
          >
            <a
              href="#analyser"
              className="shrink-0 whitespace-nowrap text-xs font-medium uppercase tracking-[0.14em] text-[#f2e9cf]/75 transition-colors hover:text-[#e0c98a]"
            >
              Analyser
            </a>
            <a
              href="#how-it-works"
              className="shrink-0 whitespace-nowrap text-xs font-medium uppercase tracking-[0.14em] text-[#f2e9cf]/75 transition-colors hover:text-[#e0c98a]"
            >
              How it works
            </a>
            <a
              href="#robustness"
              className="shrink-0 whitespace-nowrap text-xs font-medium uppercase tracking-[0.14em] text-[#f2e9cf]/75 transition-colors hover:text-[#e0c98a]"
            >
              Robustness
            </a>
            <a
              href="#adaption"
              onClick={() => onNavigateHome?.()}
              className="shrink-0 whitespace-nowrap text-xs font-medium uppercase tracking-[0.14em] text-[#f2e9cf]/75 transition-colors hover:text-[#e0c98a]"
            >
              Adaption AI
            </a>
            {onOpenGhost && (
              <button
                type="button"
                onClick={onOpenGhost}
                className={`shrink-0 whitespace-nowrap text-xs font-medium uppercase tracking-[0.14em] transition-colors hover:text-[#e0c98a] ${
                  activePage === "ghost"
                    ? "text-[#e0c98a]"
                    : "text-[#f2e9cf]/75"
                }`}
              >
                Ghost Population
              </button>
            )}
          </nav>

          {/* Right: Settings + Signature minimal two-bar Menu trigger */}
          <div className="flex shrink-0 items-center gap-4">
            <button
              type="button"
              onClick={onOpenSettings}
              className="hidden min-h-9 items-center gap-1.5 rounded-md border border-[#2f4a41]/80 bg-[#0f241f]/70 px-3 py-1.5 text-xs font-medium text-[#f2e9cf] transition-colors hover:border-[#e0c98a]/70 hover:text-[#e0c98a] sm:inline-flex"
              aria-label="Open API settings"
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="group flex min-h-11 min-w-11 flex-col items-end justify-center gap-1.5 py-1"
            >
              <span
                className={`text-[11px] font-medium tracking-[0.12em] text-[#f2e9cf] transition-opacity ${
                  menuOpen ? "opacity-0" : "opacity-90"
                }`}
              >
                Menu
              </span>
              <span className="relative block h-3 w-10">
                <i
                  className={`absolute left-0 right-0 top-1/2 h-[1px] bg-[#f2e9cf] transition-transform duration-300 ${
                    menuOpen
                      ? "translate-y-0 rotate-45"
                      : "-translate-y-1"
                  }`}
                />
                <i
                  className={`absolute right-0 top-1/2 h-[1px] bg-[#f2e9cf] transition-all duration-300 ${
                    menuOpen
                      ? "left-0 translate-y-0 -rotate-45"
                      : "w-7 translate-y-1 group-hover:w-10"
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-screen editorial sliding Menu overlay from attached UI */}
      <div
        aria-hidden={!menuOpen}
        className={`fixed inset-0 z-40 flex flex-col items-center justify-center bg-[#050c0a] transition-all duration-500 ${
          menuOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0"
        }`}
        style={{
          clipPath: menuOpen ? "inset(0 0 0 0)" : "inset(0 0 100% 0)",
        }}
      >
        <nav aria-label="Full screen menu" className="flex flex-col items-center gap-2 text-center">
          {MENU_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => {
                setMenuOpen(false);
                onNavigateHome?.();
              }}
              className="font-serif-display px-4 py-1 text-4xl text-[#f2e9cf]/65 transition-all hover:tracking-wide hover:text-[#f2e9cf] sm:text-6xl"
            >
              {item.label}
            </a>
          ))}
          {onOpenGhost && (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onOpenGhost();
              }}
              className="font-serif-display px-4 py-1 text-4xl text-[#e0c98a]/85 transition-all hover:tracking-wide hover:text-[#e0c98a] sm:text-6xl"
            >
              Ghost Population
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onNavigateHome?.();
              onOpenGrid();
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="font-serif-display mt-2 px-4 py-1 text-3xl text-[#e0c98a]/80 transition-colors hover:text-[#e0c98a] sm:text-5xl"
          >
            The Archive Grid
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              onOpenSettings();
            }}
            className="mt-6 rounded-md border border-[#2f4a41] bg-[#1a2e28] px-5 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-[#f2e9cf] hover:border-[#e0c98a]"
          >
            API &amp; Mode Settings
          </button>
        </nav>

        <div className="absolute bottom-8 left-6 right-6 flex flex-col items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#9db5a8] sm:flex-row">
          <span>Team EverLine · OOTY HACKS 2026</span>
          <span>Mission 02 · Powered by Adaption AI</span>
        </div>
      </div>
    </>
  );
}
