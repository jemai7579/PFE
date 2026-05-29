import { useEffect, useMemo, useState } from "react";
import { Menu, ShieldCheck } from "lucide-react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { AdminSidebar } from "../components/admin/AdminSidebar";
import { useAdminAuth } from "../hooks/useAdminAuth";

const pageMeta = [
  { match: "/admin/dashboard", title: "Admin Dashboard", description: "Platform health, activity, and moderation queues." },
  { match: "/admin/users", title: "Users", description: "Manage access, blocking, plans, and user records." },
  { match: "/admin/rooms", title: "Rooms", description: "Moderate event rooms and remove unsafe content." },
  { match: "/admin/uploads", title: "Uploads", description: "Review and remove protected photo uploads." },
  { match: "/admin/photographers", title: "Photographers", description: "Manage marketplace profiles and photographer accounts." },
  { match: "/admin/bookings", title: "Bookings", description: "Monitor client and photographer booking requests." },
  { match: "/admin/subscriptions", title: "Subscriptions", description: "Approve Premium and Photographer access requests." },
  { match: "/admin/support", title: "Support", description: "Review user support tickets and follow-up status." },
  { match: "/admin/ai-management", title: "AI Management", description: "Control assistant settings and inspect usage logs." },
  { match: "/admin/settings", title: "Platform Settings", description: "Adjust safe platform-level configuration." },
  { match: "/admin/audit-logs", title: "Audit Logs", description: "Trace important administrator actions." },
];

export function AdminLayout() {
  const { admin, logout } = useAdminAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const meta = useMemo(
    () => pageMeta.find((entry) => location.pathname.startsWith(entry.match)) || pageMeta[0],
    [location.pathname],
  );

  useEffect(() => {
    if (!isSidebarOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isSidebarOpen]);

  function handleLogout() {
    logout();
    navigate("/admin/login");
  }

  return (
    <div className="min-h-svh bg-slate-100 text-slate-950">
      <div className="flex min-h-svh w-full">
        <AdminSidebar admin={admin} isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} onLogout={handleLogout} />
        <div className="flex min-w-0 flex-1 flex-col xl:pl-80">
          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-xl">
            <div className="flex items-start justify-between gap-3 px-4 py-4 sm:px-6 xl:px-10">
              <div className="flex min-w-0 items-start gap-3">
                <button aria-label="Open admin navigation" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-sm xl:hidden" onClick={() => setIsSidebarOpen(true)} type="button">
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{meta.title}</h1>
                  <p className="mt-1 line-clamp-2 max-w-3xl text-sm leading-5 text-slate-500">{meta.description}</p>
                </div>
              </div>
              <div className="hidden shrink-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-2 text-right shadow-sm md:flex">
                <div>
                  <p className="text-sm font-semibold">{admin?.name || "PixRoom Admin"}</p>
                  <p className="text-xs text-slate-500">Platform owner</p>
                </div>
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              </div>
            </div>
          </header>
          <main className="flex-1 px-4 pb-8 pt-4 sm:px-6 sm:pb-10 xl:px-10">
            <div className="mx-auto max-w-7xl" key={location.pathname}>
              <Outlet />
            </div>
          </main>
        </div>
        {isSidebarOpen ? <button aria-label="Close admin navigation" className="fixed inset-0 z-30 bg-slate-950/40 xl:hidden" onClick={() => setIsSidebarOpen(false)} type="button" /> : null}
      </div>
    </div>
  );
}
