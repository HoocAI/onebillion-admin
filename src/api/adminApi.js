const API_BASE = import.meta.env.VITE_API_BASE || "https://onebillion.hoocaitechnologies.com";

const TOKEN_KEY = "ob_admin_access_token";
const REFRESH_KEY = "ob_admin_refresh_token";

export function getAdminTokens() {
  return {
    accessToken: localStorage.getItem(TOKEN_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
  };
}

export function setAdminTokens(accessToken, refreshToken) {
  if (accessToken) localStorage.setItem(TOKEN_KEY, accessToken);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearAdminTokens() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

export async function adminRequest(path, options = {}) {
  const url = path.startsWith("http") ? path : `${API_BASE}${path}`;
  const { accessToken } = getAdminTokens();

  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...options.headers,
  };

  const res = await fetch(url, {
    ...options,
    headers,
    body:
      options.body && typeof options.body === "object" && !(options.body instanceof FormData)
        ? JSON.stringify(options.body)
        : options.body,
  });

  if (res.headers.get("content-type")?.includes("text/csv")) {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  }

  const json = await res.json().catch(() => null);

  if (!res.ok) {
    if (res.status === 401 && getAdminTokens().refreshToken && !options._retried) {
      const refreshed = await tryRefreshToken();
      if (refreshed) {
        return adminRequest(path, { ...options, _retried: true });
      }
      clearAdminTokens();
    }
    const err = new Error(json?.error?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = json?.error?.code;
    throw err;
  }

  return json;
}

async function tryRefreshToken() {
  const { refreshToken } = getAdminTokens();
  if (!refreshToken) return false;
  try {
    const res = await fetch(`${API_BASE}/api/v1/admin/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    const json = await res.json();
    if (res.ok && json?.data?.accessToken) {
      setAdminTokens(json.data.accessToken, json.data.refreshToken);
      return true;
    }
  } catch (_) {}
  return false;
}

export const adminApi = {
  // Auth
  login: (adminId, password) =>
    adminRequest("/api/v1/admin/auth/login", { method: "POST", body: { adminId, password } }),
  logout: () => adminRequest("/api/v1/admin/auth/logout", { method: "POST" }),
  getMe: () => adminRequest("/api/v1/admin/me"),
  changePassword: (currentPassword, newPassword) =>
    adminRequest("/api/v1/admin/auth/change-password", {
      method: "POST",
      body: { currentPassword, newPassword },
    }),

  // Admin Users (SUPER_ADMIN)
  listAdmins: () => adminRequest("/api/v1/admin/admins"),
  createAdmin: (body) => adminRequest("/api/v1/admin/admins", { method: "POST", body }),
  updateAdmin: (id, body) => adminRequest(`/api/v1/admin/admins/${id}`, { method: "PATCH", body }),
  deleteAdmin: (id) => adminRequest(`/api/v1/admin/admins/${id}`, { method: "DELETE" }),

  // Dashboard & Analytics
  getDashboardSummary: () => adminRequest("/api/v1/admin/dashboard/summary"),
  getUserAnalytics: () => adminRequest("/api/v1/admin/analytics/users"),
  getCourseAnalytics: () => adminRequest("/api/v1/admin/analytics/courses"),
  getSearchAnalytics: () => adminRequest("/api/v1/admin/analytics/search"),
  getAuditLogs: () => adminRequest("/api/v1/admin/audit-logs"),

  // Courses & Lessons
  listCourses: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return adminRequest(`/api/v1/admin/courses${q ? `?${q}` : ""}`);
  },
  getCourse: (id) => adminRequest(`/api/v1/admin/courses/${id}`),
  createCourse: (body) => adminRequest("/api/v1/admin/courses", { method: "POST", body }),
  updateCourse: (id, body) => adminRequest(`/api/v1/admin/courses/${id}`, { method: "PATCH", body }),
  publishCourse: (id) => adminRequest(`/api/v1/admin/courses/${id}/publish`, { method: "POST" }),
  unpublishCourse: (id) => adminRequest(`/api/v1/admin/courses/${id}/unpublish`, { method: "POST" }),
  archiveCourse: (id) => adminRequest(`/api/v1/admin/courses/${id}/archive`, { method: "POST" }),
  restoreCourse: (id) => adminRequest(`/api/v1/admin/courses/${id}/restore`, { method: "POST" }),
  duplicateCourse: (id) => adminRequest(`/api/v1/admin/courses/${id}/duplicate`, { method: "POST" }),
  deleteCourse: (id) => adminRequest(`/api/v1/admin/courses/${id}`, { method: "DELETE" }),
  purgeCourse: (id) => adminRequest(`/api/v1/admin/courses/${id}/purge`, { method: "DELETE" }),
  reorderCourses: (courseIds) =>
    adminRequest("/api/v1/admin/courses/order", { method: "PUT", body: { courseIds } }),

  createLesson: (courseId, body) =>
    adminRequest(`/api/v1/admin/courses/${courseId}/lessons`, { method: "POST", body }),
  updateLesson: (courseId, lessonId, body) =>
    adminRequest(`/api/v1/admin/courses/${courseId}/lessons/${lessonId}`, { method: "PATCH", body }),
  deleteLesson: (courseId, lessonId) =>
    adminRequest(`/api/v1/admin/courses/${courseId}/lessons/${lessonId}`, { method: "DELETE" }),
  reorderLessons: (courseId, lessonIds) =>
    adminRequest(`/api/v1/admin/courses/${courseId}/lessons/order`, {
      method: "PUT",
      body: { lessonIds },
    }),

  getUploadUrl: (fileName, fileType, folder = "lessons") =>
    adminRequest("/api/v1/admin/uploads", {
      method: "POST",
      body: { fileName, fileType, folder },
    }),
  uploadDirect: async (file, folder = "lessons") => {
    const CHUNK_SIZE = 512 * 1024;
    if (file.size <= 700 * 1024) {
      const fd = new FormData();
      fd.append("file", file);
      return adminRequest(`/api/v1/admin/uploads/direct?folder=${encodeURIComponent(folder)}`, {
        method: "POST",
        body: fd,
      });
    }
    const initRes = await adminRequest("/api/v1/admin/uploads/direct/init", {
      method: "POST",
      body: { fileName: file.name, folder },
    });
    const { uploadId, folder: safeFolder } = initRes.data;
    for (let offset = 0; offset < file.size; offset += CHUNK_SIZE) {
      const slice = file.slice(offset, offset + CHUNK_SIZE);
      const fd = new FormData();
      fd.append("chunk", slice, file.name);
      await adminRequest(
        `/api/v1/admin/uploads/direct/chunk?uploadId=${encodeURIComponent(uploadId)}&folder=${encodeURIComponent(safeFolder)}`,
        { method: "POST", body: fd }
      );
    }
    return adminRequest("/api/v1/admin/uploads/direct/complete", {
      method: "POST",
      body: { uploadId, folder: safeFolder },
    });
  },
  uploadMediaFile: async (file, folder = "lessons") => {
    try {
      const res = await adminApi.getUploadUrl(file.name, file.type || "application/octet-stream", folder);
      const { isS3, uploadUrl, fileUrl } = res.data || {};
      if (isS3 && uploadUrl) {
        const putRes = await fetch(uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": file.type || "application/octet-stream" },
          body: file,
        });
        if (putRes.ok) {
          return { fileUrl, storage: "s3" };
        }
      }
    } catch (_) {}
    const directRes = await adminApi.uploadDirect(file, folder);
    return { fileUrl: directRes.data.fileUrl, storage: "server" };
  },

  // Users
  listUsers: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return adminRequest(`/api/v1/admin/users${q ? `?${q}` : ""}`);
  },
  getUserEnrollments: (id) => adminRequest(`/api/v1/admin/users/${id}/enrollments`),
  getUserActivity: (id) => adminRequest(`/api/v1/admin/users/${id}/activity`),
  suspendUser: (id, reasonCode = "admin_action") =>
    adminRequest(`/api/v1/admin/users/${id}/block`, { method: "POST", body: { reason: reasonCode } }),
  unsuspendUser: (id) =>
    adminRequest(`/api/v1/admin/users/${id}/unblock`, { method: "POST" }),
  updateUser: (id, body) =>
    adminRequest(`/api/v1/admin/users/${id}`, { method: "PATCH", body }),
  deleteUser: (id, hard = false) =>
    adminRequest(`/api/v1/admin/users/${id}${hard ? "?hard=true" : ""}`, { method: "DELETE" }),
  notifySingleUser: (id, title, body) =>
    adminRequest(`/api/v1/admin/users/${id}/notify`, { method: "POST", body: { title, body } }),
  revokeUserSessions: (id) =>
    adminRequest(`/api/v1/admin/users/${id}/revoke-sessions`, { method: "POST" }),
  resetUserProgress: (id, courseId) =>
    adminRequest(`/api/v1/admin/users/${id}/reset-progress`, { method: "POST", body: { courseId } }),
  exportUsersCsv: () => adminRequest("/api/v1/admin/users/export"),

  // Notifications & Campaigns
  listCampaigns: () => adminRequest("/api/v1/admin/notifications"),
  createCampaign: (body) => adminRequest("/api/v1/admin/notifications", { method: "POST", body }),
  sendCampaign: (id) => adminRequest(`/api/v1/admin/notifications/${id}/send`, { method: "POST" }),
  cancelCampaign: (id) => adminRequest(`/api/v1/admin/notifications/${id}/cancel`, { method: "POST" }),
  previewAudience: (audience) =>
    adminRequest("/api/v1/admin/notifications/audience/preview", { method: "POST", body: { audience } }),
  broadcastNotification: (title, body) =>
    adminRequest("/api/v1/admin/notifications/broadcast", { method: "POST", body: { title, body } }),
  getAutomations: () => adminRequest("/api/v1/admin/notification-automations"),
  updateAutomation: (key, body) =>
    adminRequest(`/api/v1/admin/notification-automations/${key}`, { method: "PATCH", body }),

  // Support & Issues
  listIssues: (status = "") =>
    adminRequest(`/api/v1/admin/support/issues${status ? `?status=${status}` : ""}`),
  updateIssueStatus: (id, status) =>
    adminRequest(`/api/v1/admin/support/issues/${id}`, { method: "PATCH", body: { status } }),
  replyIssue: (id, message) =>
    adminRequest(`/api/v1/admin/support/issues/${id}/reply`, { method: "POST", body: { message } }),
  getFaqs: () => adminRequest("/api/v1/support/faqs"),
  saveFaqs: (faqs) => adminRequest("/api/v1/admin/support/faqs", { method: "PUT", body: { faqs } }),

  // Categories, Popular Searches, Legal, Founder Intro & Settings
  listCategories: () => adminRequest("/api/v1/admin/categories"),
  createCategory: (body) => adminRequest("/api/v1/admin/categories", { method: "POST", body }),
  deleteCategory: (id) => adminRequest(`/api/v1/admin/categories/${id}`, { method: "DELETE" }),
  getPopularSearches: () => adminRequest("/api/v1/admin/popular-searches"),
  savePopularSearches: (queries) =>
    adminRequest("/api/v1/admin/popular-searches", { method: "PUT", body: { queries } }),
  getAbout: () => adminRequest("/api/v1/app/about"),
  getTerms: () => adminRequest("/api/v1/legal/terms"),
  getPrivacy: () => adminRequest("/api/v1/legal/privacy"),
  saveLegal: (type, body) =>
    adminRequest(`/api/v1/admin/legal/${type}`, {
      method: "PUT",
      body: typeof body === "object" && body.version !== undefined ? body : { version: body, sections: arguments[2] },
    }),
  getSettings: () => adminRequest("/api/v1/admin/settings"),
  saveSettings: (body) => adminRequest("/api/v1/admin/settings", { method: "PUT", body }),
  getFounderIntro: () => adminRequest("/api/v1/admin/onboarding/founder-intro"),
  saveFounderIntro: (body) =>
    adminRequest("/api/v1/admin/onboarding/founder-intro", { method: "PUT", body }),
};
