import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  CalendarPlus,
  Camera,
  CheckCircle2,
  CreditCard,
  Image,
  Lock,
  MessageSquare,
  ShieldCheck,
  SlidersHorizontal,
  Ticket,
  Trash2,
  Unlock,
  Users,
  XCircle,
} from "lucide-react";
import { AdminFilters } from "../../../components/admin/AdminFilters";
import { AdminStatCard } from "../../../components/admin/AdminStatCard";
import { AdminTable } from "../../../components/admin/AdminTable";
import { ConfirmDialog } from "../../../components/admin/ConfirmDialog";
import { StatusBadge } from "../../../components/StatusBadge";
import { StatusBanner } from "../../../components/StatusBanner";
import { useAdminAuth } from "../../../hooks/useAdminAuth";
import { api, getAssetUrl } from "../../../lib/api";

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : "Not set";
}

function FieldSelect({ value, onChange, children }) {
  return (
    <select className="app-field min-h-11 min-w-36 py-2 text-sm" onChange={(event) => onChange(event.target.value)} value={value}>
      {children}
    </select>
  );
}

function AdminSection({ title, description, children, actions }) {
  return (
    <section className="rounded-[28px] border border-white/80 bg-white/90 p-5 shadow-[0_22px_55px_rgba(15,23,42,0.06)]">
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">{title}</h2>
          {description ? <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </section>
  );
}

function useAdminResource(loadFn, loadKey = "") {
  const { token } = useAdminAuth();
  const loadRef = useRef(loadFn);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadRef.current = loadFn;
  }, [loadFn]);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setData(await loadRef.current(token));
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    load();
  }, [load, loadKey]);

  return { data, setData, loading, error, setError, reload: load, token };
}

