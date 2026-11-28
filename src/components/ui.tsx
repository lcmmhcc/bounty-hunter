import React, { useEffect } from "react";

export function Modal({
  open,
  onClose,
  children,
  className = "",
  wide = false,
}: {
  open: boolean;
  onClose?: () => void;
  children: React.ReactNode;
  className?: string;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        className={`modal-card ${wide ? "modal-wide" : ""} ${className}`}
        role="dialog"
        aria-modal="true"
      >
        <span className="modal-corner tl" />
        <span className="modal-corner tr" />
        <span className="modal-corner bl" />
        <span className="modal-corner br" />
        {children}
      </div>
    </div>
  );
}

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

export function Tag({ children, tone = "gold" }: { children: React.ReactNode; tone?: "gold" | "red" | "teal" | "violet" | "muted" }) {
  return <span className={`tag tag-${tone}`}>{children}</span>;
}

export function SectionTitle({ children, en }: { children: React.ReactNode; en?: string }) {
  return (
    <div className="section-title">
      <span>{children}</span>
      {en ? <em>{en}</em> : null}
      <i />
    </div>
  );
}
