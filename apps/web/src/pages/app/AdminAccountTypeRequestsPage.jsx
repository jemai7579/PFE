import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, ShieldCheck, XCircle } from "lucide-react";
import { StatusBanner } from "../../components/StatusBanner";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../lib/api";

export function AdminAccountTypeRequestsPage() {
  const { token } = useAuth();
  const [requests, setRequests] = useState([]);
  const [notes, setNotes] = useState({});
  const [status, setStatus] = useState("pending");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [workingId, setWorkingId] = useState("");
  const [loading, setLoading] = useState(true);

  const loadRequests = useCallback(async (nextStatus = status) => {
    setLoading(true);
    try {
      const data = await api.admin.listAccountTypeRequests(token, nextStatus);
      setRequests(data.requests || []);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [status, token]);

  useEffect(() => {
    loadRequests(status);
  }, [loadRequests, status]);

  async function review(request, approved) {
    setWorkingId(request.id);
    setMessage("");
    setError("");
    try {
      const action = approved ? api.admin.approveAccountTypeRequest : api.admin.rejectAccountTypeRequest;
      const data = await action(token, request.id, notes[request.id] || "");
      setMessage(data.message);
      await loadRequests();
    } catch (reviewError) {
      setError(reviewError.message);
    } finally {
      setWorkingId("");
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <section className="rounded-[30px] border border-white/80 bg-white/90 p-5 shadow-[0_22px_55px_rgba(15,23,42,0.06)] sm:p-8">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-6 w-6 text-orange-600" />
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Account type requests</h2>
            <p className="mt-1 text-sm text-slate-500">Review Premium and Photographer access requests before features are enabled.</p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          {["pending", "approved", "rejected"].map((value) => (
            <button className={status === value ? "app-btn-primary h-11 px-4 text-sm" : "app-btn-secondary h-11 px-4 text-sm"} key={value} onClick={() => setStatus(value)} type="button">
              {value[0].toUpperCase() + value.slice(1)}
            </button>
          ))}
        </div>
      </section>

      <StatusBanner type="success">{message}</StatusBanner>
      <StatusBanner type="error">{error}</StatusBanner>

      {loading ? <div className="page-state">Loading requests...</div> : null}
      {!loading && requests.length === 0 ? (
        <section className="rounded-[28px] border border-dashed border-slate-300 bg-white/80 px-6 py-12 text-center">
          <p className="text-lg font-semibold text-slate-950">No {status} requests</p>
          <p className="mt-2 text-sm text-slate-500">New account access requests will appear here.</p>
        </section>
      ) : null}
      <section className="space-y-4">
        {requests.map((request) => (
          <article className="rounded-[26px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6" key={request.id}>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
              <div>
                <p className="text-lg font-semibold text-slate-950">{request.user?.name || "User"}</p>
                <p className="break-all text-sm text-slate-500">{request.user?.email}</p>
                <p className="mt-3 text-sm text-slate-700">
                  <span className="font-medium">{request.currentType}</span> to <span className="font-semibold text-orange-700">{request.requestedType}</span>
                  {" "}on {new Date(request.createdAt).toLocaleDateString()}
                </p>
                {request.reason ? <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">{request.reason}</p> : null}
              </div>
              <span className="h-fit rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-center text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">
                {request.status}
              </span>
            </div>
            {request.status === "pending" ? (
              <>
                <textarea
                  className="app-field mt-5 min-h-20 w-full"
                  maxLength={1000}
                  onChange={(event) => setNotes((current) => ({ ...current, [request.id]: event.target.value }))}
                  placeholder="Optional note to the user"
                  value={notes[request.id] || ""}
                />
                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <button className="app-btn-primary h-11 px-5 text-sm" disabled={Boolean(workingId)} onClick={() => review(request, true)} type="button">
                    <BadgeCheck className="h-4 w-4" /> {workingId === request.id ? "Saving..." : "Approve"}
                  </button>
                  <button className="app-btn-danger h-11 px-5 text-sm" disabled={Boolean(workingId)} onClick={() => review(request, false)} type="button">
                    <XCircle className="h-4 w-4" /> Reject
                  </button>
                </div>
              </>
            ) : request.adminNote ? (
              <p className="mt-4 text-sm text-slate-600">Admin note: {request.adminNote}</p>
            ) : null}
          </article>
        ))}
      </section>
    </div>
  );
}
