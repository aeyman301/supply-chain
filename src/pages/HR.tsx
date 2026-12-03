import { useState } from "react";
import { dbPush } from "../lib/db";
import { Card, Field } from "../components/ui";
import { LEAVE_TYPES } from "../lib/hr";

const emptyForm = { name: "", empNo: "", department: "", position: "", leaveType: "", fromDate: "", toDate: "", days: 0, reason: "" };
const emptyApprovals = {
  Applicant: { name: "", position: "", date: "" },
  "Relief Person": { name: "", position: "", date: "" },
  Approver: { name: "", position: "", date: "" },
  "Record Verifier": { name: "", position: "", date: "" },
};

export default function HRPage() {
  const [form, setForm] = useState(emptyForm);
  const [approvals, setApprovals] = useState<Record<string, { name: string; position: string; date: string }>>(emptyApprovals);
  const [submitted, setSubmitted] = useState(false);
  const [sig, setSig] = useState<Record<string, string>>({});

  const SignaturePad = ({ role }: { role: string }) => {
    const canvasRef = (el: HTMLCanvasElement | null) => {
      if (!el) return;
      el.setAttribute("data-role", role);
      const ctx = el.getContext("2d");
      if (!ctx) return;
      let drawing = false;
      const start = (e: any) => { drawing = true; const r = el.getBoundingClientRect(); const x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; const y = (e.touches ? e.touches[0].clientY : e.clientY) - r.top; ctx.beginPath(); ctx.moveTo(x, y); };
      const move = (e: any) => { if (!drawing) return; const r = el.getBoundingClientRect(); const x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; const y = (e.touches ? e.touches[0].clientY : e.clientY) - r.top; ctx.lineTo(x, y); ctx.stroke(); };
      const end = () => { drawing = false; setSig((s) => ({ ...s, [role]: el.toDataURL() })); };
      el.onmousedown = start; el.onmousemove = move; el.onmouseup = end; el.onmouseleave = end;
      el.ontouchstart = (e: any) => { e.preventDefault(); start(e); };
      el.ontouchmove = (e: any) => { e.preventDefault(); move(e); };
      el.ontouchend = (e: any) => { e.preventDefault(); end(); };
    };
    return (
      <div className="space-y-1">
        <canvas ref={canvasRef} width={400} height={160} className="border border-white/20 rounded bg-white/5 w-full touch-none" style={{ touchAction: "none" }} />
        <button type="button" className="text-xs text-slate-400" onClick={() => { const c = document.querySelector(`canvas[data-role="${role}"]`) as HTMLCanvasElement; if (c) { c.getContext("2d")?.clearRect(0, 0, c.width, c.height); setSig((s) => ({ ...s, [role]: "" })); } }}>Clear</button>
      </div>
    );
  };

  const submit = async () => {
    const rec = { ...form, approvals: { ...approvals, _sig: sig } };
    await dbPush("leaveApplications", rec);
    setForm(emptyForm);
    setApprovals(emptyApprovals);
    setSig({});
    setSubmitted(true);
    setTimeout(() => setSubmitted(false), 2000);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">HR — Leave Application</h1>
        <p className="text-sm glass-text-muted">
          Employee leave application form — submitted applications are listed under HR → Leave Records
        </p>
      </div>

      <Card title="Leave Application Form">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Field label="Employee Name"><input className="glass-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label="Employee No."><input className="glass-input" value={form.empNo} onChange={(e) => setForm({ ...form, empNo: e.target.value })} /></Field>
          <Field label="Department"><input className="glass-input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} /></Field>
          <Field label="Position"><input className="glass-input" value={form.position} onChange={(e) => setForm({ ...form, position: e.target.value })} /></Field>
          <Field label="Duration (days)"><input className="glass-input" type="number" value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })} /></Field>
          <Field label="From Date"><input className="glass-input" type="date" value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} /></Field>
          <Field label="To Date"><input className="glass-input" type="date" value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} /></Field>
        </div>
        <Field label="Leave Type">
          <div className="flex flex-wrap gap-3">
            {LEAVE_TYPES.map((t) => (
              <label key={t} className="flex items-center gap-1 text-sm">
                <input type="checkbox" checked={form.leaveType === t} onChange={() => setForm({ ...form, leaveType: t })} />
                {t}
              </label>
            ))}
          </div>
        </Field>
        <Field label="Reason"><textarea className="glass-input" rows={3} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></Field>
        <div className="flex gap-2 justify-end pt-2">
          <button className="glass-btn-primary" onClick={submit}>{submitted ? "Submitted" : "Submit"}</button>
        </div>
      </Card>

      <Card title="Approval">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {["Applicant", "Relief Person", "Approver", "Record Verifier"].map((label) => (
            <div key={label} className="border border-white/20 rounded-lg p-3 text-xs space-y-2">
              <div className="font-semibold text-center">{label}</div>
              <Field label="Name"><input className="glass-input" value={approvals[label].name} onChange={(e) => setApprovals({ ...approvals, [label]: { ...approvals[label], name: e.target.value } })} /></Field>
              <Field label="Position"><input className="glass-input" value={approvals[label].position} onChange={(e) => setApprovals({ ...approvals, [label]: { ...approvals[label], position: e.target.value } })} /></Field>
              <Field label="Date"><input className="glass-input" type="date" value={approvals[label].date} onChange={(e) => setApprovals({ ...approvals, [label]: { ...approvals[label], date: e.target.value } })} /></Field>
              <div className="text-xs glass-text-muted">Signature</div>
              <SignaturePad role={label} />
              {sig[label] && <img src={sig[label]} alt="sig" className="h-10 border border-white/20 rounded" />}
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
