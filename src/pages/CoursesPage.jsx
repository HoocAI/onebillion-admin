import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Copy, Trash2, Archive, RotateCcw, Globe, EyeOff } from "lucide-react";
import { adminApi } from "../api/adminApi";

export default function CoursesPage() {
  const [courses, setCourses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    difficulty: "Beginner",
    disciplineId: "",
    whatYoullLearn: "",
    thumbnailUrl: "",
  });

  async function load() {
    setError("");
    try {
      const params = filter === "deleted" ? { includeDeleted: "true" } : filter !== "all" ? { status: filter } : {};
      const [cRes, catRes] = await Promise.all([
        adminApi.listCourses(params),
        adminApi.listCategories().catch(() => ({ data: [] })),
      ]);
      const list = cRes.data || [];
      setCourses(filter === "deleted" ? list.filter((c) => c.deletedAt) : list);
      setCategories(catRes.data || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [filter]);

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    try {
      await adminApi.createCourse({
        title: form.title,
        description: form.description,
        difficulty: form.difficulty,
        disciplineId: form.disciplineId || null,
        thumbnailUrl: form.thumbnailUrl || null,
        whatYoullLearn: form.whatYoullLearn
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setShowCreate(false);
      setForm({ title: "", description: "", difficulty: "Beginner", disciplineId: "", whatYoullLearn: "", thumbnailUrl: "" });
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAction(fn) {
    setError("");
    try {
      await fn();
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Courses</h1>
          <p className="page-subtitle">Create, upload lessons, publish, archive, or delete courses</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreate(true)}>
          <Plus size={16} /> New Course
        </button>
      </div>

      <div className="tabs">
        {["all", "published", "draft", "archived", "deleted"].map((tab) => (
          <button
            key={tab}
            className={`tab-btn${filter === tab ? " active" : ""}`}
            onClick={() => setFilter(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Course</th>
              <th>Level</th>
              <th>Lessons</th>
              <th>Duration</th>
              <th>Enrolled</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {courses.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ color: "var(--text-secondary)" }}>No courses found.</td>
              </tr>
            ) : (
              courses.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link to={`/courses/${c.id}`} style={{ fontWeight: 600, color: "var(--gold-champagne)" }}>
                      {c.title}
                    </Link>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>/{c.slug}</div>
                  </td>
                  <td>{c.difficulty}</td>
                  <td>{c.lessonCount}</td>
                  <td>{Math.round((c.totalDurationSec || 0) / 60)} min</td>
                  <td>{c.enrolledCount ?? 0}</td>
                  <td>
                    {c.deletedAt ? (
                      <span className="badge badge-red">Deleted</span>
                    ) : c.isPublished ? (
                      <span className="badge badge-green">Published</span>
                    ) : (
                      <span className="badge badge-muted">{c.courseStatus || "Draft"}</span>
                    )}
                  </td>
                  <td>
                    <div className="row">
                      <Link to={`/courses/${c.id}`} className="btn btn-secondary btn-sm">
                        Edit & Lessons
                      </Link>
                      {!c.deletedAt && (
                        <>
                          {c.isPublished ? (
                            <button
                              className="btn btn-secondary btn-sm"
                              title="Unpublish"
                              onClick={() => handleAction(() => adminApi.unpublishCourse(c.id))}
                            >
                              <EyeOff size={13} />
                            </button>
                          ) : (
                            <button
                              className="btn btn-primary btn-sm"
                              title="Publish"
                              onClick={() => handleAction(() => adminApi.publishCourse(c.id))}
                            >
                              <Globe size={13} />
                            </button>
                          )}
                          <button
                            className="btn btn-secondary btn-sm"
                            title="Duplicate"
                            onClick={() => handleAction(() => adminApi.duplicateCourse(c.id))}
                          >
                            <Copy size={13} />
                          </button>
                          <button
                            className="btn btn-secondary btn-sm"
                            title="Archive"
                            onClick={() => handleAction(() => adminApi.archiveCourse(c.id))}
                          >
                            <Archive size={13} />
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            title="Soft Delete"
                            onClick={() => {
                              if (confirm(`Soft-delete "${c.title}"?`)) {
                                handleAction(() => adminApi.deleteCourse(c.id));
                              }
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </>
                      )}
                      {c.deletedAt && (
                        <>
                          <button
                            className="btn btn-secondary btn-sm"
                            title="Restore"
                            onClick={() => handleAction(() => adminApi.restoreCourse(c.id))}
                          >
                            <RotateCcw size={13} /> Restore
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => {
                              if (confirm(`Permanently purge "${c.title}"? This cannot be undone.`)) {
                                handleAction(() => adminApi.purgeCourse(c.id));
                              }
                            }}
                          >
                            Purge
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {showCreate && (
        <div className="modal-backdrop" onClick={() => setShowCreate(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2 style={{ marginBottom: 16 }}>Create New Course</h2>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label className="form-label">Course Title</label>
                <input
                  className="input"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Difficulty</label>
                  <select
                    className="select"
                    value={form.difficulty}
                    onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Discipline / Category</label>
                  <select
                    className="select"
                    value={form.disciplineId}
                    onChange={(e) => setForm({ ...form, disciplineId: e.target.value })}
                  >
                    <option value="">None</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="form-group">
                <label className="form-label">Thumbnail URL (optional)</label>
                <input
                  className="input"
                  value={form.thumbnailUrl}
                  onChange={(e) => setForm({ ...form, thumbnailUrl: e.target.value })}
                  placeholder="https://..."
                />
              </div>
              <div className="form-group">
                <label className="form-label">What You'll Learn (one bullet per line)</label>
                <textarea
                  className="textarea"
                  rows={3}
                  value={form.whatYoullLearn}
                  onChange={(e) => setForm({ ...form, whatYoullLearn: e.target.value })}
                />
              </div>
              <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreate(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Create Draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
