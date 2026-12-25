import { X } from 'lucide-react';

interface ModalCloseButtonProps {
  onClick: () => void;
  ariaLabel: string;
}

export default function ModalCloseButton({ onClick, ariaLabel }: ModalCloseButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className="w-9 h-9 rounded-lg text-muted hover:text-foreground hover:bg-surface-secondary flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60"
    >
      <X className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}
