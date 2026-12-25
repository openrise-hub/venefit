import { useT } from '../lib/i18n';
import type { WeightUnit } from '../types';

interface WeightUnitSwitchProps {
  value: WeightUnit;
  onChange: (nextUnit: WeightUnit) => void;
  ariaLabel: string;
  compact?: boolean;
}

const UNITS: readonly WeightUnit[] = ['kg', 'lb'];

export default function WeightUnitSwitch({
  value,
  onChange,
  ariaLabel,
  compact = true
}: WeightUnitSwitchProps) {
  const { t } = useT();
  const heightClass = compact ? 'h-10 sm:h-9' : 'h-10';
  const itemClass = compact ? 'px-1.5 text-[10px]' : 'px-2.5 text-xs';

  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={`inline-flex items-center rounded-lg border border-border bg-surface-secondary p-0.5 shrink-0 ${heightClass}`}
    >
      {UNITS.map((unit) => {
        const active = value === unit;
        return (
          <button
            key={unit}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={unit === 'kg' ? t('Kilogramos (kg)', 'Kilograms (kg)') : t('Libras (lb)', 'Pounds (lb)')}
            onClick={() => {
              if (!active) onChange(unit);
            }}
            className={`h-full rounded-md uppercase tracking-wide transition-colors cursor-pointer select-none ${itemClass} ${
              active
                ? 'bg-emerald-500 text-slate-950 font-bold'
                : 'text-muted hover:text-foreground font-semibold'
            }`}
          >
            {unit}
          </button>
        );
      })}
    </div>
  );
}
