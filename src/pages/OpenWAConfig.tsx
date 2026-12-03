import { useState } from "react";
import { Card, Field } from "../components/ui";

/** WhatsApp alert integration settings, rendered inside the Settings page. */
export default function OpenWAConfig() {
  const [apiUrl, setApiUrl] = useState(localStorage.getItem("openwa.apiUrl") || "");
  const [token, setToken] = useState(localStorage.getItem("openwa.token") || "");
  const [saved, setSaved] = useState(false);

  const save = () => {
    localStorage.setItem("openwa.apiUrl", apiUrl);
    localStorage.setItem("openwa.token", token);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const test = async () => {
    if (!apiUrl) { alert("Enter API URL first"); return; }
    try {
      const res = await fetch(`${apiUrl}/health`, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
      alert(res.ok ? "Connection OK" : `Failed: ${res.status}`);
    } catch (e) {
      alert("Connection failed: " + (e as Error).message);
    }
  };

  return (
    <Card title="OpenWA (WhatsApp alerts)">
      <div className="space-y-3">
        <Field label="API URL">
          <input className="glass-input" value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} placeholder="http://localhost:3000" />
        </Field>
        <Field label="Token">
          <input className="glass-input" type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="API token" />
        </Field>
        <div className="flex gap-2">
          <button className="glass-btn-primary" onClick={save}>{saved ? "Saved" : "Save"}</button>
          <button className="glass-btn-secondary" onClick={test}>Test Connection</button>
        </div>
      </div>
    </Card>
  );
}
