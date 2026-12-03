import { useMemo, useState } from "react";
import { dbPush, dbRemove, dbSet, useDbList } from "../lib/db";
import { Card, DataTable, Field, Modal, SearchBox, type Column } from "../components/ui";
import { todayISO } from "../lib/format";
import type { InOutRec } from "../lib/hr";

type Form = { name: string; empNo: string; date: string; timeIn: string; timeOut: string; remarks: string };

const emptyForm = (): Form => ({
  name: "",
  empNo: "",
  date: todayISO(),
  timeIn: "",
  timeOut: "",
  remarks: "",
});

const nowTime = () => new Date().toTimeString().slice(0, 5);

/** Time between in and out; "—" when a time is missing or out is before in. */
function duration(r: InOutRec): string {
  if (!r.timeIn || !r.timeOut) return "—";
  const toMins = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : NaN;
  };
  const mins = toMins(r.timeOut) - toMins(r.timeIn);
  if (!Number.isFinite(mins) || mins <= 0) return "—";
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

export default function HRInOut() {
  const { list, loading, error } = useDbList<InOutRec>("inOutRecords");
  const [form, setForm] = useState<Form>(emptyForm);
  const [saved, setSaved] = useState(false);
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<InOutRec | null>(null);

  const canSave = !!(form.name.trim() || form.empNo.trim());

  const rows = useMemo(() => {
    const sorted = [...list].sort(
      (a, b) =>
        (b.date ?? "").localeCompare(a.date ?? "") ||
        (b.timeIn ?? "").localeCompare(a.timeIn ?? "")
    );
    const needle = q.trim().toLowerCase();
    if (!needle) return sorted;
    return sorted.filter((r) =>
      [r.name, r.empNo, r.remarks].some((v) => String(v ?? "").toLowerCase().includes(needle))
    );
  }, [list, q]);

  const submit = async () => {
    if (!canSave) return;
    await dbPush("inOutRecords", form);
    setForm({ ...emptyForm(), date: form.date });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const saveEdit = async () => {
    if (!edit) return;
    const { id, ...rec } = edit;
    await dbSet(`inOutRecords/${id}`, rec);
    setEdit(null);
  };

  const del = async (r: InOutRec) => {
    if (!window.confirm(`Delete the in/out record for ${r.name || "this employee"} on ${r.date || "—"}?`)) return;
    await dbRemove(`inOutRecords/${r.id}`);
  };

  const columns: Column<InOutRec>[] = [
    { key: "date", header: "Date", render: (r) => r.date || "—" },
    { key: "name", header: "Employee", render: (r) => r.name || "—" },
    { key: "empNo", header: "Emp No", render: (r) => r.empNo || "—" },
    { key: "timeIn", header: "In", align: "center", render: (r) => r.timeIn || "—" },
    { key: "timeOut", header: "Out", align: "center", render: (r) => r.timeOut || "—" },
    { key: "duration", header: "Duration", align: "right", render: (r) => duration(r) },
    { key: "remarks", header: "Remarks", render: (r) => r.remarks || "—" },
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
        <h1 className="text-xl font-bold">HR — In/Out Record</h1>
        <p className="text-sm glass-text-muted">Employee clock in and clock out records</p>
      </div>

      {error && <div className="text-sm text-rose-400">Could not load in/out records: {error}</div>}

      <Card title="New In/Out Record">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Employee Name">
            <input className="glass-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Employee No.">
            <input className="glass-input" value={form.empNo} onChange={(e) => setForm({ ...form, empNo: e.target.value })} />
          </Field>
          <Field label="Date">
            <input className="glass-input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Time In">
            <div className="flex gap-2">
              <input className="glass-input" type="time" value={form.timeIn} onChange={(e) => setForm({ ...form, timeIn: e.target.value })} />
              <button type="button" className="glass-btn-secondary shrink-0 !px-2" onClick={() => setForm({ ...form, timeIn: nowTime() })}>
                Now
              </button>
            </div>
          </Field>
          <Field label="Time Out">
            <div className="flex gap-2">
              <input className="glass-input" type="time" value={form.timeOut} onChange={(e) => setForm({ ...form, timeOut: e.target.value })} />
              <button type="button" className="glass-btn-secondary shrink-0 !px-2" onClick={() => setForm({ ...form, timeOut: nowTime() })}>
                Now
              </button>
            </div>
          </Field>
          <Field label="Remarks">
            <input className="glass-input" value={form.remarks} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
          </Field>
        </div>
        <div className="flex justify-end pt-2">
          <button className="glass-btn-primary" disabled={!canSave} onClick={submit}>
            {saved ? "Saved" : "Add Record"}
          </button>
        </div>
      </Card>

      <Card title="In/Out Records">
        <div className="mb-3 max-w-sm">
          <SearchBox value={q} onChange={setQ} placeholder="Search name, employee no., remarks" />
        </div>
        <DataTable
          columns={columns}
          rows={rows}
          emptyText={loading ? "Loading in/out records…" : "No in/out records yet"}
          pageSize={25}
        />
      </Card>

      {edit && (
        <Modal title="Edit In/Out Record" onClose={() => setEdit(null)} wide>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Field label="Employee Name">
              <input className="glass-input" value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
            </Field>
            <Field label="Employee No.">
              <input className="glass-input" value={edit.empNo ?? ""} onChange={(e) => setEdit({ ...edit, empNo: e.target.value })} />
            </Field>
            <Field label="Date">
              <input className="glass-input" type="date" value={edit.date ?? ""} onChange={(e) => setEdit({ ...edit, date: e.target.value })} />
            </Field>
            <Field label="Time In">
              <input className="glass-input" type="time" value={edit.timeIn ?? ""} onChange={(e) => setEdit({ ...edit, timeIn: e.target.value })} />
            </Field>
            <Field label="Time Out">
              <input className="glass-input" type="time" value={edit.timeOut ?? ""} onChange={(e) => setEdit({ ...edit, timeOut: e.target.value })} />
            </Field>
            <Field label="Remarks">
              <input className="glass-input" value={edit.remarks ?? ""} onChange={(e) => setEdit({ ...edit, remarks: e.target.value })} />
            </Field>
          </div>
          <div className="flex gap-2 justify-end pt-4">
            <button className="glass-btn-secondary" onClick={() => setEdit(null)}>
              Cancel
            </button>
            <button className="glass-btn-primary" onClick={saveEdit}>
              Save
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
