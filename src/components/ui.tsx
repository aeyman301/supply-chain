import React, { useState, forwardRef } from "react";
import { fmtQty } from "../lib/format";

export type GlassVariant = "ambient" | "base" | "primary" | "elevated" | "modal" | "inset";

interface GlassCardProps {
  title?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  variant?: GlassVariant;
  hoverBrighten?: boolean;
  edgeHighlight?: boolean;
}

export const GlassCard = forwardRef<HTMLDivElement, GlassCardProps>(
  ({ title, right, children, className = "", variant = "primary", hoverBrighten = false, edgeHighlight = false }, ref) => {
    const variantClasses = {
      ambient: "glass-ambient",
      base: "glass-base",
      primary: "glass-primary",
      elevated: "glass-elevated",
      modal: "glass-modal",
      inset: "glass-inset",
    };

    return (
      <div
        ref={ref}
        className={`
          ${variantClasses[variant]}
          ${hoverBrighten ? "glass-hover-brighten" : ""}
          ${edgeHighlight ? "glass-edge-highlight" : ""}
          p-5 ${className}
        `}
      >
        {(title || right) && (
          <div className="flex items-center justify-between mb-4">
            {title && <h3 className="font-semibold text-sm glass-text-primary">{title}</h3>}
            {right}
          </div>
        )}
        {children}
      </div>
    );
  }
);
GlassCard.displayName = "GlassCard";

export function Stat({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "danger" | "warn" | "ok";
}) {
  const toneCls =
    tone === "danger"
      ? "text-rose-400"
      : tone === "warn"
        ? "text-amber-400"
        : tone === "ok"
          ? "text-emerald-400"
          : "";
  return (
    <div className="glass-primary p-4">
      <div className="text-xs uppercase tracking-wide glass-text-muted">{label}</div>
      <div className={`text-2xl font-bold mt-1 ${toneCls}`}>{value}</div>
      {sub && <div className="text-xs glass-text-muted mt-1">{sub}</div>}
    </div>
  );
}

export interface Column<T> {
  key: string;
  header: string;
  render?: (row: T) => React.ReactNode;
  value?: (row: T) => string | number;
  align?: "left" | "right" | "center";
  width?: string;
  className?: (row: T) => string;
}

export function DataTable<T>({
  columns,
  rows,
  onRowClick,
  pageSize = 50,
  emptyText = "No data",
  dense = false,
  variant = "primary",
}: {
  columns: Column<T>[];
  rows: T[];
  onRowClick?: (row: T) => void;
  pageSize?: number;
  emptyText?: string;
  dense?: boolean;
  variant?: GlassVariant;
}) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  const slice = rows.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const variantClasses = {
    ambient: "glass-ambient",
    base: "glass-base",
    primary: "glass-primary",
    elevated: "glass-elevated",
    modal: "glass-modal",
    inset: "glass-inset",
  };

  if (rows.length === 0)
    return <div className="glass-text-muted py-8 text-center">{emptyText}</div>;

  return (
    <div>
      <div className={`${variantClasses[variant]} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="glass-table">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th
                    key={c.key}
                    className={`py-3 px-4 font-medium whitespace-nowrap ${
                      c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : ""
                    } ${c.width ? "" : ""}`}
                    style={c.width ? { width: c.width } : undefined}
                  >
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slice.map((row, i) => (
                <tr
                  key={(row as { id?: string }).id ?? i}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`transition-colors duration-150 ${
                    onRowClick ? "cursor-pointer" : ""
                  }`}
                >
                  {columns.map((c) => (
                    <td
                      key={c.key}
                      className={`${dense ? "py-2 px-4" : "py-3 px-4"} whitespace-nowrap ${
                        c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : ""
                      } ${c.className ? c.className(row) : ""}`}
                    >
                      {c.render ? c.render(row) : String(c.value ? c.value(row) : "")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <div className="flex items-center justify-between px-5 py-4 border-t border-white/10">
            <span className="text-xs glass-text-muted">
              {fmtQty(rows.length)} rows · page {safePage + 1} / {pages}
            </span>
            <div className="flex gap-1">
              <button
                className="glass-btn-secondary !py-1.5 !px-3 text-xs"
                disabled={safePage === 0}
                onClick={() => setPage(safePage - 1)}
              >
                Prev
              </button>
              <button
                className="glass-btn-secondary !py-1.5 !px-3 text-xs"
                disabled={safePage >= pages - 1}
                onClick={() => setPage(safePage + 1)}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function Modal({
  title,
  onClose,
  children,
  wide = false,
  full = false,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
  full?: boolean;
}) {
  return (
    <div className="glass-modal-overlay" onClick={onClose}>
      <div
        className={`glass-modal-content ${wide ? "wide" : ""} ${full ? "full" : ""}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 sticky top-0 bg-inherit backdrop-blur-xl z-10">
          <h3 className="font-semibold glass-text-primary">{title}</h3>
          <button className="glass-text-muted hover:glass-text-primary text-2xl leading-none px-1" onClick={onClose}>
            ×
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-xs glass-text-muted block mb-1.5">{label}</span>
      {children}
    </label>
  );
}

export function Badge({
  children,
  tone = "default",
}: {
  children: React.ReactNode;
  tone?: "default" | "danger" | "warn" | "ok" | "info";
}) {
  return (
    <span className={`glass-badge ${tone}`}>
      {children}
    </span>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder = "Search…",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <input
      className="glass-input max-w-xs"
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function GlassInput({
  label,
  error,
  ...props
}: {
  label?: string;
  error?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field label={label ?? ""}>
      <input
        {...props}
        className={`glass-input ${error ? "glass-border-accent border-rose-500/35" : ""}`}
      />
      {error && <p className="text-xs text-rose-400 mt-1">{error}</p>}
    </Field>
  );
}

export function GlassSelect({
  label,
  options,
  ...props
}: {
  label?: string;
  options: { value: string; label: string }[];
} & React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Field label={label ?? ""}>
      <select {...props} className="glass-select">
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </Field>
  );
}

export function GlassTextarea({
  label,
  error,
  ...props
}: {
  label?: string;
  error?: string;
} & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Field label={label ?? ""}>
      <textarea
        {...props}
        className={`glass-input resize-y min-h-[100px] ${error ? "glass-border-accent border-rose-500/35" : ""}`}
      />
      {error && <p className="text-xs text-rose-400 mt-1">{error}</p>}
    </Field>
  );
}

export function GlassCheckbox({
  label,
  ...props
}: {
  label: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex items-center gap-3 cursor-pointer">
      <input type="checkbox" className="glass-checkbox" {...props} />
      <span className="text-sm glass-text-primary">{label}</span>
    </label>
  );
}

export function exportCsv<T>(filename: string, rows: T[], columns: Column<T>[]) {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
  const header = columns.map((c) => esc(c.header)).join(",");
  const lines = rows.map((r: T) =>
    columns
      .map((c) => {
        const v = c.value ? c.value(r) : "";
        return esc(String(v ?? ""));
      })
      .join(",")
  );
  const blob = new Blob(["\uFEFF" + header + "\n" + lines.join("\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Backwards compatibility alias
export const Card = GlassCard;