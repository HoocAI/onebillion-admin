import { useEffect, useState } from "react";
import { Download, ShieldBan, CheckCircle, LogOut, RotateCcw, Pencil, Trash2 } from "lucide-react";
import { adminApi } from "../api/adminApi";

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState(null);
  const [editing, setEditing] = useState(null);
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

  async function runAction(fn, msg) {
    setError("");
    setNotice("");
    try {
      await fn();
      if (msg) setNotice(msg);
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function inspectUser(user) {
    setSelected(user);
    setNotice("");
    setError("");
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

  async function handleSaveEdit(e) {
    e.preventDefault();
    await runAction(
      () =>
        adminApi.updateUser(editing.id, {
          displayName: editing.displayName,
          email: editing.email,
          phone: editing.phone || null,
          status: editing.status,
        }),
      "User updated."
    );
    setEditing(null);
  }

  async function handleDeleteUser(user) {
    const hard = window.confirm(
      `Permanently delete "${user.displayName}" and all their data?\n\nOK = Permanent Delete\nCancel = Abort`
    );
    if (!hard) return;
    await runAction(() => adminApi.deleteUser(user.id, true), `Deleted ${user.displayName}.`);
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
          <p className="page-subtitle">Inspect, edit, block, or delete learner accounts</p>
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
              <th>Phone</th>
              <th>Status</th>
              <th>Joined</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ color: "var(--text-secondary)" }}>No users found.</td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id}>
                  <td style={{ fontWeight: 600 }}>{u.displayName}</td>
                  <td>{u.email}</td>
                  <td>{u.phone || "—"}</td>
                  <td>
                    <span className={`badge ${u.status === "active" ? "badge-green" : "badge-red"}`}>
                      {u.status}
                    </span>
                  </td>
                  <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => inspectUser(u)}>
                        Inspect
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          setEditing({
                            id: u.id,
                            displayName: u.displayName || "",
                            email: u.email || "",
                            phone: u.phone || "",
                            status: u.status || "active",
                          })
                        }
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      {u.status === "active" ? (
                        <button
                          className="btn btn-danger btn-sm"
                          onClick={() => runAction(() => adminApi.suspendUser(u.id), "User blocked.")}
                        >
                          <ShieldBan size={13} /> Block
                        </button>
                      ) : (
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => runAction(() => adminApi.unsuspendUser(u.id), "User unblocked.")}
                        >
                          <CheckCircle size={13} /> Unblock
                        </button>
                      )}
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteUser(u)}
                        title="Delete user"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <h2 style={{ marginBottom: 14 }}>Edit User</h2>
            <form onSubmit={handleSaveEdit}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  className="input"
                  value={editing.displayName}
                  onChange={(e) => setEditing({ ...editing, displayName: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input
                  className="input"
                  type="email"
                  value={editing.email}
                  onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Phone</label>
                <input
                  className="input"
                  value={editing.phone}
                  onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                  placeholder="+919876543210"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select
                  className="select"
                  value={editing.status}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                >
                  <option value="active">active</option>
                  <option value="suspended">suspended</option>
                  <option value="deletion_pending">deletion_pending</option>
                </select>
              </div>
              <div className="row" style={{ justifyContent: "flex-end", gap: 8 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
                  runAction(() => adminApi.revokeUserSessions(selected.id), "All sessions revoked.")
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
                        runAction(
                          () => adminApi.resetUserProgress(selected.id, en.id),
                          "Progress reset."
                        ).then(() => inspectUser(selected))
                      }
                    >
                      <RotateCcw size={12} /> Reset
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div style={{ display: "flex", justifyContent: "flex-end" }}>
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
