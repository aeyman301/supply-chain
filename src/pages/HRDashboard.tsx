import { useMemo } from "react";
import { useDbList } from "../lib/db";
import { Card, Stat } from "../components/ui";
import { currentMonth, fmtQty } from "../lib/format";
import type { LeaveRec } from "../lib/hr";

function BreakdownCard({ title, field, records }: { title: string; field: keyof LeaveRec; records: LeaveRec[] }) {
  const rows = useMemo(() => {
    const map = new Map<string, { apps: number; days: number }>();
    for (const r of records) {
      const label = String(r[field] ?? "").trim() || "—";
      const cur = map.get(label) ?? { apps: 0, days: 0 };
      cur.apps += 1;
      cur.days += Number(r.days) || 0;
      map.set(label, cur);
    }
    return [...map.entries()]
      .map(([label, v]) => ({ label, ...v }))
      .sort((a, b) => b.days - a.days || b.apps - a.apps);
  }, [records, field]);

  const max = Math.max(1, ...rows.map((r) => r.days || r.apps));

  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <div className="text-sm glass-text-muted py-6 text-center">No leave applications yet</div>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <div key={r.label}>
              <div className="flex justify-between text-sm">
                <span className="truncate">{r.label}</span>
                <span className="glass-text-muted text-xs shrink-0 ml-2">
                  {fmtQty(r.apps)} app · {fmtQty(r.days)} day(s)
                </span>
              </div>
              <div className="h-2 rounded bg-white/10 mt-1 overflow-hidden">
                <div
                  className="h-full bg-sky-400/70"
                  style={{ width: `${Math.round(((r.days || r.apps) / max) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export default function HRDashboard() {
  const { list, error } = useDbList<LeaveRec>("leaveApplications");
  const month = currentMonth();

  const totals = useMemo(() => {
    const monthRecords = list.filter((r) => (r.fromDate ?? "").startsWith(month));
    const days = (records: LeaveRec[]) => records.reduce((s, r) => s + (Number(r.days) || 0), 0);
    return {
      apps: list.length,
      days: days(list),
      monthApps: monthRecords.length,
      monthDays: days(monthRecords),
    };
  }, [list, month]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">HR — Dashboard</h1>
        <p className="text-sm glass-text-muted">Leave application overview</p>
      </div>

      {error && <div className="text-sm text-rose-400">Could not load leave applications: {error}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Stat label="Leave Applications" value={fmtQty(totals.apps)} sub="All records" />
        <Stat label="Total Leave Days" value={fmtQty(totals.days)} sub="Days applied for" />
        <Stat
          label="This Month"
          value={fmtQty(totals.monthApps)}
          sub={`${month} · ${fmtQty(totals.monthDays)} day(s)`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <BreakdownCard title="By Leave Type" field="leaveType" records={list} />
        <BreakdownCard title="By Department" field="department" records={list} />
      </div>
    </div>
  );
}
