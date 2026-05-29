import { useCallback, useEffect, useState } from "react";
import { LifeBuoy, Send } from "lucide-react";
import { StatusBadge } from "../../components/StatusBadge";
import { StatusBanner } from "../../components/StatusBanner";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../lib/api";

export function SupportPage() {
  const { token } = useAuth();
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState({ category: "technical", subject: "", message: "", pageContext: window.location.pathname });
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.support.mine(token);
      setRequests(data.requests || []);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  async function submit(event) {
    event.preventDefault();
    setWorking(true);
    setMessage("");
    setError("");
    try {
      const data = await api.support.create(token, form);
      setMessage(data.message);
      setForm({ category: "technical", subject: "", message: "", pageContext: window.location.pathname });
      await loadRequests();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="rounded-[30px] border border-white/80 bg-white/90 p-5 shadow-[0_22px_55px_rgba(15,23,42,0.06)] sm:p-8">
        <div className="flex items-center gap-3">
          <LifeBuoy className="h-6 w-6 text-orange-600" />
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-950">Support</h2>
            <p className="mt-1 text-sm text-slate-500">Send a question or report a problem to the PixRoom+ admin team.</p>
          </div>
        </div>
      </section>

      <StatusBanner type="success">{message}</StatusBanner>
      <StatusBanner type="error">{error}</StatusBanner>

      <form className="grid gap-4 rounded-[28px] border border-white/80 bg-white/90 p-5 shadow-sm sm:p-6" onSubmit={submit}>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="field">
            <span>Category</span>
            <select className="app-field" onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} value={form.category}>
              <option value="technical">Technical</option>
              <option value="billing">Billing</option>
              <option value="photographer">Photographer</option>
              <option value="room">Room</option>
              <option value="ai">AI</option>
              <option value="other">Other</option>
            </select>
          </label>
          <label className="field">
            <span>Subject</span>
            <input className="app-field" maxLength={140} onChange={(event) => setForm((current) => ({ ...current, subject: event.target.value }))} placeholder="Short title" value={form.subject} />
          </label>
        </div>
        <label className="field">
          <span>Message</span>
          <textarea className="app-field" maxLength={3000} onChange={(event) => setForm((current) => ({ ...current, message: event.target.value }))} placeholder="Describe what happened or what you need." value={form.message} />
        </label>
        <button className="app-btn-primary w-fit" disabled={working} type="submit">
          <Send className="h-4 w-4" /> {working ? "Sending..." : "Send request"}
        </button>
      </form>

      <section className="rounded-[28px] border border-white/80 bg-white/90 p-5 shadow-sm sm:p-6">
        <h3 className="text-lg font-semibold text-slate-950">My support requests</h3>
        {loading ? <div className="page-state">Loading support requests...</div> : null}
        {!loading && requests.length === 0 ? <p className="mt-4 text-sm text-slate-500">No support requests yet.</p> : null}
        <div className="mt-4 grid gap-3">
          {requests.map((request) => (
            <article className="rounded-2xl border border-slate-200 bg-white p-4" key={request.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-950">{request.subject}</p>
                  <p className="mt-1 text-sm text-slate-500">{request.message}</p>
                </div>
                <StatusBadge status={request.status} />
              </div>
              {request.adminNote ? <p className="mt-3 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Admin note: {request.adminNote}</p> : null}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
