import { useMemo, useState } from "react";
import { dbRemove, dbSet, useDbList } from "../lib/db";
import { Card, DataTable, Field, Modal, SearchBox, type Column } from "../components/ui";
import { fmtQty } from "../lib/format";
import { LEAVE_TYPES, type LeaveRec } from "../lib/hr";

export default function HRRecords() {
  const { list, loading, error } = useDbList<LeaveRec>("leaveApplications");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<LeaveRec | null>(null);

  const rows = useMemo(() => {
    const sorted = [...list].sort((a, b) =>
      (b.fromDate ?? "").localeCompare(a.fromDate ?? "")
    );
    const needle = q.trim().toLowerCase();
    if (!needle) return sorted;
    return sorted.filter((r) =>
      [r.name, r.empNo, r.department, r.position, r.leaveType].some((v) =>
        String(v ?? "").toLowerCase().includes(needle)
      )
    );
  }, [list, q]);

  const save = async () => {
    if (!edit) return;
    const { id, ...rec } = edit;
    await dbSet(`leaveApplications/${id}`, rec);
    setEdit(null);
  };

  const del = async (r: LeaveRec) => {
    if (!window.confirm(`Delete leave application for ${r.name || "this employee"}?`)) return;
    await dbRemove(`leaveApplications/${r.id}`);
  };

  const columns: Column<LeaveRec>[] = [
    { key: "name", header: "Employee", render: (r) => r.name || "—" },
    { key: "empNo", header: "Emp No", render: (r) => r.empNo || "—" },
    { key: "department", header: "Department", render: (r) => r.department || "—" },
    { key: "leaveType", header: "Leave Type", render: (r) => r.leaveType || "—" },
    { key: "fromDate", header: "From", render: (r) => r.fromDate || "—" },
    { key: "toDate", header: "To", render: (r) => r.toDate || "—" },
    { key: "days", header: "Days", align: "right", render: (r) => fmtQty(Number(r.days) || 0) },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (r) => (
        <div className="flex gap-3 justify-end">
          <button className="text-xs text-sky-400" onClick={() => setEdit({ ...r })}>
            Edit
          </button>
          <button className="text-xs text-red-400" onClick={() => del(r)}>
            Delete
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">HR — Leave Records</h1>
        <p className="text-sm glass-text-muted">
          All leave applications submitted through the leave application form
        </p>
      </div>

      {error && (
        <div className="text-sm text-rose-400">Could not load leave records: {error}</div>
      )}

      <Card title="Leave Records">
        <div className="mb-3 max-w-sm">
          <SearchBox value={q} onChange={setQ} placeholder="Search name, employee no., department, leave type" />
        </div>
        <DataTable
          columns={columns}
          rows={rows}
          emptyText={loading ? "Loading leave records…" : "No leave applications yet"}
          pageSize={25}
        />
      </Card>

      {edit && (
        <Modal title="Edit Leave Application" onClose={() => setEdit(null)} wide>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Field label="Employee Name">
              <input className="glass-input" value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </Field>
            <Field label="Employee No.">
              <input className="glass-input" value={edit.empNo ?? ""} onChange={(e) => setEdit({ ...edit, empNo: e.target.value })} />
            </Field>
            <Field label="Department">
              <input className="glass-input" value={edit.department ?? ""} onChange={(e) => setEdit({ ...edit, department: e.target.value })} />
            </Field>
            <Field label="Position">
              <input className="glass-input" value={edit.position ?? ""} onChange={(e) => setEdit({ ...edit, position: e.target.value })} />
            </Field>
            <Field label="Leave Type">
              <select className="glass-input" value={edit.leaveType ?? ""} onChange={(e) => setEdit({ ...edit, leaveType: e.target.value })}>
                <option value="">—</option>
                {LEAVE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Duration (days)">
              <input
                className="glass-input"
                type="number"
                value={edit.days ?? 0}
                onChange={(e) => setEdit({ ...edit, days: Number(e.target.value) })}
              />
            </Field>
            <Field label="From Date">
              <input className="glass-input" type="date" value={edit.fromDate ?? ""} onChange={(e) => setEdit({ ...edit, fromDate: e.target.value })} />
            </Field>
            <Field label="To Date">
              <input className="glass-input" type="date" value={edit.toDate ?? ""} onChange={(e) => setEdit({ ...edit, toDate: e.target.value })} />
            </Field>
          </div>
          <Field label="Reason">
            <textarea className="glass-input" rows={3} value={edit.reason ?? ""} onChange={(e) => setEdit({ ...edit, reason: e.target.value })} />
          </Field>
          <div className="flex gap-2 justify-end pt-4">
            <button className="glass-btn-secondary" onClick={() => setEdit(null)}>
              Cancel
            </button>
            <button className="glass-btn-primary" onClick={save}>
              Save
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
