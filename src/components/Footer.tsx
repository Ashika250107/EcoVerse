import { LOGO_URL } from "../config";

export function Footer() {
  return (
    <footer className="border-t border-[#2f4a41] bg-[#0b1b17] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 sm:flex-row">
        <div className="flex items-center gap-3.5">
          <img
            src={LOGO_URL}
            alt="EcoVerse logo"
            className="h-10 w-auto rounded-md object-contain"
          />
          <div>
            <p className="font-sans text-sm font-bold text-[#f2e9cf]">
              EcoVerse
            </p>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#9db5a8]">
              Every sound. Every shadow. A discovery.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 font-mono text-xs uppercase tracking-[0.14em] text-[#9db5a8]">
          <span className="font-semibold text-[#e0c98a]">Team EverLine</span>
          <span aria-hidden="true" className="text-[#2f4a41]">·</span>
          <span>OOTY HACKS 2026</span>
          <span aria-hidden="true" className="text-[#2f4a41]">·</span>
          <span>Mission 02</span>
        </div>
      </div>
    </footer>
  );
}
