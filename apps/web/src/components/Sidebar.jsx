import {
  Bot,
  BadgeCheck,
  Camera,
  Home,
  Images,
  Settings,
  UserRoundPlus,
  Users,
  ShieldCheck,
  X,
} from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import { PixroomLogo } from "./PixroomLogo";
import { UserCard } from "./UserCard";

const memberNavigation = [
  { label: "Home", to: "/app/dashboard", icon: Home },
  { label: "Create Room", to: "/app/rooms/new", icon: Camera },
  { label: "My Rooms", to: "/app/rooms", icon: Images },
  { label: "Photographers", to: "/app/photographers", icon: UserRoundPlus },
  { label: "Friends", to: "/app/friends", icon: Users },
  { label: "Invitations", to: "/app/dashboard#invitations", icon: Users },
  { label: "AI Assistant", to: "/app/assistant", icon: Bot, requiresAssistant: true },
  { label: "Account Type", to: "/app/account-type", icon: BadgeCheck },
  { label: "Profile", to: "/app/settings", icon: Settings },
];

const photographerNavigation = [
  { label: "Home", to: "/app/dashboard", icon: Home },
  { label: "Create Room", to: "/app/rooms/new", icon: Camera },
  { label: "Client Rooms", to: "/app/client-rooms", icon: Images },
  { label: "Requests", to: "/app/requests", icon: Users },
  { label: "Portfolio", to: "/app/portfolio", icon: Camera },
  { label: "Availability", to: "/app/availability", icon: Camera },
  { label: "Services", to: "/app/services", icon: Settings },
  { label: "Photographers", to: "/app/photographers", icon: UserRoundPlus },
  { label: "Invitations", to: "/app/dashboard#invitations", icon: Users },
  { label: "AI Assistant", to: "/app/assistant", icon: Bot, requiresAssistant: true },
  { label: "Account Type", to: "/app/account-type", icon: BadgeCheck },
  { label: "Profile", to: "/app/settings", icon: Settings },
];

const adminNavigation = [{ label: "Account Requests", to: "/app/admin/account-requests", icon: ShieldCheck }];

function isActivePath(pathname, to) {
  const targetPath = to.split("#")[0];

  if (targetPath === "/app/dashboard") {
    return pathname === targetPath;
  }

  return pathname === targetPath || pathname.startsWith(`${targetPath}/`);
}

export function Sidebar({ isOpen, onClose, onLogout, user }) {
  const location = useLocation();
  const navigation = [
    ...(user.isPhotographer ? photographerNavigation : memberNavigation),
    ...(user.platformRole === "admin" ? adminNavigation : []),
  ].filter((item) => !item.requiresAssistant || user.canUseAssistant);
  const helperCopy =
    user.isPhotographer
      ? "Accept room invites, upload photos, and keep your work organized."
      : "Create a room, invite guests, and collect event photos in one place.";

  return (
    <aside
      className={[
        "fixed inset-y-0 left-0 z-40 flex h-svh w-[calc(100vw-1rem)] max-w-80 flex-col overflow-hidden border-r border-white/80 bg-[linear-gradient(180deg,rgba(255,252,249,0.98)_0%,rgba(247,250,255,0.96)_100%)] px-4 pb-4 pt-3.5 shadow-[0_24px_70px_rgba(15,23,42,0.10)] backdrop-blur-xl transition-transform duration-300 xl:translate-x-0 xl:px-5 xl:pt-3.5",
        isOpen ? "translate-x-0" : "-translate-x-full",
      ].join(" ")}
    >
      <div className="flex shrink-0 items-center justify-between gap-3 py-1">
        <div className="flex min-w-0 items-center gap-3">
          <PixroomLogo
            className="max-w-[46px]"
            imageClassName="max-w-[44px]"
            onClick={onClose}
            subtitle=""
            to="/app/dashboard"
          />
          <div className="min-w-0">
            <p className="truncate text-base font-semibold tracking-tight text-slate-950">PixRoom+</p>
            <p className="truncate text-xs text-slate-500">
              {user.platformRole === "admin" ? "Administration" : user.isPhotographer ? "Photographer" : "Event rooms"}
            </p>
          </div>
        </div>

        <button
          aria-label="Close navigation"
          className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 xl:hidden"
          onClick={onClose}
          type="button"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-3 flex-1 overflow-y-auto pr-1">
        <div className="rounded-[28px] border border-white/80 bg-white/82 p-3.5 shadow-[0_18px_45px_rgba(15,23,42,0.05)] sm:p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-400">Go to</p>
          <nav className="mt-3 space-y-1.5">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = isActivePath(location.pathname, item.to);

              return (
                <NavLink
                  key={item.to}
                  className={[
                    "flex min-h-12 items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-medium transition",
                    active
                      ? "border border-orange-200 bg-orange-50 text-orange-800 shadow-[0_12px_25px_rgba(249,115,22,0.08)]"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-950",
                  ].join(" ")}
                  onClick={onClose}
                  to={item.to}
                >
                  <span
                    className={[
                      "flex h-10 w-10 items-center justify-center rounded-2xl transition",
                      active
                        ? "bg-white text-orange-700 shadow-sm"
                        : "bg-white/90 text-slate-600 shadow-[0_8px_20px_rgba(15,23,42,0.04)]",
                    ].join(" ")}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="mt-5 rounded-[28px] border border-emerald-100 bg-[linear-gradient(180deg,#f3fbf8_0%,#fffdf9_100%)] p-4.5 shadow-[0_14px_35px_rgba(15,23,42,0.04)]">
          <p className="text-sm font-semibold text-slate-900">Simple flow</p>
          <p className="mt-1.5 text-sm leading-6 text-slate-500">{helperCopy}</p>
        </div>
      </div>

      <div className="shrink-0 pt-4">
        <UserCard onLogout={onLogout} user={user} />
      </div>
    </aside>
  );
}
