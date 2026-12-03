import { useState } from "react";
import { Card, Stat } from "../components/ui";
import { fmtMoney, fmtQty } from "../lib/format";
import type { DbData } from "../db-context";
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from "recharts";

export default function MasterDashboard({ db }: { db: DbData }) {
  const [range, setRange] = useState<"7" | "30" | "all">("30");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const filteredDowntime = db.downtime.filter((d: any) => {
    const dt = d.date || "";
    if (fromDate && dt < fromDate) return false;
    if (toDate && dt > toDate) return false;
    if (!fromDate && !toDate) {
      const cutoff = new Date();
      cutoff.setDate(cutoff.getDate() - (range === "7" ? 7 : 30));
      const cutStr = cutoff.toISOString().slice(0, 10);
      if (dt < cutStr) return false;
    }
    return true;
  });
  const invTotal = db.invoices.reduce((s, i: any) => s + Number(i.total || 0), 0);
  const invPaid = db.invoices.reduce((s, i: any) => s + (i.payments || []).reduce((p: number, x: any) => p + Number(x.amount || 0), 0), 0);
  const stockValue = db.rawStock.reduce((s: any, x: any) => {
    const item = db.items.find((i: any) => i.pnaPartNo === x.partNo);
    return s + x.closing * (item?.price ?? 0);
  }, 0);
  const maintOpen = db.maintRequests.filter((r: any) => (r.status || "").toLowerCase() !== "completed").length;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Master Dashboard</h1>
        <p className="text-sm glass-text-muted">Aggregated overview across all departments</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
        <Stat label="Invoices" value={fmtMoney(invTotal, "RM")} sub={`${db.invoices.length} invoices`} />
        <Stat label="Collected" value={fmtMoney(invPaid, "RM")} sub="received" tone="ok" />
        <Stat label="Stock Value" value={fmtMoney(stockValue, "RM")} sub={`${db.items.length} items`} />
        <Stat label="Open Maint." value={fmtQty(maintOpen)} sub={`${db.maintRequests.length} requests`} tone="warn" />
      </div>
      <Card title="Department Summary">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
          <div className="glass-ambient rounded-lg p-3">
            <div className="font-semibold">Supply Chain</div>
            <div className="glass-text-muted text-xs">Items: {db.items.length} · PO lines: {db.poLines.length} · Stock: {db.rawStock.length}</div>
          </div>
          <div className="glass-ambient rounded-lg p-3">
            <div className="font-semibold">Maintenance</div>
            <div className="glass-text-muted text-xs">Requests: {db.maintRequests.length} · Open: {maintOpen}</div>
          </div>
          <div className="glass-ambient rounded-lg p-3">
            <div className="font-semibold">Production</div>
            <div className="glass-text-muted text-xs">Daily: {db.prodDaily.length} · IPQC: {db.prodIpqc.length}</div>
          </div>
          <div className="glass-ambient rounded-lg p-3">
            <div className="font-semibold">Accounting</div>
            <div className="glass-text-muted text-xs">Invoices: {db.invoices.length} · Customers: {new Set(db.invoices.map((i: any) => i.supplier)).size}</div>
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card title="Department Distribution">
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={[
                { name: "Supply Chain", value: db.items.length },
                { name: "Maintenance", value: db.maintRequests.length },
                { name: "Production", value: db.prodDaily.length },
                { name: "Accounting", value: db.invoices.length },
              ]} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                <Cell fill="#38bdf8" />
                <Cell fill="#f59e0b" />
                <Cell fill="#10b981" />
                <Cell fill="#a78bfa" />
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Key Metrics">
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={[
              { name: "Items", value: db.items.length },
              { name: "PO Lines", value: db.poLines.length },
              { name: "Invoices", value: db.invoices.length },
              { name: "Maint Req", value: db.maintRequests.length },
            ]}>
              <XAxis dataKey="name" />
              <YAxis />
              <Tooltip />
              <Bar dataKey="value" fill="#38bdf8" />
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <Card title="Spare Part Status">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 mb-3">
          <Stat label="Total Parts" value={fmtQty(db.maintParts.length)} />
          <Stat label="Low Stock" value={fmtQty(db.maintParts.filter((p: any) => p.currentStock <= p.minStock).length)} tone="danger" />
          <Stat label="Issues" value={fmtQty(db.maintIssues.filter((i: any) => i.type === "ISSUE").length)} />
          <Stat label="Receives" value={fmtQty(db.maintIssues.filter((i: any) => i.type === "RECEIVE").length)} tone="ok" />
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={(() => {
            const m = new Map<string, number>();
            db.maintParts.forEach((p: any) => { m.set(p.category || "OTHER", (m.get(p.category || "OTHER") || 0) + 1); });
            return [...m.entries()].map(([name, value]) => ({ name, value }));
          })()}>
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="value" fill="#f59e0b" />
          </BarChart>
        </ResponsiveContainer>
      </Card>
      <Card title="Machine Downtime Summary">
        <div className="flex items-center gap-2 mb-3 flex-wrap">
          <button className={`btn-secondary !py-1 !px-2 text-xs ${range === "7" && !fromDate && !toDate ? "ring-1 ring-sky-500" : ""}`} onClick={() => { setRange("7"); setFromDate(""); setToDate(""); }}>Last 7 days</button>
          <button className={`btn-secondary !py-1 !px-2 text-xs ${range === "30" && !fromDate && !toDate ? "ring-1 ring-sky-500" : ""}`} onClick={() => { setRange("30"); setFromDate(""); setToDate(""); }}>Last 30 days</button>
          <input type="date" className="input !py-1 !px-2 text-xs" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
          <input type="date" className="input !py-1 !px-2 text-xs" value={toDate} onChange={(e) => setToDate(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3 mb-3">
          <Stat label="Downtime Logs" value={fmtQty(filteredDowntime.length)} />
          <Stat label="Machines" value={fmtQty(new Set(filteredDowntime.map((d: any) => d.machine)).size)} />
          <Stat label="Downtime (min)" value={fmtQty(filteredDowntime.reduce((s: number, d: any) => s + (d.downtimeMin || 0), 0))} tone="danger" />
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={(() => {
            const m = new Map<string, number>();
            filteredDowntime.forEach((d: any) => { const k = d.machine || "Unknown"; m.set(k, (m.get(k) || 0) + (d.downtimeMin || 0)); });
            return [...m.entries()].map(([name, value]) => ({ name, value })).slice(0, 8);
          })()}>
            <XAxis dataKey="name" />
            <YAxis />
            <Tooltip />
            <Bar dataKey="value" fill="#ef4444" />
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </div>
  );
}
