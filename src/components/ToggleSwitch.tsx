interface ToggleSwitchProps {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  accent?: "gold" | "amber" | "sage";
}

export function ToggleSwitch({
  id,
  checked,
  onChange,
  label,
  description,
  accent = "gold",
}: ToggleSwitchProps) {
  const activeBg =
    accent === "amber"
      ? "bg-[#e8a33d]"
      : accent === "sage"
      ? "bg-[#4c9f70]"
      : "bg-[#e0c98a]";

  return (
    <div className="flex items-start justify-between gap-4">
      <label htmlFor={id} className="cursor-pointer select-none">
        <span className="block text-sm font-semibold text-[#f2e9cf]">
          {label}
        </span>
        {description && (
          <span className="mt-0.5 block text-xs leading-relaxed text-[#9db5a8]">
            {description}
          </span>
        )}
      </label>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors duration-200 ${
          checked
            ? `${activeBg} border-transparent`
            : "border-[#2f4a41] bg-[#0f241f]"
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full shadow-sm transition-transform duration-200 ${
            checked
              ? "translate-x-6 bg-[#0f241f]"
              : "translate-x-1 bg-[#9db5a8]"
          }`}
        />
      </button>
    </div>
  );
}
