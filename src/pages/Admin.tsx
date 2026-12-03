import { useMemo, useState } from "react";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import { createUserWithEmailAndPassword, getAuth, signOut as firebaseSignOut } from "firebase/auth";
import { Badge, Card, DataTable, Field, type Column } from "../components/ui";
import { dbRemove, dbSet, dbUpdate, useDbList } from "../lib/db";
import { firebaseConfig } from "../lib/firebase";
import { useAuth } from "../lib/auth";
import { ROLES, ROLE_LABEL, type Role, type UserRec } from "../lib/roles";

type Draft = { name: string; email: string; password: string; role: Role };

const emptyDraft = (): Draft => ({ name: "", email: "", password: "", role: "supply" });

function describe(e: unknown): string {
  const code = (e as { code?: string }).code ?? "";
  if (code === "auth/email-already-in-use") {
    return "That email already has a Firebase account. Give it an access profile below or reset its password.";
  }
  if (code === "auth/invalid-email") return "That email address is not valid.";
  if (code === "auth/weak-password") return "Password must be at least 6 characters.";
  if (code === "auth/operation-not-allowed") {
    return "Email/password sign-in is switched off in Firebase (Authentication → Sign-in method).";
  }
  return code ? `${(e as Error).message} (${code})` : (e as Error).message;
}

export default function AdminPage() {
  const { profile } = useAuth();
  const { list, loading, error } = useDbList<UserRec>("users");
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      [...list].sort(
        (a, b) =>
          Number(b.role === "admin") - Number(a.role === "admin") ||
          String(a.email ?? a.name ?? "").localeCompare(String(b.email ?? b.name ?? ""))
      ),
    [list]
  );

  const addUser = async () => {
    const email = draft.email.trim().toLowerCase();
    const password = draft.password;
    setFormError(null);
    setNotice(null);
    if (!email) { setFormError("Email is required."); return; }
    if (password.length < 6) { setFormError("Password must be at least 6 characters."); return; }

    setBusy(true);
    let secondary: FirebaseApp | null = null;
    try {
      // Create the account on a secondary app so this administrator stays signed in.
      secondary = initializeApp(firebaseConfig, `provision-${Date.now()}`);
      const secondaryAuth = getAuth(secondary);
      const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
      const uid = cred.user.uid;
      await firebaseSignOut(secondaryAuth);
      await dbSet(`users/${uid}`, {
        email,
        name: draft.name.trim() || email,
        role: draft.role,
        active: true,
        createdAt: Date.now(),
      });
      setDraft(emptyDraft());
      setNotice(`${email} added as ${ROLE_LABEL[draft.role]}.`);
    } catch (e) {
      setFormError(describe(e));
    } finally {
      if (secondary) await deleteApp(secondary).catch(() => {});
      setBusy(false);
    }
  };

  const setRole = async (u: UserRec, role: Role) => {
    if (u.id === profile?.uid) return;
    await dbUpdate(`users/${u.id}`, { role });
  };

  const toggleActive = async (u: UserRec) => {
    if (u.id === profile?.uid) return;
    await dbUpdate(`users/${u.id}`, { active: u.active === false });
  };

  const revoke = async (u: UserRec) => {
    if (u.id === profile?.uid) return;
    if (
      !window.confirm(
        `Revoke access for ${u.email || u.name || "this user"}? They lose access immediately. The Firebase account itself remains and can be re-added.`
      )
    )
      return;
    await dbRemove(`users/${u.id}`);
  };

  const columns: Column<UserRec>[] = [
    {
      key: "email",
      header: "User",
      render: (u) => (
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="truncate">{u.email || "—"}</span>
            {u.id === profile?.uid && <Badge tone="info">You</Badge>}
          </div>
          {u.name && u.name !== u.email && (
            <div className="text-xs glass-text-muted truncate">{u.name}</div>
          )}
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (u) => (
        <select
          className="glass-input !py-1 !px-2 text-sm"
          value={u.role ?? "supply"}
          disabled={u.id === profile?.uid}
          onChange={(e) => setRole(u, e.target.value as Role)}
        >
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
      ),
    },
    {
      key: "active",
      header: "Status",
      align: "center",
      render: (u) => (
        <button
          className={`text-xs ${u.active === false ? "text-rose-400" : "text-emerald-400"}`}
          disabled={u.id === profile?.uid}
          onClick={() => toggleActive(u)}
          title={u.active === false ? "Enable access" : "Disable access"}
        >
          {u.active === false ? "Disabled" : "Active"}
        </button>
      ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (u) =>
        u.id === profile?.uid ? (
          <span className="text-xs glass-text-muted">—</span>
        ) : (
          <button className="text-xs text-red-400" onClick={() => revoke(u)}>
            Revoke
          </button>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Users &amp; Roles</h1>
        <p className="text-sm glass-text-muted">
          Who can sign in, and which department they can see
        </p>
      </div>

      {error && (
        <div className="text-sm text-rose-400">
          Could not load users: {error}
          {/permission|denied/i.test(error) && " — publish the database rules so only administrators can read the users list."}
        </div>
      )}

      <Card title="Add user">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <Field label="Name">
            <input
              className="glass-input"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Full name"
            />
          </Field>
          <Field label="Email">
            <input
              className="glass-input"
              type="email"
              value={draft.email}
              onChange={(e) => setDraft({ ...draft, email: e.target.value })}
              placeholder="name@pnatech.com.my"
            />
          </Field>
          <Field label="Temporary password">
            <input
              className="glass-input"
              type="text"
              value={draft.password}
              onChange={(e) => setDraft({ ...draft, password: e.target.value })}
              placeholder="At least 6 characters"
            />
          </Field>
          <Field label="Role">
            <select
              className="glass-input"
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value as Role })}
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {formError && <div className="text-sm text-rose-400 pt-3">{formError}</div>}
        {notice && <div className="text-sm text-emerald-400 pt-3">{notice}</div>}

        <div className="flex items-center justify-between gap-3 pt-3">
          <p className="text-xs glass-text-muted">
            The user signs in with this password and can change it with “Forgot password”.
          </p>
          <button className="glass-btn-primary shrink-0" disabled={busy} onClick={addUser}>
            {busy ? "Adding…" : "Add user"}
          </button>
        </div>
      </Card>

      <Card title="Users">
        <DataTable
          columns={columns}
          rows={rows}
          emptyText={loading ? "Loading users…" : "No users yet"}
          pageSize={25}
        />
      </Card>

      <p className="text-xs glass-text-muted">
        Roles decide the pages each person sees: Administrator sees everything, otherwise
        Supply Chain, Maintenance, Production, Accounting or HR shows that department and
        the Master Dashboard.
      </p>
    </div>
  );
}
