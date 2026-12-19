import type { ReactNode } from "react";
import { Link } from "react-router-dom";

export type AdminTab = "overview" | "queue" | "new" | "all" | "users";

const NAV_ITEMS: { key: AdminTab; label: string; to: string }[] = [
  { key: "overview", label: "Overview", to: "/admin" },
  { key: "queue", label: "Ingestion review", to: "/admin/queue" },
  { key: "new", label: "Add question", to: "/admin/questions/new" },
  { key: "all", label: "All questions", to: "/admin/questions/all" },
  { key: "users", label: "Users", to: "/admin/users" },
];

export function AdminHeader({
  active,
  rightSlot,
}: {
  active: AdminTab;
  rightSlot?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-2 bg-admin-ink px-5 py-2.5 text-[#E8EBEF]">
      <Link
        to="/admin"
        className="font-display text-sm font-semibold text-[#E8EBEF] hover:text-white hover:no-underline"
      >
        Questionbank admin
      </Link>
      <nav className="flex flex-wrap gap-4">
        {NAV_ITEMS.map((item) =>
          item.key === active ? (
            <span key={item.key} className="text-[13px] font-semibold text-white">
              {item.label}
            </span>
          ) : (
            <Link
              key={item.key}
              to={item.to}
              className="text-[13px] font-medium text-[#9AA4B0] hover:text-white hover:no-underline"
            >
              {item.label}
            </Link>
          ),
        )}
      </nav>
      <div className="ml-auto flex items-center gap-4">
        {rightSlot}
        <Link
          to="/dashboard"
          className="text-[12px] font-medium text-[#9AA4B0] hover:text-white hover:no-underline"
        >
          ← Student app
        </Link>
      </div>
    </header>
  );
}
