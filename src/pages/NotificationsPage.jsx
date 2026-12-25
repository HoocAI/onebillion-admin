import { useEffect, useState } from "react";
import { Send, Plus } from "lucide-react";
import { adminApi } from "../api/adminApi";

export default function NotificationsPage() {
  const [campaigns, setCampaigns] = useState([]);
  const [automations, setAutomations] = useState({});
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ title: "", body: "", deeplink: "home" });

  async function load() {
    try {
      const [cRes, aRes] = await Promise.all([
        adminApi.listCampaigns(),
        adminApi.getAutomations(),
      ]);
      setCampaigns(cRes.data || []);
      setAutomations(aRes.data || {});
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handlePreview() {
    try {
      const res = await adminApi.previewAudience({ type: "all" });
      setPreview(res.data);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateAndSend(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      const created = await adminApi.createCampaign({
        title: form.title,
        body: form.body,
        deeplink: form.deeplink,
        audience: { type: "all" },
      });
      const sendRes = await adminApi.sendCampaign(created.data._id);
      const stats = sendRes?.data?.stats || {};
      const fcmOk = sendRes?.data?.fcmConfigured !== false;
      setForm({ title: "", body: "", deeplink: "home" });
      if (!fcmOk) {
        setError("Saved to user inboxes, but FCM is NOT configured on the backend server (missing Firebase service account env vars).");
      } else {
        setNotice(`Campaign sent: ${stats.totalRecipients ?? 0} inbox, ${stats.sentCount ?? 0} push notifications delivered.`);
      }
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function toggleAutomation(key, current) {
    try {
      await adminApi.updateAutomation(key, { enabled: !current.enabled });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Push Notifications</h1>
          <p className="page-subtitle">Send FCM push + in-app campaigns and manage automations</p>
        </div>
        <button className="btn btn-secondary" onClick={handlePreview}>
          Preview Audience
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {notice && <div className="success-banner">{notice}</div>}
      {preview && (
        <div className="success-banner">
          Estimated Audience: {preview.estimatedUsers} active users · {preview.activePushDevices} registered push devices
        </div>
      )}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="card">
          <h3 style={{ marginBottom: 14 }}>Send Push Campaign</h3>
          <form onSubmit={handleCreateAndSend}>
            <div className="form-group">
              <label className="form-label">Title</label>
              <input
                className="input"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="New Course Available!"
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Message</label>
              <textarea
                className="textarea"
                rows={3}
                value={form.body}
                onChange={(e) => setForm({ ...form, body: e.target.value })}
                placeholder="Check out Crypto Security Essentials now."
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Deep Link</label>
              <input
                className="input"
                value={form.deeplink}
                onChange={(e) => setForm({ ...form, deeplink: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              <Send size={14} /> Send to All Users
            </button>
          </form>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 14 }}>Automated Triggers</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {Object.entries(automations).map(([key, val]) => (
              <div
                key={key}
                className="row"
                style={{
                  justifyContent: "space-between",
                  padding: 12,
                  background: "var(--surface-raised)",
                  borderRadius: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 600 }}>{val.title || key}</div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{val.body}</div>
                </div>
                <button
                  className={`btn btn-sm ${val.enabled ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => toggleAutomation(key, val)}
                >
                  {val.enabled ? "Enabled" : "Disabled"}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card table-wrap" style={{ marginTop: 20 }}>
        <h3 style={{ marginBottom: 12 }}>Campaign History</h3>
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Status</th>
              <th>Recipients</th>
              <th>Push Sent</th>
              <th>Date</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ color: "var(--text-secondary)" }}>No campaigns sent yet.</td>
              </tr>
            ) : (
              campaigns.map((c) => (
                <tr key={c._id}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{c.title}</div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{c.body}</div>
                  </td>
                  <td>
                    <span className="badge badge-gold">{c.status}</span>
                  </td>
                  <td>{c.stats?.totalRecipients ?? 0}</td>
                  <td>{c.stats?.sentCount ?? 0}</td>
                  <td>{new Date(c.createdAt).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
