import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Plus, Trash2, Upload, Save } from "lucide-react";
import { adminApi } from "../api/adminApi";

export default function CourseDetailPage() {
  const { id } = useParams();
  const [course, setCourse] = useState(null);
  const [categories, setCategories] = useState([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [editingLesson, setEditingLesson] = useState(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [modalError, setModalError] = useState("");
  const [modalNotice, setModalNotice] = useState("");

  const [courseForm, setCourseForm] = useState({
    title: "",
    description: "",
    difficulty: "Beginner",
    disciplineId: "",
    thumbnailUrl: "",
    whatYoullLearn: "",
  });

  async function load() {
    setError("");
    try {
      const [cRes, catRes] = await Promise.all([
        adminApi.getCourse(id),
        adminApi.listCategories().catch(() => ({ data: [] })),
      ]);
      const data = cRes.data;
      setCourse(data);
      setCategories(catRes.data || []);
      setCourseForm({
        title: data.title || "",
        description: data.description || "",
        difficulty: data.difficulty || "Beginner",
        disciplineId: data.disciplineId || "",
        thumbnailUrl: data.thumbnailUrl || "",
        whatYoullLearn: (data.whatYoullLearn || []).join("\n"),
      });
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, [id]);

  async function handleSaveCourse(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await adminApi.updateCourse(id, {
        ...courseForm,
        disciplineId: courseForm.disciplineId || null,
        thumbnailUrl: courseForm.thumbnailUrl || null,
        whatYoullLearn: courseForm.whatYoullLearn
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setNotice("Course saved.");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  function openNewLesson() {
    setModalError("");
    setModalNotice("");
    setEditingLesson({
      id: null,
      title: "",
      overview: "",
      videoUrl: "",
      durationSec: 0,
      keyTakeawaysText: "",
      chaptersText: "0:00 Introduction",
      transcriptText: "0:00 Welcome to this lesson.",
    });
  }

  function openEditLesson(lesson) {
    setModalError("");
    setModalNotice("");
    const fmt = (sec) => {
      const m = Math.floor(sec / 60);
      const s = String(sec % 60).padStart(2, "0");
      return `${m}:${s}`;
    };
    setEditingLesson({
      id: lesson.id,
      title: lesson.title || "",
      overview: lesson.overview || "",
      videoUrl: lesson.videoUrl || lesson.manifestUrl || "",
      durationSec: lesson.durationSec || 0,
      keyTakeawaysText: (lesson.keyTakeaways || []).join("\n"),
      chaptersText: (lesson.chapters || []).map((c) => `${fmt(c.startSec)} ${c.title}`).join("\n"),
      transcriptText: (lesson.transcript || []).map((t) => `${fmt(t.timestampSec)} ${t.text}`).join("\n"),
    });
  }

  function parseTimedLines(text, fieldName) {
    return text
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const match = /^(\d+):(\d{1,2})\s+(.+)$/.exec(line);
        if (!match) return { [fieldName === "title" ? "startSec" : "timestampSec"]: 0, [fieldName]: line };
        const sec = parseInt(match[1], 10) * 60 + parseInt(match[2], 10);
        return { [fieldName === "title" ? "startSec" : "timestampSec"]: sec, [fieldName]: match[3] };
      });
  }

  async function handleVideoFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file || !editingLesson) return;
    setUploadingVideo(true);
    setModalError("");
    setModalNotice("");
    try {
      const detectedDuration = await new Promise((resolve) => {
        const v = document.createElement("video");
        v.preload = "metadata";
        v.onloadedmetadata = () => {
          URL.revokeObjectURL(v.src);
          resolve(Math.round(v.duration || 0));
        };
        v.onerror = () => resolve(0);
        v.src = URL.createObjectURL(file);
      });
      const { fileUrl, storage } = await adminApi.uploadMediaFile(file, "lessons");
      setEditingLesson((prev) => ({
        ...prev,
        videoUrl: fileUrl,
        durationSec: detectedDuration > 0 ? detectedDuration : prev.durationSec,
      }));
      setModalNotice(`Video uploaded (${storage.toUpperCase()}). Click "Save Lesson" below to save.`);
    } catch (err) {
      setModalError(`Upload failed: ${err.message}`);
    } finally {
      setUploadingVideo(false);
    }
  }

  async function handleThumbnailUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const { fileUrl } = await adminApi.uploadMediaFile(file, "thumbnails");
      setCourseForm((prev) => ({ ...prev, thumbnailUrl: fileUrl }));
      setNotice("Thumbnail uploaded.");
    } catch (err) {
      setError(`Thumbnail upload failed: ${err.message}`);
    }
  }

  async function handleSaveLesson(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    const payload = {
      title: editingLesson.title,
      overview: editingLesson.overview,
      videoUrl: editingLesson.videoUrl || null,
      durationSec: Number(editingLesson.durationSec) || 0,
      keyTakeaways: editingLesson.keyTakeawaysText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      chapters: parseTimedLines(editingLesson.chaptersText, "title"),
      transcript: parseTimedLines(editingLesson.transcriptText, "text"),
    };

    try {
      if (editingLesson.id) {
        await adminApi.updateLesson(id, editingLesson.id, payload);
        setNotice("Lesson updated.");
      } else {
        await adminApi.createLesson(id, payload);
        setNotice("Lesson added.");
      }
      setEditingLesson(null);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDeleteLesson(lessonId) {
    if (!confirm("Delete this lesson?")) return;
    try {
      await adminApi.deleteLesson(id, lessonId);
      setNotice("Lesson deleted.");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!course && !error) return <div className="page-subtitle">Loading course...</div>;

  return (
    <div>
      <div className="page-header">
        <div className="row">
          <Link to="/courses" className="btn btn-secondary btn-sm">
            <ArrowLeft size={14} /> Back
          </Link>
          <div>
            <h1 className="page-title">{course?.title || "Course Editor"}</h1>
            <p className="page-subtitle">
              {course?.lessonCount ?? 0} lessons · {Math.round((course?.totalDurationSec || 0) / 60)} min ·{" "}
              {course?.isPublished ? "Published" : "Draft"}
            </p>
          </div>
        </div>
        {course && (
          <div className="row">
            {course.isPublished ? (
              <button className="btn btn-secondary" onClick={() => adminApi.unpublishCourse(id).then(load)}>
                Unpublish
              </button>
            ) : (
              <button
                className="btn btn-primary"
                onClick={() => adminApi.publishCourse(id).then(load).catch((e) => setError(e.message))}
              >
                Publish Course
              </button>
            )}
          </div>
        )}
      </div>

      {error && <div className="error-banner">{error}</div>}
      {notice && <div className="success-banner">{notice}</div>}

      <div className="grid-2" style={{ alignItems: "start" }}>
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>Course Details</h3>
          <form onSubmit={handleSaveCourse}>
            <div className="form-group">
              <label className="form-label">Title</label>
              <input
                className="input"
                value={courseForm.title}
                onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })}
                required
              />
            </div>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Difficulty</label>
                <select
                  className="select"
                  value={courseForm.difficulty}
                  onChange={(e) => setCourseForm({ ...courseForm, difficulty: e.target.value })}
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Discipline</label>
                <select
                  className="select"
                  value={courseForm.disciplineId}
                  onChange={(e) => setCourseForm({ ...courseForm, disciplineId: e.target.value })}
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
                value={courseForm.description}
                onChange={(e) => setCourseForm({ ...courseForm, description: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Thumbnail URL</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  className="input"
                  value={courseForm.thumbnailUrl}
                  onChange={(e) => setCourseForm({ ...courseForm, thumbnailUrl: e.target.value })}
                />
                <label className="btn btn-secondary" style={{ cursor: "pointer", whiteSpace: "nowrap" }}>
                  <Upload size={14} /> Upload
                  <input type="file" accept="image/*" hidden onChange={handleThumbnailUpload} />
                </label>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">What You'll Learn (one per line)</label>
              <textarea
                className="textarea"
                rows={4}
                value={courseForm.whatYoullLearn}
                onChange={(e) => setCourseForm({ ...courseForm, whatYoullLearn: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              <Save size={15} /> Save Course
            </button>
          </form>
        </div>

        <div className="card">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 16 }}>
            <h3>Curriculum Lessons</h3>
            <button className="btn btn-primary btn-sm" onClick={openNewLesson}>
              <Plus size={14} /> Add Lesson
            </button>
          </div>

          {(course?.lessons || []).length === 0 ? (
            <p className="page-subtitle">No lessons yet. Add your first lesson to publish this course.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {course.lessons.map((l) => (
                <div
                  key={l.id}
                  style={{
                    background: "var(--surface-raised)",
                    border: "1px solid var(--border-subtle)",
                    borderRadius: 10,
                    padding: 12,
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
                        <span>
                          {l.order}. {l.title}
                        </span>
                        <span
                          className={`badge ${l.videoStatus === "ready" && (l.videoUrl || l.manifestUrl) ? "badge-green" : "badge-amber"}`}
                          style={{ fontSize: 11 }}
                        >
                          {l.videoStatus === "ready" && (l.videoUrl || l.manifestUrl) ? "Video Ready" : "No Video"}
                        </span>
                      </div>
                        <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                          {Math.round((l.durationSec || 0) / 60)} min · {l.chapters?.length || 0} chapters ·{" "}
                          {l.keyTakeaways?.length || 0} takeaways
                        </div>
                      </div>
                      <div className="row">
                        <button className="btn btn-secondary btn-sm" onClick={() => openEditLesson(l)}>
                          Edit
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteLesson(l.id)}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
              ))}
                  </div>
          )}
                </div>
      </div>

      {editingLesson && (
            <div className="modal-backdrop" onClick={() => setEditingLesson(null)}>
              <div className="modal" onClick={(e) => e.stopPropagation()}>
                <h2 style={{ marginBottom: 16 }}>{editingLesson.id ? "Edit Lesson" : "Add Lesson"}</h2>
                {modalError && <div className="error-banner">{modalError}</div>}
                {modalNotice && <div className="success-banner">{modalNotice}</div>}
                <form onSubmit={handleSaveLesson}>
                  <div className="form-group">
                    <label className="form-label">Lesson Title</label>
                    <input
                      className="input"
                      value={editingLesson.title}
                      onChange={(e) => setEditingLesson({ ...editingLesson, title: e.target.value })}
                      required
                    />
                  </div>
                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label">Video URL (or upload below)</label>
                      <input
                        className="input"
                        value={editingLesson.videoUrl}
                        onChange={(e) => setEditingLesson({ ...editingLesson, videoUrl: e.target.value })}
                        placeholder="https://..."
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label">Duration (seconds)</label>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        value={editingLesson.durationSec}
                        onChange={(e) => setEditingLesson({ ...editingLesson, durationSec: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                      <label className="btn btn-secondary btn-sm" style={{ width: "fit-content", cursor: "pointer" }}>
                        <Upload size={14} /> {uploadingVideo ? "Uploading video..." : "Upload Video File to S3"}
                        <input type="file" accept="video/*" hidden onChange={handleVideoFileUpload} disabled={uploadingVideo} />
                      </label>
                  </div>
                  {editingLesson.videoUrl && (
                    <div className="form-group">
                      <video
                        src={editingLesson.videoUrl}
                        controls
                        style={{ width: "100%", maxHeight: 180, borderRadius: 8, background: "#000" }}
                      />
                    </div>
                  )}
                  <div className="form-group">
                    <label className="form-label">Overview</label>
                    <textarea
                      className="textarea"
                      rows={2}
                      value={editingLesson.overview}
                      onChange={(e) => setEditingLesson({ ...editingLesson, overview: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Key Takeaways (one per line)</label>
                    <textarea
                      className="textarea"
                      rows={2}
                      value={editingLesson.keyTakeawaysText}
                      onChange={(e) => setEditingLesson({ ...editingLesson, keyTakeawaysText: e.target.value })}
                    />
                  </div>
                  <details style={{ marginBottom: 14 }}>
                    <summary style={{ cursor: "pointer", fontSize: 13, color: "var(--text-secondary)", fontWeight: 500 }}>
                      Optional: Chapters &amp; Transcript
                    </summary>
                    <div style={{ marginTop: 10 }}>
                      <div className="form-group">
                        <label className="form-label">Chapters (format: MM:SS Chapter Title)</label>
                        <textarea
                          className="textarea"
                          rows={3}
                          value={editingLesson.chaptersText}
                          onChange={(e) => setEditingLesson({ ...editingLesson, chaptersText: e.target.value })}
                        />
                      </div>
                      <div className="form-group">
                        <label className="form-label">Transcript (format: MM:SS Spoken text)</label>
                        <textarea
                          className="textarea"
                          rows={3}
                          value={editingLesson.transcriptText}
                          onChange={(e) => setEditingLesson({ ...editingLesson, transcriptText: e.target.value })}
                        />
                      </div>
                    </div>
                  </details>
                  <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
                    <button type="button" className="btn btn-secondary" onClick={() => setEditingLesson(null)}>
                      Cancel
                    </button>
                      <button type="submit" className="btn btn-primary" disabled={uploadingVideo}>
                        {uploadingVideo ? "Uploading..." : "Save Lesson"}
                      </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
        );
}
