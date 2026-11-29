export function Bar({
  value,
  max,
  variant = "hp",
  showText = true,
  label,
}: {
  value: number;
  max: number;
  variant?: "hp" | "mp" | "enemy" | "xp";
  showText?: boolean;
  label?: string;
}) {
  const pct = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0));
  return (
    <div className={`bar bar-${variant}`} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
      <div className="bar-fill" style={{ width: `${pct}%` }} />
      <span className="bar-shine" />
      {showText && (
        <span className="bar-text">
          {label ? <em>{label}</em> : null}
          {Math.max(0, Math.round(value))} / {Math.round(max)}
        </span>
      )}
    </div>
  );
}
