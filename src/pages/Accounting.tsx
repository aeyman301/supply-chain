import { useState, useRef, useMemo, useEffect } from "react";
import { Card, Stat, Badge, SearchBox, Modal, Field, DataTable } from "../components/ui";
import { fmtMoney } from "../lib/format";
import { dbPush, dbUpdate, dbRemove } from "../lib/db";
import { type DbData } from "../db-context";
import type { Invoice } from "../types";
import { extractPdfText, parseInvoiceFromText } from "../lib/pdfInvoice";

type Payment = {
  id: string;
  amount: number;
  date: string;
  method: string;
  reference: string;
};

const CUSTOMERS = ["ASSB", "ISUZU", "PGMSB", "PMSB", "PSSB", "SMI"];

type Inv = Invoice & { payments?: Payment[] };

const STATUS_LABEL: Record<string, string> = { paid: "Paid", partial: "Partial", pending: "Pending", overdue: "Overdue" };

function totalPaid(inv: Inv): number {
  if (inv.paymentStatus === "PAID") return Number(inv.total) || 0;
  return (inv.payments || []).reduce((s, p) => s + Number(p.amount || 0), 0);
}
function balance(inv: Inv): number {
  return Math.max(0, Number(inv.total) - totalPaid(inv));
}
function effectiveStatus(inv: Inv): string {
  if (inv.paymentStatus === "PAID") return "paid";
  if (inv.paymentStatus === "PART-PAID") return "partial";
  const bal = balance(inv);
  if (bal <= 0.005) return "paid";
  if (inv.dueDate && inv.dueDate < new Date().toISOString().slice(0, 10)) return "overdue";
  if (totalPaid(inv) > 0) return "partial";
  return "pending";
}

const EMPTY: Inv = {
  invoiceNo: "",
  supplier: "",
  poNo: "",
  grnNo: "",
  partNo: "",
  description: "",
  qty: 0,
  unitPrice: 0,
  total: 0,
  currency: "MYR",
  paymentStatus: "UNPAID",
  dueDate: "",
  bankSlipRef: "",
  remarks: "",
  payments: [],
};

