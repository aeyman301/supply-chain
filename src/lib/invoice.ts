import type { Invoice } from "../types";

/** Generate a sequential invoice number, e.g. INV-2026-0142, skipping any
 *  already stored in the invoices node. */
export function generateInvoiceNo(db: { invoices: Invoice[] }): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const existing = db.invoices
    .map((i) => i.invoiceNo)
    .filter((n): n is string => /INV-\d{4}-\d{4}/.test(n));
  const max = existing
    .map((n) => {
      const m = n.match(/INV-(\d{4})-(\d{4})/);
      return m ? Number(m[2]) : 0;
    })
    .sort((a, b) => b - a)[0] ?? 0;
  const next = String(max + 1).padStart(4, "0");
  return `INV-${year}-${next}`;
}

/** Convert a file name to a URL-safe slug for storage. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 80);
}
