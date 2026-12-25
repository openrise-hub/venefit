import type React from 'react';
import { useMemo } from 'react';
import { ListBox, Select } from '@heroui/react';
import type { Key } from '@react-types/shared';
import { Check, ChevronDown } from 'lucide-react';
import { pickText } from '../lib/i18n';

const EMPTY_KEY_SENTINEL = '__VENEFIT_EMPTY__';

function encodeKey(value: string): string {
  return value === '' ? EMPTY_KEY_SENTINEL : value;
}

function decodeKey(key: Key): string {
  const s = String(key);
  return s === EMPTY_KEY_SENTINEL ? '' : s;
}

export interface VenefitSelectOption {
  value: string;
  label: string;
  triggerLabel?: string;
  disabled?: boolean;
}

export interface VenefitSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  options: VenefitSelectOption[];
  placeholder?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  disabled?: boolean;
  startIcon?: React.ReactNode;
  surfaceTone?: 'surface' | 'background';
  fullWidth?: boolean;
  compact?: boolean;
  className?: string;
  triggerClassName?: string;
  valueClassName?: string;
  popoverClassName?: string;
}

const TRIGGER_TONES: Record<'surface' | 'background', string> = {
  background: 'bg-background hover:bg-surface-secondary/50',
  surface: 'bg-surface hover:bg-surface-secondary/70'
};

function resolveDisplayLabel(
  selected: VenefitSelectOption | undefined,
  value: string,
  placeholder: string
): string {
  if (selected) return selected.triggerLabel ?? selected.label;
  return value || placeholder;
}

function buildTriggerClasses(opts: {
  fullWidth: boolean;
  surfaceTone: 'surface' | 'background';
  compact: boolean;
  triggerClassName?: string;
}): string {
  return [
    'group relative flex items-center justify-between gap-1.5 rounded-lg border border-solid border-border text-foreground cursor-pointer select-none',
    'transition-colors duration-150 motion-reduce:transition-none hover:border-foreground/30',
    'data-[pressed=true]:border-emerald-500 focus-visible:outline-none focus-visible:border-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500/60',
    'disabled:opacity-50 disabled:cursor-not-allowed',
    opts.fullWidth ? 'w-full' : 'w-auto',
    TRIGGER_TONES[opts.surfaceTone],
    opts.compact ? 'min-h-0 h-9 pl-2 pr-5.5 text-xs font-bold' : 'min-h-0 h-9 sm:h-10 pl-3 pr-8 text-xs font-semibold',
    opts.triggerClassName
  ]
    .filter(Boolean)
    .join(' ');
}

export default function VenefitSelect({
  id,
  value,
  onChange,
  options,
  placeholder,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  disabled = false,
  startIcon,
  surfaceTone = 'surface',
  fullWidth = true,
  compact = false,
  className,
  triggerClassName,
  valueClassName,
  popoverClassName
}: VenefitSelectProps) {
  const resolvedPlaceholder = placeholder ?? pickText('Seleccionar…', 'Select…');
  const selectedOption = useMemo(() => options.find((opt) => opt.value === value), [options, value]);
  const selectedKey: Key | null = selectedOption ? encodeKey(value) : null;
  const displayLabel = resolveDisplayLabel(selectedOption, value, resolvedPlaceholder);

  const handleSelectionChange = (key: Key | null) => {
    if (key === null) return;
    onChange(decodeKey(key));
  };

  const valueNode = (
    <Select.Value
      className={[
        'min-w-0 flex-1 truncate text-start text-xs leading-tight text-foreground data-[placeholder=true]:text-muted',
        valueClassName
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {() => displayLabel}
    </Select.Value>
  );

  return (
    <Select
      fullWidth={fullWidth}
      value={selectedKey}
      onChange={handleSelectionChange}
      isDisabled={disabled}
      placeholder={resolvedPlaceholder}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      className={[fullWidth ? 'w-full min-w-0' : 'w-auto', className].filter(Boolean).join(' ')}
    >
      <Select.Trigger
        id={id}
        className={buildTriggerClasses({ fullWidth, surfaceTone, compact, triggerClassName })}
      >
        {startIcon ? (
          <span className="flex items-center gap-2 min-w-0 flex-1">
            <span className="shrink-0 flex items-center" aria-hidden="true">
              {startIcon}
            </span>
            {valueNode}
          </span>
        ) : (
          valueNode
        )}

        <Select.Indicator
          className={[
            'text-muted transition-[transform,color] duration-150 motion-reduce:transition-none',
            'group-hover:text-foreground data-[open=true]:text-emerald-600 dark:data-[open=true]:text-emerald-400',
            compact ? 'w-3.5 h-3.5 end-1.5' : 'w-4 h-4 end-2.5'
          ].join(' ')}
        >
          <ChevronDown aria-hidden="true" />
        </Select.Indicator>
      </Select.Trigger>

      <Select.Popover
        offset={4}
        containerPadding={12}
        className={[
          'z-[100] flex flex-col max-h-64 overflow-hidden rounded-xl border border-solid border-border',
          'bg-surface text-foreground shadow-lg shadow-black/25 p-0',
          popoverClassName
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <ListBox
          aria-label={ariaLabel}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-1.5 space-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
        >
          {options.map((opt) => {
            const itemKey = encodeKey(opt.value);
            return (
              <ListBox.Item
                key={itemKey}
                id={itemKey}
                textValue={opt.label}
                isDisabled={opt.disabled}
                className={[
                  'group relative flex items-center justify-between gap-2.5 min-h-[44px] sm:min-h-9 rounded-xl px-2.5 py-2 sm:py-1.5',
                  'text-xs font-semibold text-foreground/90 border border-transparent',
                  'transition-colors duration-100 motion-reduce:transition-none cursor-pointer select-none focus-visible:outline-none',
                  'hover:bg-surface-secondary hover:text-foreground',
                  'data-[hovered=true]:bg-surface-secondary data-[hovered=true]:text-foreground',
                  'data-[focused=true]:bg-surface-secondary data-[focused=true]:text-foreground',
                  'data-[focus-visible=true]:ring-2 data-[focus-visible=true]:ring-emerald-400/50',
                  'data-[selected=true]:bg-emerald-500/15 data-[selected=true]:text-emerald-700 dark:data-[selected=true]:text-emerald-300 data-[selected=true]:border-emerald-500/30 data-[selected=true]:font-bold',
                  'data-[disabled=true]:opacity-40 data-[disabled=true]:pointer-events-none'
                ].join(' ')}
              >
                <span className="truncate">{opt.label}</span>
                <ListBox.ItemIndicator className="static top-auto end-auto translate-y-0 ml-auto size-4 shrink-0 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
                  {({ isSelected }) =>
                    isSelected ? <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" /> : null
                  }
                </ListBox.ItemIndicator>
              </ListBox.Item>
            );
          })}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
