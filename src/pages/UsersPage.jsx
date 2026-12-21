import { useEffect, useState } from "react";
import { Download, ShieldBan, CheckCircle, LogOut, RotateCcw } from "lucide-react";
import { adminApi } from "../api/adminApi";

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(null);
  const [enrollments, setEnrollments] = useState([]);
  const [activity, setActivity] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setError("");
    try {
      const res = await adminApi.listUsers(q ? { q } : {});
      setUsers(res.data || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function inspectUser(user) {
    setSelected(user);
    setNotice("");
    try {
      const [enRes, actRes] = await Promise.all([
        adminApi.getUserEnrollments(user.id),
        adminApi.getUserActivity(user.id),
      ]);
      setEnrollments(enRes.data || []);
      setActivity(actRes.data || null);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleExport() {
    try {
      const csv = await adminApi.exportUsersCsv();
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "onebillion-users.csv";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Users</h1>
          <p className="page-subtitle">Inspect learner accounts, course progress, and sessions</p>
        </div>
        <button className="btn btn-secondary" onClick={handleExport}>
          <Download size={15} /> Export CSV
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {notice && <div className="success-banner">{notice}</div>}

      <div className="row" style={{ marginBottom: 16 }}>
        <input
          className="input"
          style={{ maxWidth: 340 }}
          placeholder="Search by name or email..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && load()}
        />
        <button className="btn btn-primary" onClick={load}>
          Search
        </button>
      </div>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Status</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ color: "var(--text-secondary)" }}>No users found.</td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 600 }}>{u.displayName}</td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`badge ${u.status === "active" ? "badge-green" : "badge-red"}`}>
                      {u.status}
                    </span>
                  </td>
                  <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div className="row">
                      <button className="btn btn-secondary btn-sm" onClick={() => inspectUser(u)}>
                        Inspect
                      </button>
                      {u.status === "active" ? (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => adminApi.suspendUser(u.id).then(load)}
                        >
                          <ShieldBan size={13} /> Block
                        </button>
                      ) : (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => adminApi.unsuspendUser(u.id).then(load)}
                        >
                          <CheckCircle size={13} /> Unblock
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
              <div>
                <h2>{selected.displayName}</h2>
                <div className="page-subtitle">
                  {selected.email} {activity?.maskedPhone ? `· ${activity.maskedPhone}` : ""}
                </div>
              </div>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  adminApi.revokeUserSessions(selected.id).then(() => setNotice("All sessions revoked."))
                }
              >
                <LogOut size={13} /> Force Logout
              </button>
            </div>

            <h4 style={{ marginBottom: 8 }}>Course Progress</h4>
            {enrollments.length === 0 ? (
              <p className="page-subtitle" style={{ marginBottom: 16 }}>No courses started yet.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 16 }}>
                {enrollments.map((en) => (
                  <div
                    key={en.id}
                    className="row"
                    style={{
                      justifyContent: "space-between",
                      padding: 10,
                      background: "var(--surface-raised)",
                      borderRadius: 8,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{en.title}</div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                        {en.completedLessons}/{en.lessonCount} lessons · {en.progressPercent}% ({en.status})
                      </div>
                    </div>
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() =>
                        adminApi.resetUserProgress(selected.id, en.id).then(() => inspectUser(selected))
                      }
                    >
                      <RotateCcw size={12} /> Reset
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="row" style={{ justifyContent: "flex-end" }}>
              <button className="btn btn-primary" onClick={() => setSelected(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
