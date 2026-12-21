import { useEffect, useState } from "react";
import { adminApi } from "../api/adminApi";

export default function DashboardPage() {
  const [summary, setSummary] = useState(null);
  const [userStats, setUserStats] = useState(null);
  const [courseStats, setCourseStats] = useState([]);
  const [searchStats, setSearchStats] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      adminApi.getDashboardSummary(),
      adminApi.getUserAnalytics().catch(() => null),
      adminApi.getCourseAnalytics().catch(() => ({ data: [] })),
      adminApi.getSearchAnalytics().catch(() => ({ data: { topSearches: [] } })),
    ])
      .then(([sumRes, uRes, cRes, sRes]) => {
        setSummary(sumRes.data);
        setUserStats(uRes?.data || null);
        setCourseStats(cRes?.data || []);
        setSearchStats(sRes?.data?.topSearches || []);
      })
      .catch((err) => setError(err.message));
  }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Platform overview, course completions, and onboarding funnel</p>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="grid-4" style={{ marginBottom: 24 }}>
        <div className="card">
          <div className="stat-label">Total Users</div>
          <div className="stat-value">{summary?.totalUsers ?? "—"}</div>
          <div className="page-subtitle">+{summary?.newUsersWeek ?? 0} this week</div>
        </div>
        <div className="card">
          <div className="stat-label">Active Courses</div>
          <div className="stat-value">{summary?.totalCourses ?? "—"}</div>
          <div className="page-subtitle">{summary?.totalLessons ?? 0} total lessons</div>
        </div>
        <div className="card">
          <div className="stat-label">Course Enrolments</div>
          <div className="stat-value">{summary?.totalEnrollments ?? "—"}</div>
          <div className="page-subtitle">All learner starts</div>
        </div>
        <div className="card">
          <div className="stat-label">Course Completions</div>
          <div className="stat-value">{summary?.completedCourses ?? "—"}</div>
          <div className="page-subtitle">100% finished</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 style={{ marginBottom: 14 }}>Course Performance</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Enrolled</th>
                  <th>Completed</th>
                  <th>Rate</th>
                </tr>
              </thead>
              <tbody>
                {courseStats.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ color: "var(--text-secondary)" }}>No course data yet.</td>
                  </tr>
                ) : (
                  courseStats.map((c) => (
                    <tr key={c.courseId}>
                      <td>{c.title}</td>
                      <td>{c.enrollments}</td>
                      <td>{c.completed}</td>
                      <td>
                        <span className="badge badge-gold">{c.completionRatePercent}%</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 14 }}>Onboarding Drop-Off & Top Searches</h3>
          {userStats?.onboardingDropoff?.length > 0 && (
            <div style={{ marginBottom: 18 }}>
              <div className="stat-label" style={{ marginBottom: 8 }}>Onboarding Steps</div>
              {userStats.onboardingDropoff.map((s) => (
                <div
                  key={s.step}
                  className="row"
                  style={{ justifyContent: "space-between", padding: "6px 0", borderBottom: "1px solid var(--border-subtle)" }}
                >
                  <span style={{ fontSize: 13 }}>{s.step}</span>
                  <span className="badge badge-gold">{s.count}</span>
                </div>
              ))}
            </div>
          )}

          <div className="stat-label" style={{ marginBottom: 8 }}>Top Searches</div>
          {searchStats.length === 0 ? (
            <p className="page-subtitle">No searches recorded yet.</p>
          ) : (
            <div className="row">
              {searchStats.slice(0, 10).map((s) => (
                <span key={s.term} className="badge badge-muted">
                  {s.term} ({s.count})
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