export function AdminOverviewPage() {
  const { data, loading, error } = useAdminResource((token) => api.admin.overview(token));
  const stats = data?.stats || {};
  const recent = data?.recent || {};
  const statCards = [
    ["Total users", stats.totalUsers, Users, "active accounts", "sky"],
    ["Blocked users", stats.blockedUsers, Lock, "restricted from login/API", "rose"],
    ["Photographers", stats.totalPhotographers, Camera, "marketplace accounts", "violet"],
    ["Rooms", stats.totalRooms, Image, `${stats.publicRooms || 0} public / ${stats.privateRooms || 0} private`, "orange"],
    ["Uploaded photos", stats.totalUploadedPhotos, Image, "local protected uploads", "emerald"],
    ["Comments", stats.totalComments, MessageSquare, "room-level comments", "slate"],
    ["Bookings", stats.totalBookingRequests, CreditCard, `${stats.pendingBookingRequests || 0} pending`, "amber"],
    ["Support pending", stats.supportTicketsPending, Ticket, "open or in progress", "rose"],
    ["AI messages", stats.aiUsageMessages, Bot, "tracked assistant calls", "violet"],
    ["Plan requests", stats.subscriptionRequestsPending, ShieldCheck, "pending approval", "amber"],
    ["Premium users", stats.premiumUsers, CheckCircle2, "premium account type", "emerald"],
    ["Photographer plan", stats.photographerPlanUsers, Camera, "photographer account type", "sky"],
  ];

  return (
    <div className="space-y-6">
      <StatusBanner type="error">{error}</StatusBanner>
      {loading ? <div className="page-state">Loading admin overview...</div> : null}
      {!loading ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {statCards.map(([label, value, Icon, helper, tone]) => (
              <AdminStatCard helper={helper} icon={Icon} key={label} label={label} tone={tone} value={value} />
            ))}
          </div>
          <div className="grid gap-6 xl:grid-cols-2">
            <AdminSection title="Latest registered users">
              <AdminTable
                columns={[
                  { key: "name", label: "User", render: (row) => <div><p className="font-semibold text-slate-950">{row.name}</p><p className="break-all text-xs text-slate-500">{row.email}</p></div> },
                  { key: "accountType", label: "Plan", render: (row) => <StatusBadge status={row.accountType} /> },
                  { key: "createdAt", label: "Joined", render: (row) => formatDate(row.createdAt) },
                ]}
                rows={recent.users || []}
              />
            </AdminSection>
            <AdminSection title="Latest rooms">
              <AdminTable
                columns={[
                  { key: "title", label: "Room", render: (row) => <div><p className="font-semibold text-slate-950">{row.title}</p><p className="text-xs text-slate-500">{row.owner?.name || "No owner"}</p></div> },
                  { key: "visibility", label: "Visibility", render: (row) => <StatusBadge status={row.visibility} /> },
                  { key: "uploadsCount", label: "Photos" },
                ]}
                rows={recent.rooms || []}
              />
            </AdminSection>
            <AdminSection title="Support tickets">
              <AdminTable
                columns={[
                  { key: "subject", label: "Ticket", render: (row) => <div><p className="font-semibold text-slate-950">{row.subject}</p><p className="line-clamp-2 text-xs text-slate-500">{row.message}</p></div> },
                  { key: "user", label: "User", render: (row) => row.user?.name || "Unknown" },
                  { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
                  { key: "createdAt", label: "Created", render: (row) => formatDate(row.createdAt) },
                ]}
                rows={recent.supportRequests || []}
              />
            </AdminSection>
            <AdminSection title="Pending subscriptions">
              <AdminTable
                columns={[
                  { key: "user", label: "User", render: (row) => <div><p className="font-semibold text-slate-950">{row.user?.name}</p><p className="break-all text-xs text-slate-500">{row.user?.email}</p></div> },
                  { key: "requestedType", label: "Requested", render: (row) => <StatusBadge status={row.requestedType} /> },
                  { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
                  { key: "createdAt", label: "Created", render: (row) => formatDate(row.createdAt) },
                ]}
                rows={recent.subscriptionRequests || []}
              />
            </AdminSection>
          </div>
        </>
      ) : null}
    </div>
  );
}

export function AdminUsersPage() {
  const [filters, setFilters] = useState({ search: "", role: "", plan: "", status: "active" });
  const [confirm, setConfirm] = useState(null);
  const [message, setMessage] = useState("");
  const usersLoadKey = JSON.stringify(filters);
  const { data, loading, error, setError, reload, token } = useAdminResource((token) => api.admin.listUsers(token, filters), usersLoadKey);
  const users = data?.users || [];

  async function runAction(action, success) {
    setError("");
    setMessage("");
    try {
      await action();
      setMessage(success);
      setConfirm(null);
      await reload();
    } catch (actionError) {
      setError(actionError.message);
    }
  }

  return (
    <div className="space-y-5">
      <AdminFilters search={filters.search} onSearchChange={(search) => setFilters((current) => ({ ...current, search }))}>
        <FieldSelect value={filters.role} onChange={(role) => setFilters((current) => ({ ...current, role }))}>
          <option value="">All roles</option><option value="user">User</option><option value="admin">Admin</option><option value="photographer">Legacy photographer</option>
        </FieldSelect>
        <FieldSelect value={filters.plan} onChange={(plan) => setFilters((current) => ({ ...current, plan }))}>
          <option value="">All plans</option><option value="standard">Standard</option><option value="premium">Premium</option><option value="photographer">Photographer</option>
        </FieldSelect>
        <FieldSelect value={filters.status} onChange={(status) => setFilters((current) => ({ ...current, status }))}>
          <option value="active">Active</option><option value="blocked">Blocked</option><option value="deleted">Deleted</option><option value="">All</option>
        </FieldSelect>
      </AdminFilters>
      <StatusBanner type="success">{message}</StatusBanner><StatusBanner type="error">{error}</StatusBanner>
      <AdminSection title="Users management" description="Search, block, unblock, update access, add trial days, or soft-delete accounts.">
        {loading ? <div className="page-state">Loading users...</div> : (
          <AdminTable
            columns={[
              { key: "user", label: "User", render: (row) => <div><p className="font-semibold text-slate-950">{row.name}</p><p className="break-all text-xs text-slate-500">{row.email}</p></div> },
              { key: "role", label: "Role", render: (row) => <StatusBadge status={row.role} /> },
              { key: "accountType", label: "Plan", render: (row) => <StatusBadge status={row.accountType} /> },
              { key: "status", label: "Status", render: (row) => row.isDeleted ? <StatusBadge status="deleted" /> : row.isBlocked ? <StatusBadge status="rejected" label="Blocked" /> : <StatusBadge status="accepted" label="Active" /> },
              { key: "lastLoginAt", label: "Last login", render: (row) => formatDate(row.lastLoginAt) },
              { key: "actions", label: "Actions", render: (row) => (
                <div className="flex min-w-72 flex-wrap gap-2">
                  <button className="app-btn-secondary h-10 px-3 text-xs" onClick={() => runAction(() => api.admin.updateSubscription(token, row.id, { accountType: row.accountType === "premium" ? "standard" : "premium", subscriptionStatus: "active" }), "Subscription updated.")} type="button">Toggle premium</button>
                  <button className="app-btn-secondary h-10 px-3 text-xs" onClick={() => runAction(() => api.admin.addDays(token, row.id, 30), "30 days added.")} type="button"><CalendarPlus className="h-3.5 w-3.5" /> Add 30d</button>
                  {row.isBlocked ? (
                    <button className="app-btn-soft h-10 px-3 text-xs" onClick={() => runAction(() => api.admin.unblockUser(token, row.id), "User unblocked.")} type="button"><Unlock className="h-3.5 w-3.5" /> Unblock</button>
                  ) : (
                    <button className="app-btn-danger h-10 px-3 text-xs" onClick={() => setConfirm({ title: "Block user", message: `Block ${row.email}?`, confirmLabel: "Block", action: () => api.admin.blockUser(token, row.id, "Blocked from admin dashboard."), success: "User blocked." })} type="button"><Lock className="h-3.5 w-3.5" /> Block</button>
                  )}
                  <button className="app-btn-danger h-10 px-3 text-xs" onClick={() => setConfirm({ title: "Soft-delete user", message: `Soft-delete ${row.email}? This keeps records but prevents login.`, confirmLabel: "Delete", action: () => api.admin.deleteUser(token, row.id), success: "User soft-deleted." })} type="button"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
              ) },
            ]}
            rows={users}
          />
        )}
      </AdminSection>
      <ConfirmDialog open={Boolean(confirm)} title={confirm?.title} message={confirm?.message} confirmLabel={confirm?.confirmLabel} onCancel={() => setConfirm(null)} onConfirm={() => runAction(confirm.action, confirm.success)} />
    </div>
  );
}

export function AdminRoomsPage() {
  const [filters, setFilters] = useState({ search: "", visibility: "" });
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState(null);
  const roomsLoadKey = JSON.stringify(filters);
  const { data, loading, error, setError, reload, token } = useAdminResource((token) => api.admin.listRooms(token, filters), roomsLoadKey);
  const rooms = data?.rooms || [];

  async function deleteRoom(room) {
    try {
      await api.admin.deleteRoom(token, room.id);
      setMessage("Room deleted.");
      setConfirm(null);
      await reload();
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  return (
    <div className="space-y-5">
      <AdminFilters search={filters.search} onSearchChange={(search) => setFilters((current) => ({ ...current, search }))}>
        <FieldSelect value={filters.visibility} onChange={(visibility) => setFilters((current) => ({ ...current, visibility }))}>
          <option value="">All visibility</option><option value="public">Public</option><option value="private">Private</option>
        </FieldSelect>
      </AdminFilters>
      <StatusBanner type="success">{message}</StatusBanner><StatusBanner type="error">{error}</StatusBanner>
      <AdminSection title="Rooms management" description="Moderate rooms, inspect owners, and remove inappropriate event content.">
        {loading ? <div className="page-state">Loading rooms...</div> : (
          <AdminTable columns={[
            { key: "title", label: "Room", render: (row) => <div><p className="font-semibold text-slate-950">{row.title}</p><p className="text-xs text-slate-500">Code {row.code}</p></div> },
            { key: "owner", label: "Owner", render: (row) => row.owner?.name || "Unknown" },
            { key: "visibility", label: "Visibility", render: (row) => <StatusBadge status={row.visibility} /> },
            { key: "uploadsCount", label: "Photos" },
            { key: "commentsCount", label: "Comments" },
            { key: "actions", label: "Actions", render: (row) => <button className="app-btn-danger h-10 px-3 text-xs" onClick={() => setConfirm(row)} type="button"><Trash2 className="h-3.5 w-3.5" /> Delete</button> },
          ]} rows={rooms} />
        )}
      </AdminSection>
      <ConfirmDialog open={Boolean(confirm)} title="Delete room" message={`Delete room "${confirm?.title}" and remove its local uploads where possible?`} confirmLabel="Delete room" onCancel={() => setConfirm(null)} onConfirm={() => deleteRoom(confirm)} />
    </div>
  );
}

export function AdminUploadsPage() {
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState(null);
  const { data, loading, error, setError, reload, token } = useAdminResource((token) => api.admin.listUploads(token, { limit: 50 }));
  const uploads = data?.uploads || [];

  async function deleteUpload(upload) {
    try {
      await api.admin.deleteUpload(token, upload.id);
      setMessage("Photo removed.");
      setConfirm(null);
      await reload();
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  return (
    <div className="space-y-5">
      <StatusBanner type="success">{message}</StatusBanner><StatusBanner type="error">{error}</StatusBanner>
      <AdminSection title="Photos / uploads management" description="Review protected room uploads and remove inappropriate files.">
        {loading ? <div className="page-state">Loading uploads...</div> : (
          <AdminTable columns={[
            { key: "preview", label: "Preview", render: (row) => <img alt="" className="h-16 w-20 rounded-xl object-cover" src={getAssetUrl(row.url)} /> },
            { key: "originalName", label: "File", render: (row) => <div><p className="font-semibold text-slate-950">{row.originalName || row.filename}</p><p className="text-xs text-slate-500">{row.room?.title}</p></div> },
            { key: "uploadedBy", label: "Uploader", render: (row) => row.uploadedBy?.name || "Unknown" },
            { key: "createdAt", label: "Uploaded", render: (row) => formatDate(row.createdAt) },
            { key: "actions", label: "Actions", render: (row) => <button className="app-btn-danger h-10 px-3 text-xs" onClick={() => setConfirm(row)} type="button"><Trash2 className="h-3.5 w-3.5" /> Remove</button> },
          ]} rows={uploads} />
        )}
      </AdminSection>
      <ConfirmDialog open={Boolean(confirm)} title="Remove photo" message={`Remove "${confirm?.originalName || "this photo"}" from the room and local disk if present?`} confirmLabel="Remove photo" onCancel={() => setConfirm(null)} onConfirm={() => deleteUpload(confirm)} />
    </div>
  );
}

export function AdminPhotographersPage() {
  const [filters, setFilters] = useState({ search: "" });
  const photographersLoadKey = JSON.stringify(filters);
  const { data, loading, error } = useAdminResource((token) => api.admin.listPhotographers(token, filters), photographersLoadKey);
  const photographers = data?.users || [];

  return (
    <div className="space-y-5">
      <AdminFilters search={filters.search} onSearchChange={(search) => setFilters({ search })} />
      <StatusBanner type="error">{error}</StatusBanner>
      <AdminSection title="Photographers management" description="Inspect photographer profiles, portfolio links, services, availability, and booking readiness.">
        {loading ? <div className="page-state">Loading photographers...</div> : (
          <AdminTable columns={[
            { key: "name", label: "Photographer", render: (row) => <div><p className="font-semibold text-slate-950">{row.photographerProfile?.displayName || row.name}</p><p className="break-all text-xs text-slate-500">{row.email}</p></div> },
            { key: "city", label: "City", render: (row) => row.photographerProfile?.city || "Not set" },
            { key: "specialties", label: "Specialties", render: (row) => (row.photographerProfile?.specialties || []).join(", ") || "Not set" },
            { key: "available", label: "Availability", render: (row) => row.photographerProfile?.isAvailable ? <StatusBadge status="accepted" label="Available" /> : <StatusBadge status="cancelled" label="Unavailable" /> },
            { key: "services", label: "Services", render: (row) => (row.photographerProfile?.servicePackages || []).length },
          ]} rows={photographers} />
        )}
      </AdminSection>
    </div>
  );
}

export function AdminBookingsPage() {
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const { data, loading, error, setError, reload, token } = useAdminResource((token) => api.admin.listBookingRequests(token, { status }), status);
  const rows = data?.bookingRequests || [];

  async function updateStatus(id, nextStatus) {
    try {
      await api.admin.updateBookingStatus(token, id, nextStatus);
      setMessage("Booking request updated.");
      await reload();
    } catch (updateError) {
      setError(updateError.message);
    }
  }

  return (
    <div className="space-y-5">
      <AdminSection title="Booking requests management" description="Moderate requests between clients and photographers." actions={<FieldSelect value={status} onChange={setStatus}><option value="">All statuses</option><option value="pending">Pending</option><option value="accepted">Accepted</option><option value="rejected">Rejected</option><option value="completed">Completed</option></FieldSelect>}>
        <StatusBanner type="success">{message}</StatusBanner><StatusBanner type="error">{error}</StatusBanner>
        {loading ? <div className="page-state">Loading booking requests...</div> : <AdminTable columns={[
          { key: "eventType", label: "Event" },
          { key: "client", label: "Client", render: (row) => row.client?.name || "Unknown" },
          { key: "photographer", label: "Photographer", render: (row) => row.photographer?.name || "Unknown" },
          { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
          { key: "actions", label: "Set status", render: (row) => <FieldSelect value={row.status} onChange={(next) => updateStatus(row.id, next)}><option value="pending">Pending</option><option value="accepted">Accepted</option><option value="rejected">Rejected</option><option value="completed">Completed</option></FieldSelect> },
        ]} rows={rows} />}
      </AdminSection>
    </div>
  );
}

export function AdminSubscriptionsPage() {
  const [status, setStatus] = useState("pending");
  const [message, setMessage] = useState("");
  const { data, loading, error, setError, reload, token } = useAdminResource((token) => api.admin.listSubscriptionRequests(token, { status }), status);
  const requests = data?.requests || [];

  async function review(id, approved) {
    try {
      const action = approved ? api.admin.approveSubscriptionRequest : api.admin.rejectSubscriptionRequest;
      await action(token, id, "");
      setMessage(approved ? "Request approved." : "Request rejected.");
      await reload();
    } catch (reviewError) {
      setError(reviewError.message);
    }
  }

  return (
    <div className="space-y-5">
      <AdminSection title="Subscription & payment requests" description="Approve or reject manual Premium and Photographer access requests." actions={<FieldSelect value={status} onChange={setStatus}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All</option></FieldSelect>}>
        <StatusBanner type="success">{message}</StatusBanner><StatusBanner type="error">{error}</StatusBanner>
        {loading ? <div className="page-state">Loading requests...</div> : <AdminTable columns={[
          { key: "user", label: "User", render: (row) => <div><p className="font-semibold text-slate-950">{row.user?.name}</p><p className="break-all text-xs text-slate-500">{row.user?.email}</p></div> },
          { key: "requestedType", label: "Requested", render: (row) => <StatusBadge status={row.requestedType} /> },
          { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
          { key: "createdAt", label: "Created", render: (row) => formatDate(row.createdAt) },
          { key: "actions", label: "Actions", render: (row) => row.status === "pending" ? <div className="flex gap-2"><button className="app-btn-soft h-10 px-3 text-xs" onClick={() => review(row.id, true)} type="button"><CheckCircle2 className="h-3.5 w-3.5" /> Approve</button><button className="app-btn-danger h-10 px-3 text-xs" onClick={() => review(row.id, false)} type="button"><XCircle className="h-3.5 w-3.5" /> Reject</button></div> : "Reviewed" },
        ]} rows={requests} />}
      </AdminSection>
    </div>
  );
}

export function AdminSupportPage() {
  const [status, setStatus] = useState("");
  const [message, setMessage] = useState("");
  const { data, loading, error, setError, reload, token } = useAdminResource((token) => api.admin.listSupportRequests(token, { status }), status);
  const requests = data?.requests || [];

  async function updateRequest(id, payload) {
    try {
      await api.admin.updateSupportRequest(token, id, payload);
      setMessage("Support request updated.");
      await reload();
    } catch (updateError) {
      setError(updateError.message);
    }
  }

  return (
    <AdminSection title="Support requests" description="Review user support tickets and mark them resolved." actions={<FieldSelect value={status} onChange={setStatus}><option value="">All statuses</option><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></FieldSelect>}>
      <StatusBanner type="success">{message}</StatusBanner><StatusBanner type="error">{error}</StatusBanner>
      {loading ? <div className="page-state">Loading support requests...</div> : <AdminTable columns={[
        { key: "subject", label: "Ticket", render: (row) => <div><p className="font-semibold text-slate-950">{row.subject}</p><p className="line-clamp-2 text-xs text-slate-500">{row.message}</p></div> },
        { key: "user", label: "User", render: (row) => row.user?.name || "Unknown" },
        { key: "category", label: "Category", render: (row) => <StatusBadge status={row.category} /> },
        { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
        { key: "actions", label: "Update", render: (row) => <FieldSelect value={row.status} onChange={(next) => updateRequest(row.id, { status: next })}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></FieldSelect> },
      ]} rows={requests} />}
    </AdminSection>
  );
}

export function AdminAiPage() {
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState("");
  const { data, loading, error, setError, reload, token } = useAdminResource((token) => api.admin.aiSummary(token));
  const usage = useAdminResource((token) => api.admin.aiUsage(token, { limit: 30 }));

  useEffect(() => {
    if (data && !form) {
      setForm({
        assistantEnabled: data.assistantEnabled,
        assistantMonthlyMessageLimitStandard: data.limits?.standard || 0,
        assistantMonthlyMessageLimitPremium: data.limits?.premium || 300,
        assistantMonthlyMessageLimitPhotographer: data.limits?.photographer || 500,
        assistantMonthlyTokenLimitStandard: data.tokenLimits?.standard || 0,
        assistantMonthlyTokenLimitPremium: data.tokenLimits?.premium || 250000,
        assistantMonthlyTokenLimitPhotographer: data.tokenLimits?.photographer || 250000,
      });
    }
  }, [data, form]);

  async function save() {
    try {
      await api.admin.updateAiSettings(token, form);
      setMessage("AI settings updated.");
      await reload();
    } catch (saveError) {
      setError(saveError.message);
    }
  }

  return (
    <div className="space-y-5">
      <StatusBanner type="success">{message}</StatusBanner><StatusBanner type="error">{error || usage.error}</StatusBanner>
      <div className="grid gap-4 sm:grid-cols-3">
        <AdminStatCard icon={Bot} label="OpenAI key" tone={data?.configured ? "emerald" : "rose"} value={data?.configured ? "Configured" : "Missing"} />
        <AdminStatCard icon={MessageSquare} label="Monthly messages" value={data?.usage?.monthlyMessages || 0} />
        <AdminStatCard icon={SlidersHorizontal} label="Estimated tokens" value={data?.usage?.estimatedTokens || 0} />
      </div>
      <AdminSection title="Assistant settings" description="Settings never expose the OpenAI API key. Only configured/missing is shown.">
        {loading || !form ? <div className="page-state">Loading AI settings...</div> : (
          <div className="grid gap-4 md:grid-cols-2">
            <label className="field"><span>Assistant enabled</span><FieldSelect value={String(form.assistantEnabled)} onChange={(value) => setForm((current) => ({ ...current, assistantEnabled: value === "true" }))}><option value="true">Enabled</option><option value="false">Disabled</option></FieldSelect></label>
            {["Standard", "Premium", "Photographer"].map((plan) => {
              const key = `assistantMonthlyMessageLimit${plan}`;
              return <label className="field" key={key}><span>{plan} monthly messages</span><input className="app-field" min="0" type="number" value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: Number(event.target.value) }))} /></label>;
            })}
            {["Standard", "Premium", "Photographer"].map((plan) => {
              const key = `assistantMonthlyTokenLimit${plan}`;
              return <label className="field" key={key}><span>{plan} monthly tokens</span><input className="app-field" min="0" type="number" value={form[key]} onChange={(event) => setForm((current) => ({ ...current, [key]: Number(event.target.value) }))} /></label>;
            })}
            <button className="app-btn-primary w-fit" onClick={save} type="button">Save AI settings</button>
          </div>
        )}
      </AdminSection>
      <AdminSection title="Recent AI usage">
        <AdminTable columns={[
          { key: "user", label: "User", render: (row) => row.user?.email || "Unknown" },
          { key: "context", label: "Context" },
          { key: "estimatedTokens", label: "Tokens" },
          { key: "createdAt", label: "Date", render: (row) => formatDate(row.createdAt) },
        ]} rows={usage.data?.usage || []} />
      </AdminSection>
    </div>
  );
}

export function AdminSettingsPage() {
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState("");
  const { data, loading, error, setError, token } = useAdminResource((token) => api.admin.getSettings(token));

  useEffect(() => {
    if (data?.settings && !form) setForm(data.settings);
  }, [data, form]);

  async function save() {
    try {
      const response = await api.admin.updateSettings(token, form);
      setForm(response.settings);
      setMessage("Platform settings updated.");
    } catch (saveError) {
      setError(saveError.message);
    }
  }

  return (
    <AdminSection title="Platform settings" description="Change safe platform settings. Secrets are never returned to the browser.">
      <StatusBanner type="success">{message}</StatusBanner><StatusBanner type="error">{error}</StatusBanner>
      {loading || !form ? <div className="page-state">Loading settings...</div> : (
        <div className="grid gap-4 md:grid-cols-2">
          <label className="field"><span>Platform name</span><input className="app-field" value={form.platformName || ""} onChange={(event) => setForm((current) => ({ ...current, platformName: event.target.value }))} /></label>
          <label className="field"><span>Support email</span><input className="app-field" value={form.supportEmail || ""} onChange={(event) => setForm((current) => ({ ...current, supportEmail: event.target.value }))} /></label>
          {["maintenanceMode", "registrationEnabled", "assistantEnabled", "premiumPrivateRoomsEnabled", "photographerMarketplaceEnabled"].map((key) => (
            <label className="field" key={key}><span>{key}</span><FieldSelect value={String(Boolean(form[key]))} onChange={(value) => setForm((current) => ({ ...current, [key]: value === "true" }))}><option value="true">Enabled / true</option><option value="false">Disabled / false</option></FieldSelect></label>
          ))}
          <label className="field"><span>Standard room limit</span><input className="app-field" type="number" min="0" value={form.standardRoomLimit || 0} onChange={(event) => setForm((current) => ({ ...current, standardRoomLimit: Number(event.target.value) }))} /></label>
          <label className="field"><span>Max upload size MB</span><input className="app-field" type="number" min="1" max="100" value={form.maxUploadSizeMb || 10} onChange={(event) => setForm((current) => ({ ...current, maxUploadSizeMb: Number(event.target.value) }))} /></label>
          <label className="field md:col-span-2"><span>Contact text</span><textarea className="app-field" value={form.contactText || ""} onChange={(event) => setForm((current) => ({ ...current, contactText: event.target.value }))} /></label>
          <p className="text-sm text-slate-500">OpenAI key: {data?.secrets?.openAiApiKeyConfigured ? "configured" : "missing"}</p>
          <button className="app-btn-primary w-fit" onClick={save} type="button">Save settings</button>
        </div>
      )}
    </AdminSection>
  );
}

export function AdminAuditLogsPage() {
  const { data, loading, error } = useAdminResource((token) => api.admin.auditLogs(token, { limit: 50 }));
  return (
    <AdminSection title="Audit logs" description="Important administrator actions are recorded here for traceability.">
      <StatusBanner type="error">{error}</StatusBanner>
      {loading ? <div className="page-state">Loading audit logs...</div> : <AdminTable columns={[
        { key: "action", label: "Action" },
        { key: "admin", label: "Admin", render: (row) => row.admin?.email || "Unknown" },
        { key: "target", label: "Target", render: (row) => `${row.targetType}:${row.targetId}` },
        { key: "createdAt", label: "Date", render: (row) => formatDate(row.createdAt) },
      ]} rows={data?.logs || []} />}
    </AdminSection>
  );
}
