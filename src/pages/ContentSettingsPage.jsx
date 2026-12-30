import { useEffect, useState } from "react";
import { Plus, Trash2, Save, Upload } from "lucide-react";
import { adminApi } from "../api/adminApi";

export default function ContentSettingsPage() {
  const [tab, setTab] = useState("categories");
  const [categories, setCategories] = useState([]);
  const [newCat, setNewCat] = useState({ name: "", slug: "", iconKey: "book" });
  const [popular, setPopular] = useState("");
  const [founder, setFounder] = useState({ title: "", subtitle: "", videoUrl: "", thumbnailUrl: "", durationSec: 90 });
  const [uploadingFounder, setUploadingFounder] = useState(false);
  const [legalType, setLegalType] = useState("terms");
  const [legalDocs, setLegalDocs] = useState({
    terms: { version: "2026.1", sections: [] },
    privacy: { version: "2026.1", sections: [] },
    about: { version: "1.0.0", description: "", vision: "", mission: "", sections: [] },
  });
  const [settings, setSettings] = useState({ supportEmail: "", maintenanceMode: false });
  const [admins, setAdmins] = useState([]);
  const [newAdmin, setNewAdmin] = useState({ adminId: "", name: "", password: "", role: "CONTENT_ADMIN" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setError("");
    try {
      const [catRes, popRes, setRes, admRes, fndRes, termsRes, privRes, aboutRes] = await Promise.all([
        adminApi.listCategories().catch(() => ({ data: [] })),
        adminApi.getPopularSearches().catch(() => ({ data: { queries: [] } })),
        adminApi.getSettings().catch(() => ({ data: {} })),
        adminApi.listAdmins().catch(() => ({ data: [] })),
        adminApi.getFounderIntro().catch(() => ({ data: null })),
        adminApi.getTerms().catch(() => ({ data: null })),
        adminApi.getPrivacy().catch(() => ({ data: null })),
        adminApi.getAbout().catch(() => ({ data: null })),
      ]);
      setCategories(catRes.data || []);
      setPopular((popRes.data?.queries || []).join("\n"));
      setSettings(setRes.data || {});
      setAdmins(admRes.data || []);
      if (fndRes?.data) {
        setFounder({
          title: fndRes.data.title || "",
          subtitle: fndRes.data.subtitle || "",
          videoUrl: fndRes.data.videoUrl || "",
          thumbnailUrl: fndRes.data.thumbnailUrl || "",
          durationSec: fndRes.data.durationSec || 90,
        });
      }
      setLegalDocs({
        terms: {
          version: termsRes?.data?.version || "2026.1",
          sections: termsRes?.data?.sections || [],
        },
        privacy: {
          version: privRes?.data?.version || "2026.1",
          sections: privRes?.data?.sections || [],
        },
        about: {
          version: aboutRes?.data?.version || "1.0.0",
          description: aboutRes?.data?.description || "",
          vision: aboutRes?.data?.vision || "",
          mission: aboutRes?.data?.mission || "",
          sections: aboutRes?.data?.sections || [],
        },
      });
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAddCat(e) {
    e.preventDefault();
    try {
      await adminApi.createCategory(newCat);
      setNewCat({ name: "", slug: "", iconKey: "book" });
      setNotice("Category added.");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSavePopular() {
    try {
      await adminApi.savePopularSearches(
        popular
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean)
      );
      setNotice("Popular searches updated.");
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleFounderVideoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFounder(true);
    setError("");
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
      const { fileUrl, storage } = await adminApi.uploadMediaFile(file, "onboarding");
      setFounder((prev) => ({
        ...prev,
        videoUrl: fileUrl,
        durationSec: detectedDuration > 0 ? detectedDuration : prev.durationSec,
      }));
      setNotice(`Founder video uploaded (${storage}). Click Save Founder Video to publish.`);
    } catch (err) {
      setError(`Upload failed: ${err.message}`);
    } finally {
      setUploadingFounder(false);
    }
  }

  async function handleFounderThumbnailUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    try {
      const { fileUrl } = await adminApi.uploadMediaFile(file, "thumbnails");
      setFounder((prev) => ({ ...prev, thumbnailUrl: fileUrl }));
      setNotice("Founder thumbnail uploaded. Click Save Founder Video to publish.");
    } catch (err) {
      setError(`Thumbnail upload failed: ${err.message}`);
    }
  }

  async function handleSaveFounder(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await adminApi.saveFounderIntro({
        ...founder,
        manifestUrl: String(founder.videoUrl || "").includes(".m3u8") ? founder.videoUrl : null,
      });
      setNotice("Founder intro video updated.");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveLegal(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await adminApi.saveLegal(legalType, legalDocs[legalType]);
      setNotice(`${legalType === "terms" ? "Terms & Conditions" : legalType === "privacy" ? "Privacy Policy" : "About"} saved.`);
    } catch (err) {
      setError(err.message);
    }
  }

  function updateLegalSection(idx, field, val) {
    setLegalDocs((prev) => {
      const nextSections = [...(prev[legalType].sections || [])];
      nextSections[idx] = { ...nextSections[idx], [field]: val };
      return { ...prev, [legalType]: { ...prev[legalType], sections: nextSections } };
    });
  }

  function addLegalSection() {
    setLegalDocs((prev) => ({
      ...prev,
      [legalType]: {
        ...prev[legalType],
        sections: [...(prev[legalType].sections || []), { title: "", body: "" }],
      },
    }));
  }

  function removeLegalSection(idx) {
    setLegalDocs((prev) => ({
      ...prev,
      [legalType]: {
        ...prev[legalType],
        sections: (prev[legalType].sections || []).filter((_, i) => i !== idx),
      },
    }));
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    try {
      await adminApi.saveSettings(settings);
      setNotice("Settings saved.");
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleCreateAdmin(e) {
    e.preventDefault();
    try {
      await adminApi.createAdmin(newAdmin);
      setNewAdmin({ adminId: "", name: "", password: "", role: "CONTENT_ADMIN" });
      setNotice("Admin user created.");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Content & Settings</h1>
          <p className="page-subtitle">Disciplines, popular searches, founder video, app settings, and admin roles</p>
        </div>
      </div>

      <div className="tabs">
        {[
          ["categories", "Disciplines & Search"],
          ["founder", "Founder Video"],
          ["legal", "Legal & About"],
          ["settings", "App Settings"],
          ["admins", "Admin Users"],
        ].map(([k, label]) => (
          <button key={k} className={`tab-btn${tab === k ? " active" : ""}`} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>

      {error && <div className="error-banner">{error}</div>}
      {notice && <div className="success-banner">{notice}</div>}

      {tab === "categories" && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <div className="card">
            <h3 style={{ marginBottom: 14 }}>Explore Disciplines</h3>
            <form onSubmit={handleAddCat} className="row" style={{ marginBottom: 14 }}>
              <input
                className="input"
                style={{ flex: 1 }}
                placeholder="Name (e.g. DeFi)"
                value={newCat.name}
                onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                required
              />
              <input
                className="input"
                style={{ width: 130 }}
                placeholder="slug"
                value={newCat.slug}
                onChange={(e) => setNewCat({ ...newCat, slug: e.target.value })}
                required
              />
              <button type="submit" className="btn btn-primary btn-sm">
                <Plus size={14} /> Add
              </button>
            </form>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="row"
                  style={{
                    justifyContent: "space-between",
                    padding: 10,
                    background: "var(--surface-raised)",
                    borderRadius: 8,
                  }}
                >
                  <div>
                    <span style={{ fontWeight: 600 }}>{c.name}</span>{" "}
                    <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>/{c.slug}</span>
                  </div>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => adminApi.deleteCategory(c.id).then(load)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="card">
            <h3 style={{ marginBottom: 14 }}>Popular Searches (one per line)</h3>
            <textarea
              className="textarea"
              rows={8}
              value={popular}
              onChange={(e) => setPopular(e.target.value)}
            />
            <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={handleSavePopular}>
              <Save size={14} /> Save Popular Searches
            </button>
          </div>
        </div>
      )}

      {tab === "founder" && (
        <div className="card" style={{ maxWidth: 620 }}>
          <h3 style={{ marginBottom: 14 }}>Founder Introduction Video</h3>
          <form onSubmit={handleSaveFounder}>
            <div className="form-group">
              <label className="form-label">Title</label>
              <input
                className="input"
                value={founder.title}
                onChange={(e) => setFounder({ ...founder, title: e.target.value })}
                placeholder="Welcome to ONEBILLION"
              />
            </div>
            <div className="form-group">
              <label className="form-label">Subtitle</label>
              <input
                className="input"
                value={founder.subtitle}
                onChange={(e) => setFounder({ ...founder, subtitle: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Video / HLS URL</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  className="input"
                  value={founder.videoUrl}
                  onChange={(e) => setFounder({ ...founder, videoUrl: e.target.value })}
                />
                <label className="btn btn-secondary" style={{ cursor: "pointer", whiteSpace: "nowrap" }}>
                  <Upload size={14} /> {uploadingFounder ? "Uploading..." : "Upload Video"}
                  <input type="file" accept="video/*" hidden onChange={handleFounderVideoUpload} disabled={uploadingFounder} />
                </label>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Thumbnail URL</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  className="input"
                  value={founder.thumbnailUrl || ""}
                  onChange={(e) => setFounder({ ...founder, thumbnailUrl: e.target.value })}
                  placeholder="https://..."
                />
                <label className="btn btn-secondary" style={{ cursor: "pointer", whiteSpace: "nowrap" }}>
                  <Upload size={14} /> Upload
                  <input type="file" accept="image/*" hidden onChange={handleFounderThumbnailUpload} />
                </label>
              </div>
            </div>
            {founder.videoUrl && (
              <div className="form-group">
                <label className="form-label">Preview</label>
                <video
                  src={founder.videoUrl}
                  poster={founder.thumbnailUrl || undefined}
                  controls
                  style={{ width: "100%", maxHeight: 240, borderRadius: 10, background: "#000" }}
                />
              </div>
            )}
            <div className="form-group">
              <label className="form-label">Duration (seconds)</label>
              <input
                className="input"
                type="number"
                value={founder.durationSec}
                onChange={(e) => setFounder({ ...founder, durationSec: e.target.value })}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              <Save size={14} /> Save Founder Video
            </button>
          </form>
        </div>
      )}

      {tab === "legal" && (
        <div className="card" style={{ maxWidth: 760 }}>
          <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
            {[
              ["terms", "Terms & Conditions"],
              ["privacy", "Privacy Policy"],
              ["about", "About ONEBILLION"],
            ].map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={`btn btn-sm ${legalType === k ? "btn-primary" : "btn-secondary"}`}
                onClick={() => setLegalType(k)}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSaveLegal}>
            <div className="form-group">
              <label className="form-label">Version</label>
              <input
                className="input"
                value={legalDocs[legalType].version || ""}
                onChange={(e) =>
                  setLegalDocs((prev) => ({
                    ...prev,
                    [legalType]: { ...prev[legalType], version: e.target.value },
                  }))
                }
                required
              />
            </div>

            {legalType === "about" && (
              <>
                <div className="form-group">
                  <label className="form-label">Description</label>
                  <textarea
                    className="textarea"
                    rows={3}
                    value={legalDocs.about.description || ""}
                    onChange={(e) =>
                      setLegalDocs((prev) => ({
                        ...prev,
                        about: { ...prev.about, description: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Vision</label>
                  <input
                    className="input"
                    value={legalDocs.about.vision || ""}
                    onChange={(e) =>
                      setLegalDocs((prev) => ({
                        ...prev,
                        about: { ...prev.about, vision: e.target.value },
                      }))
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Mission</label>
                  <input
                    className="input"
                    value={legalDocs.about.mission || ""}
                    onChange={(e) =>
                      setLegalDocs((prev) => ({
                        ...prev,
                        about: { ...prev.about, mission: e.target.value },
                      }))
                    }
                  />
                </div>
              </>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <label className="form-label" style={{ margin: 0 }}>Sections</label>
              <button type="button" className="btn btn-secondary btn-sm" onClick={addLegalSection}>
                <Plus size={13} /> Add Section
              </button>
            </div>

            {(legalDocs[legalType].sections || []).map((sec, idx) => (
              <div
                key={idx}
                style={{
                  border: "1px solid var(--border)",
                  borderRadius: 10,
                  padding: 12,
                  marginBottom: 12,
                }}
              >
                <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                  <input
                    className="input"
                    placeholder="Section Title"
                    value={sec.title || ""}
                    onChange={(e) => updateLegalSection(idx, "title", e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => removeLegalSection(idx)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder="Section Body"
                  value={sec.body || ""}
                  onChange={(e) => updateLegalSection(idx, "body", e.target.value)}
                  required
                />
              </div>
            ))}

            <button type="submit" className="btn btn-primary">
              <Save size={14} /> Save {legalType === "terms" ? "Terms" : legalType === "privacy" ? "Privacy Policy" : "About"}
            </button>
          </form>
        </div>
      )}

      {tab === "settings" && (
        <div className="card" style={{ maxWidth: 620 }}>
          <h3 style={{ marginBottom: 14 }}>App Settings</h3>
          <form onSubmit={handleSaveSettings}>
            <div className="form-group">
              <label className="form-label">Support Email</label>
              <input
                className="input"
                value={settings.supportEmail || ""}
                onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label className="row" style={{ cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={Boolean(settings.maintenanceMode)}
                  onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
                />
                <span>Maintenance Mode</span>
              </label>
            </div>
            <button type="submit" className="btn btn-primary">
              <Save size={14} /> Save Settings
            </button>
          </form>
        </div>
      )}

      {tab === "admins" && (
        <div className="grid-2" style={{ alignItems: "start" }}>
          <div className="card">
            <h3 style={{ marginBottom: 14 }}>Create Admin User</h3>
            <form onSubmit={handleCreateAdmin}>
              <div className="form-group">
                <label className="form-label">Admin ID</label>
                <input
                  className="input"
                  value={newAdmin.adminId}
                  onChange={(e) => setNewAdmin({ ...newAdmin, adminId: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Name</label>
                <input
                  className="input"
                  value={newAdmin.name}
                  onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Password (min 10 chars)</label>
                <input
                  className="input"
                  type="password"
                  value={newAdmin.password}
                  onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label">Role</label>
                <select
                  className="select"
                  value={newAdmin.role}
                  onChange={(e) => setNewAdmin({ ...newAdmin, role: e.target.value })}
                >
                  <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                  <option value="CONTENT_ADMIN">CONTENT_ADMIN</option>
                  <option value="SUPPORT_AGENT">SUPPORT_AGENT</option>
                  <option value="MARKETING">MARKETING</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary">
                Create Admin
              </button>
            </form>
          </div>

          <div className="card table-wrap">
            <h3 style={{ marginBottom: 14 }}>Admin Accounts</h3>
            <table>
              <thead>
                <tr>
                  <th>Admin ID</th>
                  <th>Role</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {admins.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{a.name}</div>
                      <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{a.adminId}</div>
                    </td>
                    <td>
                      <span className="badge badge-gold">{a.role}</span>
                    </td>
                    <td>
                      <button
                        className="btn btn-danger btn-sm"
                        onClick={() => adminApi.deleteAdmin(a.id).then(load)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