export default function AccountingPage({ db, initialView = "dashboard" }: { db: DbData; initialView?: string }) {
  const [invoices, setInvoices] = useState<Inv[]>(db.invoices as Inv[]);
  const [view, setView] = useState(initialView);
  // Sync view when initialView prop changes (sidebar navigation)
  useEffect(() => {
    setView(initialView);
  }, [initialView]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkStatus, setBulkStatus] = useState("PAID");
  const [parsingPdf, setParsingPdf] = useState(false);
  const [customerFilter, setCustomerFilter] = useState<string[]>([]);
  const [showCustomerMenu, setShowCustomerMenu] = useState(false);
  const [edit, setEdit] = useState<Inv | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [payInv, setPayInv] = useState<Inv | null>(null);
  const [drawerInv, setDrawerInv] = useState<Inv | null>(null);

  // Sync with db
  if (invoices !== db.invoices) setInvoices(db.invoices as Inv[]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const today = new Date().toISOString().slice(0, 10);


  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setParsingPdf(true);
    for (const file of files) {
      if (file.type !== "application/pdf") continue;
      try {
        const text = await extractPdfText(file);
        const parsed = parseInvoiceFromText(text);
        if (!parsed.total) {
          alert(`Could not extract amount from ${file.name}. Skipping (JBig2/scanned PDF unsupported).`);
          continue;
        }
        const nameMatch = file.name.match(/^([A-Za-z]+)\s*-\s*INV\s+([^\s.]+)/i);
        const reader = new FileReader();
        await new Promise<void>((resolve) => {
          reader.onload = async () => {
            const base64 = reader.result as string;
            const newInv: Inv = {
              ...EMPTY,
              invoiceNo: (nameMatch ? nameMatch[2] : "") || (/^\d+$/.test(file.name.replace(/\.pdf$/i, "").trim()) ? file.name.replace(/\.pdf$/i, "").trim() : "") || parsed.invoiceNo || file.name.replace(/\.pdf$/i, "").replace(/[^a-zA-Z0-9-]/g, "-").slice(0, 40) || `INV-${Date.now()}`,
              supplier: (nameMatch ? nameMatch[1].toUpperCase() : "") || parsed.supplier || "",
              poNo: parsed.poNo || "",
              partNo: parsed.partNo || "",
              description: parsed.description || "",
              qty: parsed.qty || 0,
              unitPrice: parsed.unitPrice || 0,
              total: parsed.total || 0,
              dueDate: parsed.dueDate || "",
              pdfUrl: base64,
              pdfName: file.name,
              createdAt: file.lastModified || Date.now(),
            };
            await handleSave(newInv);
            resolve();
          };
          reader.readAsDataURL(file);
        });
      } catch (err) {
        console.error("PDF parse error:", err);
        alert(`Failed to parse ${file.name}. The PDF may be scanned/image-based (JBig2) and unsupported.`);
      }
    }
    setParsingPdf(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const totals = useMemo(() => {
    let total = 0, paid = 0, out = 0, over = 0, overCount = 0;
    invoices.forEach((inv) => {
      const amt = Number(inv.total) || 0;
      const p = totalPaid(inv);
      total += amt;
      paid += p;
      out += balance(inv);
      if (effectiveStatus(inv) === "overdue") { over += balance(inv); overCount++; }
    });
    return { total, paid, out, over, overCount };
  }, [invoices]);

  const filteredInvoices = useMemo(() => {
    let list = invoices.slice();
    const q = search.trim().toLowerCase();
    if (q) list = list.filter((i) => i.invoiceNo.toLowerCase().includes(q) || i.supplier.toLowerCase().includes(q));
    if (statusFilter !== "all") list = list.filter((i) => effectiveStatus(i) === statusFilter);
    if (customerFilter.length > 0) list = list.filter((i) => customerFilter.includes(i.supplier));
    return list;
  }, [invoices, search, statusFilter, customerFilter]);

  const agingBuckets = useMemo(() => {
    const buckets = { current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90plus: 0 };
    invoices.forEach((inv) => {
      const bal = balance(inv);
      if (bal <= 0) return;
      if (!inv.dueDate) { buckets.current += bal; return; }
      const overdue = Math.round((new Date(today).getTime() - new Date(inv.dueDate).getTime()) / 86400000);
      if (overdue <= 0) buckets.current += bal;
      else if (overdue <= 30) buckets.d1_30 += bal;
      else if (overdue <= 60) buckets.d31_60 += bal;
      else if (overdue <= 90) buckets.d61_90 += bal;
      else buckets.d90plus += bal;
    });
    return buckets;
  }, [invoices, today]);

  const handleSave = async (inv: Inv) => {
    console.log("handleSave called", inv);
    try {
      const now = Date.now();
      const payload = { ...inv, updatedAt: now };
      // If marked PAID but no payment recorded, create a full payment entry
      if (payload.paymentStatus === "PAID" && (!payload.payments || payload.payments.length === 0)) {
        payload.payments = [{ id: `p_${now}`, amount: Number(payload.total) || 0, date: new Date().toISOString().slice(0, 10), method: "Manual", reference: "" }];
      }
      if (inv.id) {
        await dbUpdate(`invoices/${inv.id}`, payload);
      } else {
        payload.invoiceNo = payload.invoiceNo || `INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(4, "0")}`;
        payload.createdAt = payload.createdAt || now;
        await dbPush("invoices", payload);
      }
      // Refresh invoices from db
      setInvoices((prev) => {
        if (inv.id) {
          return prev.map((i) => (i.id === inv.id ? { ...payload } : i));
        }
        return [...prev, { ...payload }];
      });
      setEdit(null);
      setIsNew(false);
    } catch (err) {
      console.error("Save error:", err);
      alert("Failed to save invoice. Please try again.");
    }
  };


  const handlePayment = async (inv: Inv, amount: number, date: string, method: string, reference: string) => {
    const payments = [...(inv.payments || []), { id: `p_${Date.now()}`, amount, date, method, reference }];
    const updated = { ...inv, payments };
    if (balance(updated) <= 0.005) updated.paymentStatus = "PAID";
    else if (totalPaid(updated) > 0) updated.paymentStatus = "PART-PAID";
    await dbUpdate(`invoices/${inv.id}`, updated);
    setPayInv(null);
  };

  const handleBulkStatus = async () => {
    for (const id of selected) {
      const inv = invoices.find((i) => i.id === id);
      if (inv) await dbUpdate(`invoices/${id}`, { ...inv, paymentStatus: bulkStatus, updatedAt: Date.now() });
    }
    setSelected(new Set());
  };

  const statusTone = (s: string) => {
    if (s === "paid") return "ok";
    if (s === "partial") return "warn";
    if (s === "overdue") return "danger";
    return "default";
  };

  const VIEW_META: Record<string, [string, string]> = {
    dashboard: ["Dashboard", "Overview of invoice payments"],
    invoices: ["Invoices", "All invoices and their payment status"],
    payments: ["Payments", "Recorded payments ledger"],
    customers: ["Customers", "Outstanding balances by customer"],
    aging: ["Aging Report", "Receivables by days overdue"],
    reports: ["Reports", "Summary and insights"],
  };

  return (
    <div className="space-y-4">
      {parsingPdf && (
        <div className="glass-ambient rounded-lg p-3 text-sm text-sky-400 animate-pulse">Parsing invoices, please wait...</div>
      )}
      {/* Page header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h1 className="text-xl font-bold">{VIEW_META[view][0]}</h1>
          <p className="text-sm glass-text-muted">{VIEW_META[view][1]}</p>
        </div>
        <div className="flex gap-2 items-center">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf"
            multiple
            className="hidden"
            onChange={handlePdfUpload}
          />
          <button
            className="btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            📄 Upload PDF Invoice
          </button>
        </div>
      </div>

      {/* Dashboard View */}
      {view === "dashboard" && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
            <Stat label="Total Invoiced" value={fmtMoney(totals.total, "RM")} sub={`${invoices.length} invoices`} />
            <Stat label="Total Paid" value={fmtMoney(totals.paid, "RM")} sub="Received to date" tone="ok" />
            <Stat label="Outstanding" value={fmtMoney(totals.out, "RM")} sub="Awaiting payment" tone="danger" />
            <Stat label="Overdue" value={fmtMoney(totals.over, "RM")} sub={`${totals.overCount} invoice(s) past due`} tone="warn" />
          </div>
          <Card title="Recent Invoices">
            {invoices.length === 0 ? (
              <div className="text-sm glass-text-muted py-8 text-center">No invoices yet</div>
            ) : (
              <DataTable
                columns={[
                  { key: "number", header: "Invoice #", value: (r) => r.invoiceNo, render: (r) => r.invoiceNo },
                  { key: "customer", header: "Customer", value: (r) => r.supplier, render: (r) => r.supplier },
                  { key: "due", header: "Due", value: (r) => r.dueDate, render: (r) => r.dueDate || "—" },
                  { key: "amount", header: "Amount", value: (r) => r.total, align: "right", render: (r) => fmtMoney(r.total, r.currency) },
                  { key: "balance", header: "Balance", value: (r) => balance(r), align: "right", render: (r) => fmtMoney(balance(r), r.currency) },
                  { key: "status", header: "Status", value: (r) => effectiveStatus(r), render: (r) => <Badge tone={statusTone(effectiveStatus(r))}>{STATUS_LABEL[effectiveStatus(r)]}</Badge> },
                ]}
                rows={[...invoices].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 6)}
                pageSize={6}
              />
            )}
          </Card>
          <Card title="Needs Attention">
            {invoices.filter((i) => effectiveStatus(i) === "overdue").length === 0 ? (
              <div className="text-sm glass-text-muted py-8 text-center">✓ All clear — no overdue invoices</div>
            ) : (
              <div className="space-y-2">
                {invoices.filter((i) => effectiveStatus(i) === "overdue").slice(0, 5).map((inv) => (
                  <div key={inv.id} className="flex items-center justify-between p-2 rounded-lg glass-ambient cursor-pointer" onClick={() => setDrawerInv(inv)}>
                    <div>
                      <div className="font-semibold glass-text-primary text-sm">{inv.invoiceNo}</div>
                      <div className="text-xs glass-text-muted">{inv.supplier}</div>
                    </div>
                    <div className="font-semibold text-rose-400 text-sm">{fmtMoney(balance(inv), inv.currency)}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card title="Aging Summary">
            <div className="space-y-2">
              {[
                ["Current", agingBuckets.current, "bg-emerald-500"],
                ["1–30 days", agingBuckets.d1_30, "bg-sky-500"],
                ["31–60 days", agingBuckets.d31_60, "bg-amber-500"],
                ["61–90 days", agingBuckets.d61_90, "bg-orange-500"],
                ["90+ days", agingBuckets.d90plus, "bg-rose-500"],
              ].map(([label, amt, color]) => {
                const max = Math.max(1, ...Object.values(agingBuckets));
                return (
                  <div key={label} className="flex items-center gap-3">
                    <div className="w-20 text-xs glass-text-muted">{label}</div>
                    <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden">
                      <div className={`h-full rounded-full ${color}`} style={{ width: `${(Number(amt) / max) * 100}%` }} />
                    </div>
                    <div className="w-24 text-right text-xs glass-text-primary font-medium">{fmtMoney(Number(amt), "RM")}</div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}

      {/* Invoices View */}
      {view === "invoices" && (
        <Card title="Invoices">
          <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
            <div className="flex gap-1 flex-wrap">
              {["all", "pending", "partial", "paid", "overdue"].map((s) => (
                <button key={s} className={`btn-secondary !py-1 !px-2 text-xs capitalize ${statusFilter === s ? "ring-1 ring-sky-500" : ""}`} onClick={() => setStatusFilter(s)}>
                  {s === "all" ? "All" : STATUS_LABEL[s]}
                </button>
              ))}
            </div>
            <div className="relative">
              <button type="button" className="btn-secondary !py-1 !px-2 text-xs" onClick={() => setShowCustomerMenu((v) => !v)}>
                Customers {customerFilter.length ? `(${customerFilter.length})` : "(All)"}
              </button>
              {showCustomerMenu && (
                <div className="absolute z-10 mt-1 glass-modal rounded-lg p-2 min-w-[160px] shadow-lg">
                  {CUSTOMERS.map((c) => (
                    <label key={c} className="flex items-center gap-2 text-xs py-1 cursor-pointer">
                      <input type="checkbox" checked={customerFilter.includes(c)} onChange={(e) => {
                        setCustomerFilter((prev) => e.target.checked ? [...prev, c] : prev.filter((x) => x !== c));
                      }} />
                      {c}
                    </label>
                  ))}
                  <button type="button" className="text-xs text-sky-400 mt-1" onClick={() => setCustomerFilter([])}>Clear</button>
                </div>
              )}
            </div>
            <SearchBox value={search} onChange={setSearch} placeholder="Search invoice, customer..." />
          </div>
            {selected.size > 0 && (
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs glass-text-muted">{selected.size} selected</span>
                <select className="input !py-1 !px-2 text-xs" value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)}>
                  <option value="UNPAID">Pending</option>
                  <option value="PART-PAID">Partial</option>
                  <option value="PAID">Paid</option>
                </select>
                <button className="btn-primary !py-1 !px-3 text-xs" onClick={handleBulkStatus}>Apply Status</button>
                <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => setSelected(new Set())}>Clear</button>
              </div>
            )}
            {filteredInvoices.length === 0 ? (
            <div className="text-sm glass-text-muted py-8 text-center">No invoices match your filters</div>
          ) : (
            <DataTable
              columns={[
                { key: "select", header: "", render: (r: any) => (
                  <input type="checkbox" checked={selected.has(r.id)} onChange={(e) => {
                    setSelected((prev) => {
                      const next = new Set(prev);
                      if (e.target.checked) next.add(r.id); else next.delete(r.id);
                      return next;
                    });
                  }} />
                ) },
                { key: "number", header: "Invoice #", value: (r) => r.invoiceNo },
                { key: "customer", header: "Customer", value: (r) => r.supplier },
                { key: "due", header: "Due", value: (r) => r.dueDate },
                { key: "amount", header: "Amount", value: (r) => r.total, align: "right" },
                { key: "balance", header: "Balance", value: (r) => balance(r), align: "right" },
                { key: "status", header: "Status", value: (r) => effectiveStatus(r) },
                { key: "actions", header: "Actions", render: (r) => (
                  <div className="flex gap-1">
                    <button className="btn-secondary !py-1 !px-2 text-xs" onClick={() => setEdit(r)}>Edit</button>
                    <button className="btn-danger !py-1 !px-2 text-xs" onClick={() => r.id && dbRemove(`invoices/${r.id}`)}>Delete</button>
                  </div>
                ) },
              ]}
              rows={filteredInvoices}
              pageSize={20}
            />
          )}
        </Card>
      )}

      {/* Payments View */}
      {view === "payments" && (
        <Card title="Payment Ledger">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm glass-text-muted">{filteredInvoices.length === 0 ? 0 : invoices.reduce((s, i) => s + (i.payments?.length || 0), 0)} payment(s)</span>
            <SearchBox value={search} onChange={setSearch} placeholder="Search..." />
          </div>
          {invoices.reduce((s, i) => s + (i.payments?.length || 0), 0) === 0 ? (
            <div className="text-sm glass-text-muted py-8 text-center">No payments recorded</div>
          ) : (
            <DataTable
              columns={[
                { key: "date", header: "Date", value: (r: any) => r.p.date, render: (r: any) => r.p.date ? new Date(r.p.date).toLocaleDateString() : "—" },
                { key: "number", header: "Invoice", value: (r: any) => r.inv.invoiceNo, render: (r: any) => <span className="font-mono text-sky-300">{r.inv.invoiceNo}</span> },
                { key: "customer", header: "Customer", value: (r: any) => r.inv.supplier, render: (r: any) => r.inv.supplier },
                { key: "method", header: "Method", value: (r: any) => r.p.method, render: (r: any) => r.p.method || "—" },
                { key: "reference", header: "Reference", value: (r: any) => r.p.reference, render: (r: any) => r.p.reference || "—" },
                { key: "amount", header: "Amount", value: (r: any) => r.p.amount, align: "right", render: (r: any) => <span className="text-emerald-400 font-semibold">{fmtMoney(r.p.amount, r.inv.currency)}</span> },
              ]}
              rows={invoices.flatMap((inv) => (inv.payments || []).map((p) => ({ inv, p }))).sort((a: any, b: any) => (b.p.date || "").localeCompare(a.p.date || ""))}
              pageSize={20}
            />
          )}
        </Card>
      )}

      {/* Customers View */}
      {view === "customers" && (
        <Card title="Customers by Outstanding Balance">
          {(() => {
            const map: Record<string, { total: number; paid: number; out: number; count: number; over: number }> = {};
            // Initialize all customers
            CUSTOMERS.forEach((c) => {
              map[c] = { total: 0, paid: 0, out: 0, count: 0, over: 0 };
            });
            invoices.forEach((inv) => {
              if (!map[inv.supplier]) map[inv.supplier] = { total: 0, paid: 0, out: 0, count: 0, over: 0 };
              const m = map[inv.supplier];
              m.total += Number(inv.total) || 0;
              m.paid += totalPaid(inv);
              m.out += balance(inv);
              m.count++;
              if (effectiveStatus(inv) === "overdue") m.over += balance(inv);
            });
            const list = Object.entries(map).sort((a, b) => b[1].out - a[1].out);
            return list.length === 0 ? (
              <div className="text-sm glass-text-muted py-8 text-center">No customers</div>
            ) : (
              <DataTable
                columns={[
                  { key: "name", header: "Customer", value: (r: any) => r[0], render: (r: any) => <span className="font-semibold">{r[0]}</span> },
                  { key: "count", header: "Invoices", value: (r: any) => r[1].count, align: "right", render: (r: any) => r[1].count },
                  { key: "total", header: "Invoiced", value: (r: any) => r[1].total, align: "right", render: (r: any) => fmtMoney(r[1].total, "RM") },
                  { key: "paid", header: "Paid", value: (r: any) => r[1].paid, align: "right", render: (r: any) => <span className="text-emerald-400">{fmtMoney(r[1].paid, "RM")}</span> },
                  { key: "out", header: "Outstanding", value: (r: any) => r[1].out, align: "right", render: (r: any) => <span className={r[1].over ? "text-rose-400 font-semibold" : "font-semibold"}>{fmtMoney(r[1].out, "RM")}</span> },
                ]}
                rows={list}
                pageSize={20}
              />
            );
          })()}
        </Card>
      )}

      {/* Aging View */}
      {view === "aging" && (
        <>
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <Stat label="Total Receivables" value={fmtMoney(Object.values(agingBuckets).reduce((a, b) => a + b, 0), "RM")} sub="Outstanding balance" />
            <Stat label="Overdue" value={fmtMoney(Object.values(agingBuckets).reduce((a, b) => a + b, 0) - agingBuckets.current, "RM")} sub="Past due date" tone="danger" />
            <Stat label="Current" value={fmtMoney(agingBuckets.current, "RM")} sub="Not yet due" tone="ok" />
          </div>
          <Card title="Receivables Aging">
            <div className="space-y-3">
              {[
                ["Current", agingBuckets.current, "bg-emerald-500"],
                ["1–30 days", agingBuckets.d1_30, "bg-sky-500"],
                ["31–60 days", agingBuckets.d31_60, "bg-amber-500"],
                ["61–90 days", agingBuckets.d61_90, "bg-orange-500"],
                ["90+ days", agingBuckets.d90plus, "bg-rose-500"],
              ].map(([label, amt, color]) => {
                const max = Math.max(1, ...Object.values(agingBuckets));
                return (
                  <div key={label} className="flex items-center gap-3">
                    <div className="w-20 text-xs glass-text-muted">{label}</div>
                    <div className="flex-1 h-3 rounded-full bg-white/5 overflow-hidden">
                      <div className={`h-full rounded-full ${color}`} style={{ width: `${(Number(amt) / max) * 100}%` }} />
                    </div>
                    <div className="w-28 text-right text-sm glass-text-primary font-medium">{fmtMoney(Number(amt), "RM")}</div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}

      {/* Reports View */}
      {view === "reports" && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
            <Stat label="Invoiced" value={fmtMoney(totals.total, "RM")} sub={`${invoices.length} invoices`} />
            <Stat label="Collection Rate" value={`${totals.total ? Math.round((totals.paid / totals.total) * 100) : 0}%`} sub={`${fmtMoney(totals.paid, "RM")} collected`} tone="ok" />
            <Stat label="Outstanding" value={fmtMoney(totals.out, "RM")} sub={`of ${fmtMoney(totals.total, "RM")}`} tone="danger" />
            <Stat label="Overdue Ratio" value={`${totals.out ? Math.round((totals.over / totals.out) * 100) : 0}%`} sub={`${fmtMoney(totals.over, "RM")} overdue`} tone="warn" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card title="Payments by Method">
              {(() => {
                const methods: Record<string, number> = {};
                invoices.forEach((inv) => (inv.payments || []).forEach((p) => {
                  methods[p.method || "Other"] = (methods[p.method || "Other"] || 0) + Number(p.amount || 0);
                }));
                const mList = Object.entries(methods).sort((a, b) => b[1] - a[1]);
                const mMax = Math.max(1, ...mList.map((m) => m[1]));
                return mList.length === 0 ? (
                  <div className="text-sm glass-text-muted py-8 text-center">No payments yet</div>
                ) : (
                  <div className="space-y-3">
                    {mList.map(([m, amt]) => (
                      <div key={m} className="flex items-center gap-3">
                        <div className="w-28 text-xs glass-text-muted truncate">{m}</div>
                        <div className="flex-1 h-3 rounded-full bg-white/5 overflow-hidden">
                          <div className="h-full rounded-full bg-sky-500" style={{ width: `${(amt / mMax) * 100}%` }} />
                        </div>
                        <div className="w-24 text-right text-sm glass-text-primary font-medium">{fmtMoney(amt, "RM")}</div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </Card>
            <Card title="Receivables Mix">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-20 text-xs glass-text-muted">Current</div>
                  <div className="flex-1 h-3 rounded-full bg-white/5 overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500" style={{ width: `${Object.values(agingBuckets).reduce((a, b) => a + b, 0) ? (agingBuckets.current / Object.values(agingBuckets).reduce((a, b) => a + b, 0)) * 100 : 0}%` }} />
                  </div>
                  <div className="w-28 text-right text-sm glass-text-primary font-medium">{fmtMoney(agingBuckets.current, "RM")}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-20 text-xs glass-text-muted">Overdue</div>
                  <div className="flex-1 h-3 rounded-full bg-white/5 overflow-hidden">
                    <div className="h-full rounded-full bg-rose-500" style={{ width: `${Object.values(agingBuckets).reduce((a, b) => a + b, 0) ? ((Object.values(agingBuckets).reduce((a, b) => a + b, 0) - agingBuckets.current) / Object.values(agingBuckets).reduce((a, b) => a + b, 0)) * 100 : 0}%` }} />
                  </div>
                  <div className="w-28 text-right text-sm glass-text-primary font-medium">{fmtMoney(Object.values(agingBuckets).reduce((a, b) => a + b, 0) - agingBuckets.current, "RM")}</div>
                </div>
                <div className="pt-2">
                  <button className="btn-secondary !py-1 !px-3 text-xs" onClick={() => setView("aging")}>Open Aging Report</button>
                </div>
              </div>
            </Card>
          </div>
        </>
      )}

      {/* New Invoice Modal */}
      {isNew && (
        <Modal title="New Invoice" onClose={() => setIsNew(false)}>
          <InvoiceForm invoice={edit || { ...EMPTY }} onChange={setEdit} onSave={() => edit && handleSave(edit)} onCancel={() => { setEdit(null); setIsNew(false); }} />
        </Modal>
      )}

      {/* Edit Invoice Modal */}
      {edit && !isNew && (
        <Modal title="Edit Invoice" onClose={() => setEdit(null)}>
          <InvoiceForm invoice={edit} onChange={setEdit} onSave={() => handleSave(edit)} onCancel={() => setEdit(null)} />
        </Modal>
      )}

      {/* Payment Modal */}
      {payInv && (
        <Modal title="Record Payment" onClose={() => setPayInv(null)}>
          <PaymentForm
            invoice={payInv}
            onSave={(amount, date, method, reference) => handlePayment(payInv, amount, date, method, reference)}
            onCancel={() => setPayInv(null)}
          />
        </Modal>
      )}

      {/* Invoice Detail Drawer */}
      {drawerInv && (
        <Modal title={drawerInv.invoiceNo} onClose={() => setDrawerInv(null)}>
          <div className="space-y-3">
            <Badge tone={statusTone(effectiveStatus(drawerInv))}>{STATUS_LABEL[effectiveStatus(drawerInv)]}</Badge>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><span className="glass-text-muted">Customer:</span> <span className="glass-text-primary">{drawerInv.supplier}</span></div>
              <div><span className="glass-text-muted">Issued:</span> <span className="glass-text-primary">{drawerInv.createdAt ? new Date(drawerInv.createdAt).toLocaleDateString() : "—"}</span></div>
              <div><span className="glass-text-muted">Due:</span> <span className="glass-text-primary">{drawerInv.dueDate || "—"}</span></div>
              <div><span className="glass-text-muted">Invoice Amount:</span> <span className="glass-text-primary">{fmtMoney(drawerInv.total, drawerInv.currency)}</span></div>
              <div><span className="glass-text-muted">Paid:</span> <span className="glass-text-primary">{fmtMoney(totalPaid(drawerInv), drawerInv.currency)}</span></div>
              <div><span className="glass-text-muted">Balance:</span> <span className="glass-text-primary font-semibold">{fmtMoney(balance(drawerInv), drawerInv.currency)}</span></div>
            </div>
            {balance(drawerInv) > 0 && (
              <button className="btn-primary w-full" onClick={() => { setDrawerInv(null); setPayInv(drawerInv); }}>Record Payment</button>
            )}
            {drawerInv.pdfUrl && (
              <button className="btn-secondary w-full text-center block" onClick={() => {
                try {
                  const b64 = drawerInv.pdfUrl!.split(",")[1];
                  const bin = atob(b64);
                  const bytes = new Uint8Array(bin.length);
                  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
                  const blob = new Blob([bytes], { type: "application/pdf" });
                  const url = URL.createObjectURL(blob);
                  window.open(url, "_blank");
                  setTimeout(() => URL.revokeObjectURL(url), 10000);
                } catch {
                  window.open(drawerInv.pdfUrl!, "_blank");
                }
              }}>📄 View PDF Invoice</button>
            )}
            <div className="text-sm font-semibold glass-text-primary pt-2">Payment History</div>
            {(drawerInv.payments || []).length === 0 ? (
              <div className="text-sm glass-text-muted py-4 text-center">No payments recorded</div>
            ) : (
              <div className="space-y-2">
                {(drawerInv.payments || []).slice().sort((a, b) => (b.date || "").localeCompare(a.date || "")).map((p) => (
                  <div key={p.id} className="glass-ambient rounded-lg p-3">
                    <div className="flex justify-between">
                      <span className="text-emerald-400 font-semibold">{fmtMoney(p.amount, drawerInv.currency)}</span>
                      <span className="text-xs glass-text-muted">{p.date ? new Date(p.date).toLocaleDateString() : "—"}</span>
                    </div>
                    <div className="text-xs glass-text-muted mt-1">{p.method} {p.reference ? `· ${p.reference}` : ""}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* New Invoice Button */}
      <button
        className="fixed bottom-6 right-6 btn-primary shadow-lg"
        onClick={() => { setEdit({ ...EMPTY }); setIsNew(true); }}
      >
        + New Invoice
      </button>
    </div>
  );
}

function InvoiceForm({ invoice, onChange, onSave, onCancel }: { invoice: Inv; onChange: (v: Inv) => void; onSave: () => void; onCancel: () => void }) {
  const set = (k: keyof Inv, v: any) => onChange({ ...invoice, [k]: v });
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Invoice Number"><input className="input" value={invoice.invoiceNo} onChange={(e) => set("invoiceNo", e.target.value)} placeholder="INV-2026-0001" /></Field>
        <Field label="Customer">
          <select className="input" value={invoice.supplier} onChange={(e) => set("supplier", e.target.value)}>
            <option value="">Select customer...</option>
            {CUSTOMERS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Issue Date"><input className="input" type="date" value={invoice.createdAt ? new Date(invoice.createdAt).toISOString().slice(0, 10) : ""} onChange={(e) => set("createdAt", new Date(e.target.value).getTime())} /></Field>
        <Field label="Due Date"><input className="input" type="date" value={invoice.dueDate} onChange={(e) => set("dueDate", e.target.value)} /></Field>
        <Field label="Amount (RM)"><input className="input" type="number" step="0.01" value={invoice.total} onChange={(e) => set("total", Number(e.target.value))} /></Field>
        <Field label="Status">
          <select className="input" value={invoice.paymentStatus} onChange={(e) => set("paymentStatus", e.target.value)}>
            <option value="UNPAID">Pending</option>
            <option value="PART-PAID">Partial</option>
            <option value="PAID">Paid</option>
          </select>
        </Field>
      </div>
      <div className="flex gap-2 justify-end pt-2">
        {invoice.pdfUrl && (
          <button type="button" className="btn-secondary" onClick={() => {
            try {
              const b64 = invoice.pdfUrl!.split(",")[1];
              const bin = atob(b64);
              const bytes = new Uint8Array(bin.length);
              for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              const blob = new Blob([bytes], { type: "application/pdf" });
              const url = URL.createObjectURL(blob);
              window.open(url, "_blank");
              setTimeout(() => URL.revokeObjectURL(url), 10000);
            } catch {
              window.open(invoice.pdfUrl!, "_blank");
            }
          }}>📄 View Invoice</button>
        )}
        <button className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button className="btn-primary" onClick={(e) => { e.stopPropagation(); onSave(); }}>Save Invoice</button>
      </div>
    </div>
  );
}

function PaymentForm({ invoice, onSave, onCancel }: { invoice: Inv; onSave: (amount: number, date: string, method: string, reference: string) => void; onCancel: () => void }) {
  const [amount, setAmount] = useState(balance(invoice));
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState("Bank Transfer");
  const [reference, setReference] = useState("");
  return (
    <div className="space-y-3">
      <div className="glass-ambient rounded-lg p-3 text-sm">
        Invoice <b>{invoice.invoiceNo}</b> · {invoice.supplier}<br />
        Outstanding balance: <b className="text-rose-400">{fmtMoney(balance(invoice), invoice.currency)}</b>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount (RM)"><input className="input" type="number" step="0.01" value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></Field>
        <Field label="Payment Date"><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      </div>
      <Field label="Method">
        <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option>Bank Transfer</option>
          <option>Cheque</option>
          <option>Cash</option>
          <option>Credit Card</option>
          <option>FPX</option>
        </select>
      </Field>
      <Field label="Reference (optional)"><input className="input" value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Transaction / cheque no." /></Field>
      <div className="flex gap-2 justify-end pt-2">
        <button className="btn-secondary" onClick={onCancel}>Cancel</button>
        <button className="btn-primary" onClick={() => onSave(amount, date, method, reference)}>Record Payment</button>
      </div>
    </div>
  );
}
