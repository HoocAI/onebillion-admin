import { createContext, useContext, useEffect, useState } from "react";
import { adminApi, clearAdminTokens, getAdminTokens, setAdminTokens } from "../api/adminApi";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { accessToken } = getAdminTokens();
    if (!accessToken) {
      setLoading(false);
      return;
    }
    adminApi
      .getMe()
      .then((res) => setAdmin(res.data?.admin || null))
      .catch(() => {
        clearAdminTokens();
        setAdmin(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(adminId, password) {
    const res = await adminApi.login(adminId, password);
    const { accessToken, refreshToken, admin: adminData } = res.data;
    setAdminTokens(accessToken, refreshToken);
    setAdmin(adminData);
    return adminData;
  }

  async function logout() {
    try {
      await adminApi.logout();
    } catch (_) {}
    clearAdminTokens();
    setAdmin(null);
  }

  return (
    <AuthContext.Provider value={{ admin, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
