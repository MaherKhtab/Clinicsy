/** علامة مؤقتة: حرف C مع نقطة موعد. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <rect width="40" height="40" rx="12" fill="var(--primary)" />
      <path d="M26 14.5a8.5 8.5 0 1 0 0 11" fill="none" stroke="var(--on-primary)" strokeWidth="4" strokeLinecap="round" />
      <circle cx="28" cy="20" r="2.5" fill="var(--on-primary)" />
    </svg>
  );
}
