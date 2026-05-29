import { useEffect, useMemo, useState } from "react";
import { Menu, Sparkles } from "lucide-react";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";
import { useAuth } from "../hooks/useAuth";
import { buildAppUser } from "../lib/mockAppData";

function getPageMeta(pathname, appUser) {
  const photographer = appUser.isPhotographer;
  const entries = [
    { match: "/app/dashboard", title: photographer ? "Photographer home" : "Home", description: photographer ? "Manage invitations, rooms, and booking requests." : "Create a room and collect event photos in one place." },
    { match: "/app/assistant", title: "Assistant", description: "Ask for help with your PixRoom+ workflows." },
    { match: "/app/create-room", title: "Create your room", description: "Name the event, choose privacy, and start sharing." },
    { match: "/app/rooms/", title: "Room", description: "Invite people, upload photos, and download the gallery." },
    { match: "/app/my-rooms", title: photographer ? "Client rooms" : "My rooms", description: "Open a room to upload, invite guests, or download photos." },
    { match: "/app/client-rooms", title: "Client rooms", description: "Open a room to upload and share event photos." },
    { match: "/app/friends", title: "Friends and invitations", description: "Find people and prepare guest invitations." },
    { match: "/app/photographers", title: "Photographers", description: "Find a photographer for your event." },
    { match: "/app/requests", title: "Requests", description: "Review event booking requests." },
    { match: "/app/settings", title: "Settings", description: "Manage your profile, security, and account type." },
    { match: "/app/support", title: "Support", description: "Contact the PixRoom+ support team and follow ticket status." },
    { match: "/app/account-type", title: "Account Type", description: "Request reviewed access to PixRoom+ experiences." },
  ];
  return entries.find((entry) => pathname.startsWith(entry.match)) || {
    title: "PixRoom+",
    description: "Create a room, invite people, and share memories together.",
  };
}

export function AppLayout() {
  const { logout, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const appUser = buildAppUser(user);
  const pageMeta = useMemo(() => getPageMeta(location.pathname, appUser), [appUser, location.pathname]);

  useEffect(() => {
    if (!isSidebarOpen) {
      return undefined;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isSidebarOpen]);

  function handleLogout() {
    logout();
    navigate("/login");
  }

  return (
    <div className="app-theme-bg min-h-svh overflow-x-hidden text-slate-900">
      <div className="flex min-h-svh w-full">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} onLogout={handleLogout} user={appUser} />
        <div className="flex min-w-0 flex-1 flex-col xl:pl-80">
          <header className="sticky top-0 z-30 border-b border-white/70 bg-white/82 backdrop-blur-xl">
            <div className="flex items-start justify-between gap-3 px-4 py-4 sm:px-6 xl:px-10">
              <div className="flex min-w-0 items-start gap-3">
                <button aria-label="Open navigation" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:border-slate-300 hover:bg-slate-50 xl:hidden" onClick={() => setIsSidebarOpen(true)} type="button">
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <h1 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">{pageMeta.title}</h1>
                  <p className="mt-1 line-clamp-2 max-w-3xl text-[13px] leading-5 text-slate-500 sm:text-sm">{pageMeta.description}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-start gap-2">
                <div className="hidden rounded-[22px] border border-white/80 bg-white/85 px-4 py-2 text-right shadow-sm md:block">
                  <p className="text-sm font-semibold text-slate-950">{appUser.firstName}</p>
                  <p className="text-xs text-slate-500">{appUser.accountType}</p>
                </div>
                {appUser.canUseAssistant ? (
                  <Link className="app-btn-soft min-h-11 rounded-2xl px-3 text-sm sm:px-4" to="/app/assistant">
                    <Sparkles className="h-4 w-4" />
                    <span className="hidden sm:inline">Ask PixRoom+</span>
                  </Link>
                ) : null}
              </div>
            </div>
          </header>
          <main className="flex-1 px-4 pb-8 pt-4 sm:px-6 sm:pb-10 xl:px-10">
            <div className="page-transition mx-auto max-w-7xl" key={location.pathname}>
              <Outlet />
            </div>
          </main>
        </div>
        {isSidebarOpen ? (
          <button aria-label="Close navigation" className="fixed inset-0 z-30 bg-slate-950/25 backdrop-blur-sm xl:hidden" onClick={() => setIsSidebarOpen(false)} type="button" />
        ) : null}
      </div>
    </div>
  );
}
