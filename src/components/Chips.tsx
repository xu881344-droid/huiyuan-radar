import type { LucideIcon } from 'lucide-react';

export interface ChipOption {
  id: string;
  label: string;
  count?: number;
  icon?: LucideIcon;
}

export function FilterChips({
  options,
  value,
  onChange,
  ariaLabel,
  className = '',
}: {
  options: ChipOption[];
  value: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div className={`chips-scroll ${className}`} role="group" aria-label={ariaLabel}>
      <div className="chips-track">
        {options.map((option) => {
          const Icon = option.icon;
          const active = value === option.id;
          return (
            <button
              key={option.id}
              type="button"
              className={`chip ${active ? 'is-active' : ''}`}
              aria-pressed={active}
              onClick={() => onChange(option.id)}
            >
              {Icon && <Icon size={14} strokeWidth={2.2} aria-hidden="true" />}
              <span>{option.label}</span>
              {typeof option.count === 'number' && <span className="chip__count">{option.count}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
