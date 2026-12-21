import { NavLink, Outlet } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Users,
  Bell,
  LifeBuoy,
  Settings,
  LogOut,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

const NAV_ITEMS = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/courses", label: "Courses", icon: BookOpen },
  { to: "/users", label: "Users", icon: Users },
  { to: "/notifications", label: "Notifications", icon: Bell },
  { to: "/support", label: "Support & FAQs", icon: LifeBuoy },
  { to: "/content", label: "Content & Settings", icon: Settings },
];

export default function Layout() {
  const { admin, logout } = useAuth();

  return (
    <div className="admin-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">1B</div>
          <div>
            <div className="brand-title">ONEBILLION</div>
            <div className="brand-sub">Admin Console</div>
          </div>
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-item${isActive ? " active" : ""}`}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div style={{ padding: "0 6px" }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{admin?.name || admin?.adminId}</div>
            <span className="badge badge-gold" style={{ marginTop: 4 }}>
              {admin?.role || "ADMIN"}
            </span>
          </div>
          <button className="btn btn-secondary" onClick={logout} style={{ width: "100%" }}>
            <LogOut size={15} />
            Sign Out
          </button>
        </div>
      </aside>

      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
