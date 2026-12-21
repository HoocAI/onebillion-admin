import { useEffect, useState } from "react";
import { Plus, Trash2, Save } from "lucide-react";
import { adminApi } from "../api/adminApi";

export default function SupportPage() {
  const [tab, setTab] = useState("issues");
  const [issues, setIssues] = useState([]);
  const [faqs, setFaqs] = useState([]);
  const [replyText, setReplyText] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    setError("");
    try {
      const [issRes, faqRes] = await Promise.all([
        adminApi.listIssues(),
        adminApi.getFaqs(),
      ]);
      setIssues(issRes.data || []);
      setFaqs(faqRes.data?.faqs || []);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleStatus(id, status) {
    try {
      await adminApi.updateIssueStatus(id, status);
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReply(id) {
    const msg = replyText[id];
    if (!msg?.trim()) return;
    try {
      await adminApi.replyIssue(id, msg);
      setReplyText({ ...replyText, [id]: "" });
      setNotice("Reply sent and user notified.");
      load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSaveFaqs() {
    try {
      await adminApi.saveFaqs(faqs);
      setNotice("FAQs saved.");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Support & FAQs</h1>
          <p className="page-subtitle">Triage reported issues and manage Help & Support FAQs</p>
        </div>
      </div>

      <div className="tabs">
        <button className={`tab-btn${tab === "issues" ? " active" : ""}`} onClick={() => setTab("issues")}>
          Reported Issues ({issues.length})
        </button>
        <button className={`tab-btn${tab === "faqs" ? " active" : ""}`} onClick={() => setTab("faqs")}>
          FAQs ({faqs.length})
        </button>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {notice && <div className="success-banner">{notice}</div>}

      {tab === "issues" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {issues.length === 0 ? (
            <div className="card page-subtitle">No issue reports submitted yet.</div>
          ) : (
            issues.map((issue) => (
              <div key={issue.id} className="card">
                <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                  <div className="row">
                    <span className="badge badge-gold">{issue.status}</span>
                    <span className="page-subtitle">
                      {issue.platform} v{issue.appVersion} · {new Date(issue.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <select
                    className="select"
                    style={{ width: 150 }}
                    value={issue.status}
                    onChange={(e) => handleStatus(issue.id, e.target.value)}
                  >
                    <option value="open">Open</option>
                    <option value="in_review">In Review</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
                <p style={{ marginBottom: 12 }}>{issue.description}</p>
                <div className="row">
                  <input
                    className="input"
                    style={{ flex: 1 }}
                    placeholder="Write a reply to notify the user..."
                    value={replyText[issue.id] || ""}
                    onChange={(e) => setReplyText({ ...replyText, [issue.id]: e.target.value })}
                  />
                  <button className="btn btn-primary btn-sm" onClick={() => handleReply(issue.id)}>
                    Send Reply
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === "faqs" && (
        <div className="card">
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 16 }}>
            <h3>Manage FAQs</h3>
            <div className="row">
              <button
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setFaqs([
                    ...faqs,
                    { id: `faq_${Date.now()}`, question: "", answer: "", category: "General" },
                  ])
                }
              >
                <Plus size={14} /> Add FAQ
              </button>
              <button className="btn btn-primary btn-sm" onClick={handleSaveFaqs}>
                <Save size={14} /> Save All
              </button>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {faqs.map((faq, idx) => (
              <div
                key={faq.id || idx}
                style={{ padding: 12, background: "var(--surface-raised)", borderRadius: 10 }}
              >
                <div className="row" style={{ justifyContent: "space-between", marginBottom: 8 }}>
                  <input
                    className="input"
                    style={{ flex: 1 }}
                    placeholder="Question"
                    value={faq.question}
                    onChange={(e) => {
                      const next = [...faqs];
                      next[idx] = { ...faq, question: e.target.value };
                      setFaqs(next);
                    }}
                  />
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => setFaqs(faqs.filter((_, i) => i !== idx))}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
                <textarea
                  className="textarea"
                  rows={2}
                  placeholder="Answer"
                  value={faq.answer}
                  onChange={(e) => {
                    const next = [...faqs];
                    next[idx] = { ...faq, answer: e.target.value };
                    setFaqs(next);
                  }}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
