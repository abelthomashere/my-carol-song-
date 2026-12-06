import { Snowflake } from 'lucide-react';
import { CHRISTMAS_THEMES, ChristmasThemeId } from '../types/theme';

interface CompactThemeBarProps {
  theme: ChristmasThemeId;
  onChangeTheme: (theme: ChristmasThemeId) => void;
  snowEnabled: boolean;
  onToggleSnow: () => void;
}

export function CompactThemeBar({
  theme,
  onChangeTheme,
  snowEnabled,
  onToggleSnow,
}: CompactThemeBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div
        role="group"
        aria-label="Christmas theme"
        className="inline-flex items-center gap-1 rounded-xl border border-hairline bg-elevated p-1"
      >
        {CHRISTMAS_THEMES.map((item) => {
          const active = item.id === theme;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChangeTheme(item.id)}
              aria-pressed={active}
              className={`inline-flex min-h-[34px] cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors duration-150 ${
                active
                  ? 'bg-festive text-on-festive'
                  : 'text-ink/85 hover:bg-surface hover:text-ink'
              }`}
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                style={{
                  background: `linear-gradient(135deg, ${item.swatches[1]} 50%, ${item.swatches[2]} 50%)`,
                }}
              />
              <span>{item.shortName}</span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onToggleSnow}
        aria-pressed={snowEnabled}
        title={snowEnabled ? 'Turn off gentle snowfall' : 'Turn on gentle snowfall'}
        className={`inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border px-3 text-xs font-medium transition-colors duration-150 ${
          snowEnabled
            ? 'border-strong-border bg-elevated text-pine'
            : 'border-hairline bg-surface/60 text-muted hover:bg-elevated hover:text-ink'
        }`}
      >
        <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{snowEnabled ? 'Snow On' : 'Snow Off'}</span>
      </button>
    </div>
  );
}

export function ChristmasOrnamentDivider() {
  return (
    <div
      aria-hidden="true"
      className="my-5 flex items-center justify-center gap-3 text-gold"
    >
      <span className="h-px flex-1 bg-hairline" />
      <svg
        width="56"
        height="18"
        viewBox="0 0 56 18"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        {/* Subtle evergreen leaves */}
        <path
          d="M6 9C10 6 14 6 18 9C14 12 10 12 6 9Z"
          stroke="var(--accent-secondary)"
          strokeWidth="1.2"
          fill="none"
        />
        <path
          d="M50 9C46 6 42 6 38 9C42 12 46 12 50 9Z"
          stroke="var(--accent-secondary)"
          strokeWidth="1.2"
          fill="none"
        />
        {/* 8-point Bethlehem star */}
        <path
          d="M28 2L29.6 7.4L35 9L29.6 10.6L28 16L26.4 10.6L21 9L26.4 7.4L28 2Z"
          fill="var(--accent-gold)"
        />
        {/* Holly berry accents */}
        <circle cx="20" cy="9" r="1.4" fill="var(--accent-primary)" />
        <circle cx="36" cy="9" r="1.4" fill="var(--accent-primary)" />
      </svg>
      <span className="h-px flex-1 bg-hairline" />
    </div>
  );
}
