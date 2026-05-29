import {
  Bot,
  Camera,
  ClipboardList,
  CreditCard,
  Images,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  UserRoundPlus,
  Users,
  X,
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { PixroomLogo } from "../PixroomLogo";

const navigation = [
  { label: "Dashboard", to: "/admin/dashboard", icon: LayoutDashboard },
  { label: "Users", to: "/admin/users", icon: Users },
  { label: "Rooms", to: "/admin/rooms", icon: Images },
  { label: "Uploads", to: "/admin/uploads", icon: Camera },
  { label: "Photographers", to: "/admin/photographers", icon: UserRoundPlus },
  { label: "Bookings", to: "/admin/bookings", icon: ClipboardList },
  { label: "Subscriptions", to: "/admin/subscriptions", icon: CreditCard },
  { label: "Support", to: "/admin/support", icon: LifeBuoy },
  { label: "AI Management", to: "/admin/ai-management", icon: Bot },
  { label: "Settings", to: "/admin/settings", icon: SlidersHorizontal },
  { label: "Audit Logs", to: "/admin/audit-logs", icon: ShieldCheck },
];

function isActivePath(pathname, to) {
  return pathname === to || pathname.startsWith(`${to}/`);
}

export function AdminSidebar({ admin, isOpen, onClose, onLogout }) {
  const location = useLocation();

  return (
    <aside
      className={[
        "fixed inset-y-0 left-0 z-40 flex h-svh w-[calc(100vw-1rem)] max-w-80 flex-col overflow-hidden border-r border-slate-800 bg-slate-950 px-4 pb-4 pt-4 text-white shadow-2xl transition-transform duration-300 xl:translate-x-0 xl:px-5",
        isOpen ? "translate-x-0" : "-translate-x-full",
      ].join(" ")}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <PixroomLogo className="max-w-[46px]" imageClassName="max-w-[44px]" subtitle="" to="/admin/dashboard" />
          <div className="min-w-0">
            <p className="truncate text-base font-semibold tracking-tight">PixRoom+</p>
            <p className="truncate text-xs text-slate-400">Admin Back-Office</p>
          </div>
        </div>
        <button
          aria-label="Close admin navigation"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 xl:hidden"
          onClick={onClose}
          type="button"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="mt-6 flex-1 space-y-1 overflow-y-auto pr-1">
        {navigation.map((item) => {
          const Icon = item.icon;
          const active = isActivePath(location.pathname, item.to);

          return (
            <NavLink
              className={[
                "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
                active ? "bg-white text-slate-950" : "text-slate-300 hover:bg-slate-900 hover:text-white",
              ].join(" ")}
              key={item.to}
              onClick={onClose}
              to={item.to}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="mt-4 rounded-2xl border border-slate-800 bg-slate-900 p-4">
        <p className="text-sm font-semibold">{admin?.name || "PixRoom Admin"}</p>
        <p className="mt-1 break-all text-xs text-slate-400">{admin?.email}</p>
        <p className="mt-3 rounded-xl bg-emerald-400/10 px-3 py-2 text-xs font-semibold text-emerald-200">
          Platform owner
        </p>
        <button className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-3 text-sm font-semibold text-white transition hover:bg-rose-600" onClick={onLogout} type="button">
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </aside>
  );
}
