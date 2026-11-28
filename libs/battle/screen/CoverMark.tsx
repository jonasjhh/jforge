/** The shield on a covered unit or on a move that ends in cover. */
export function CoverMark({ label }: { label?: string }) {
  return (
    <span
      className="cover-mark"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M8 1.5 2.5 3.5v4c0 3.2 2.3 5.7 5.5 7 3.2-1.3 5.5-3.8 5.5-7v-4z" />
      </svg>
    </span>
  );
}
