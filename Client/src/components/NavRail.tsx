import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";

const NAV = [
  { label: "Dashboard", to: "/dashboard", d: "M3 10.5 12 3l9 7.5M5.5 9.5V21h13V9.5" },
  { label: "Practice", to: "/practice", d: "M12 3v18M3 12h18" },
  { label: "Progress", to: "/progress", d: "M4 19V5m0 14h16M8 15l4-6 3 3 4-7" },
  { label: "History", to: "/history", d: "M12 8v5l4 2M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3.5 4v4h4" },
];

export function NavRail() {
  const location = useLocation();
  const { user } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const initials = (user?.email ?? "??").slice(0, 2).toUpperCase();

  return (
    <nav className="sticky top-0 flex h-screen flex-col items-center gap-1 border-r border-line bg-surface py-5 max-[760px]:fixed max-[760px]:inset-x-0 max-[760px]:top-auto max-[760px]:bottom-0 max-[760px]:h-[60px] max-[760px]:flex-row max-[760px]:justify-around max-[760px]:border-r-0 max-[760px]:border-t max-[760px]:px-2">
      <div className="mb-[18px] grid h-[34px] w-[34px] place-items-center rounded-lg bg-ink font-display text-[15px] font-bold text-paper max-[760px]:hidden">
        Q
      </div>
      {NAV.map((n) => {
        const active = location.pathname === n.to;
        return (
          <Link
            key={n.label}
            to={n.to}
            title={n.label}
            className="grid h-[46px] w-[46px] place-items-center rounded-[10px] transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
            style={{
              background: active ? "var(--color-tint)" : "transparent",
              color: active ? "var(--color-cobalt)" : "var(--color-graphite)",
            }}
          >
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
              <path d={n.d} />
            </svg>
          </Link>
        );
      })}
      <div className="flex-1 max-[760px]:hidden" />
      <button
        type="button"
        onClick={toggleTheme}
        title={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
        className="mb-1 grid h-[46px] w-[46px] cursor-pointer place-items-center rounded-[10px] border-none bg-transparent text-graphite transition-colors duration-150 hover:bg-tint hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
      >
        {resolvedTheme === "dark" ? (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
          </svg>
        ) : (
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
          </svg>
        )}
      </button>
      {user?.role === "admin" && (
        <Link
          to="/admin"
          title="Admin panel"
          className="mb-1 grid h-[46px] w-[46px] place-items-center rounded-[10px] transition-colors duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
          style={{
            background: location.pathname.startsWith("/admin") ? "var(--color-tint)" : "transparent",
            color: location.pathname.startsWith("/admin") ? "var(--color-cobalt)" : "var(--color-ember)",
          }}
        >
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3 4 7v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V7l-8-4Z" />
          </svg>
        </Link>
      )}
      <Link
        to="/settings"
        title="Profile and settings"
        className="grid h-[38px] w-[38px] place-items-center rounded-full bg-ink font-display text-sm font-semibold text-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cobalt"
      >
        {initials}
      </Link>
    </nav>
  );
}
