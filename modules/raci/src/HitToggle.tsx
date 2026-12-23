interface Props {
  /** Whose putt, for screen readers. */
  label: string;
  hit: boolean | null;
  onChange(hit: boolean): void;
}

export function HitToggle({ label, hit, onChange }: Props) {
  return (
    <div className="segmented hit" role="radiogroup" aria-label={label}>
      {[true, false].map((value) => (
        <button
          key={String(value)}
          type="button"
          role="radio"
          aria-checked={hit === value}
          className={hit === value ? "selected" : ""}
          onClick={() => onChange(value)}
        >
          {value ? "Treff" : "Bom"}
        </button>
      ))}
    </div>
  );
}
