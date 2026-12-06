import React from 'react';

interface VenefitLogoProps {
  className?: string;
  withBackground?: boolean;
  label?: string;
}

export default function VenefitLogo({
  className = 'w-8 h-8',
  withBackground = true,
  label
}: VenefitLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 96 96"
      fill="none"
      className={className}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {withBackground && <rect width="96" height="96" rx="20" fill="#07080B" />}
      <path d="M24.4 33.04h11.05L48 54l12.55-20.96H71.6L48 73.52z" fill="#10B981" />
      <path d="M29.35 21.69h37.3l4 7.44H25.35z" fill="#10B981" />
      <path d="M14.75 16.5v18.84l4.82 1.59 7.41-16.02-3.69-5.88h-3.72z" fill="#10B981" />
      <path d="M7.75 20.4v10.95l5.26 2.62V18.06z" fill="#34D399" />
      <path d="M81.25 16.5v18.84l-4.82 1.59-7.41-16.02 3.69-5.88h3.72z" fill="#10B981" />
      <path d="M88.25 20.4v10.95l-5.26 2.62V18.06z" fill="#34D399" />
    </svg>
  );
}
