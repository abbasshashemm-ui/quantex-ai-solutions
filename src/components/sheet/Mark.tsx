/** The triangle, as a small solid mark beside the wordmark. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className}>
      <path d="M12 2.5 22.5 20.5H1.5z" fill="currentColor" />
    </svg>
  );
}
