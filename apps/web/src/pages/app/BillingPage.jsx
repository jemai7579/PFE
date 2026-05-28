import { useEffect, useState } from "react";
import { BadgeCheck, Clock3, ShieldCheck, Sparkles } from "lucide-react";
import { StatusBanner } from "../../components/StatusBanner";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../lib/api";
import { accountTypes } from "../../lib/pricing";

function labelFor(type) {
  return accountTypes.find((item) => item.accountType === type)?.name || type;
}

export function AccountTypePage() {
  const { token, user, updateUser } = useAuth();
  const [summary, setSummary] = useState(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState("");

  async function loadSummary() {
    const data = await api.accountType.summary(token);
    setSummary(data.account);
    if (data.account.accountType !== user.accountType) {
      updateUser({
        ...user,
        accountType: data.account.accountType,
        subscriptionPlan: data.account.accountType,
        subscriptionStatus: data.account.status,
        features: data.account.features,
      });
    }
  }

  useEffect(() => {
    let ignore = false;
    api.accountType
      .summary(token)
      .then((data) => {
        if (!ignore) {
          setSummary(data.account);
          if (data.account.accountType !== user.accountType) {
            updateUser({
              ...user,
              accountType: data.account.accountType,
              subscriptionPlan: data.account.accountType,
              subscriptionStatus: data.account.status,
              features: data.account.features,
            });
          }
        }
      })
      .catch((loadError) => {
        if (!ignore) setError(loadError.message);
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [token, updateUser, user]);

  async function handleRequest(requestedType) {
    setMessage("");
    setError("");
    setIsSaving(requestedType);
    try {
      const data = await api.accountType.request(token, requestedType, reason);
      setMessage(data.message);
      setReason("");
      await loadSummary();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSaving("");
    }
  }

  if (isLoading) {
    return <div className="page-state">Loading your account type...</div>;
  }

  const pending = summary?.request?.status === "pending";
  const availableRequests = {
    standard: ["premium", "photographer"],
    premium: ["photographer"],
    photographer: [],
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 lg:space-y-8">
      <section className="rounded-[30px] border border-white/80 bg-white/90 p-5 shadow-[0_22px_55px_rgba(15,23,42,0.06)] sm:p-8">
        <span className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-orange-700">
          <Sparkles className="h-3.5 w-3.5" />
          Account Type
        </span>
        <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950">
          {labelFor(summary?.accountType || "standard")}
        </h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-500 sm:text-base">
          Your account type controls PixRoom+ feature access. Premium and Photographer requests are reviewed by an administrator before access changes.
        </p>
        <div className="mt-5 flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-6 text-sky-800">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0" />
          There is no payment checkout. Sending a request never changes your access immediately.
        </div>
      </section>

      <StatusBanner type="success">{message}</StatusBanner>
      <StatusBanner type="error">{error}</StatusBanner>

      {summary?.request ? (
        <section className="rounded-[26px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Clock3 className="h-5 w-5 text-orange-600" />
              <div>
                <p className="font-semibold text-slate-950">
                  {labelFor(summary.request.requestedType)} request: {summary.request.status}
                </p>
                <p className="text-sm text-slate-500">
                  {pending
                    ? "Your request is pending admin approval."
                    : summary.request.status === "approved"
                      ? "Your approved access is now active."
                      : "Your request was not approved. You may submit a new request."}
                </p>
              </div>
            </div>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">
              {summary.request.status}
            </span>
          </div>
          {summary.request.adminNote ? <p className="mt-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">Admin note: {summary.request.adminNote}</p> : null}
        </section>
      ) : null}

      <label className="block rounded-[26px] border border-white/80 bg-white/86 p-5 shadow-sm sm:p-6">
        <span className="block text-sm font-semibold text-slate-900">Message for the administrator (optional)</span>
        <textarea
          className="app-field mt-3 min-h-24 w-full"
          disabled={pending}
          maxLength={500}
          onChange={(event) => setReason(event.target.value)}
          placeholder="Tell the administrator why you need this account type."
          value={reason}
        />
      </label>

      <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {accountTypes.map((type) => {
          const current = summary?.accountType === type.accountType;
          const canRequest = availableRequests[summary?.accountType || "standard"].includes(type.accountType);
          return (
            <article
              className={[
                "flex flex-col rounded-[28px] border bg-white p-5 shadow-[0_18px_45px_rgba(15,23,42,0.05)] sm:p-6",
                current ? "border-orange-300 ring-2 ring-orange-100" : "border-slate-200",
              ].join(" ")}
              key={type.accountType}
            >
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-700">{type.badge}</p>
              <h3 className="mt-3 text-xl font-semibold tracking-tight text-slate-950">{type.name}</h3>
              <p className="mt-3 text-sm leading-6 text-slate-500">{type.description}</p>
              <div className="mt-5 flex-1 space-y-3">
                {type.features.slice(0, 4).map((feature) => (
                  <div className="flex items-start gap-2 text-sm text-slate-600" key={feature}>
                    <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{feature}</span>
                  </div>
                ))}
              </div>
              <button
                className={canRequest && !pending ? "app-btn-primary mt-7 h-11 px-4 text-sm" : "app-btn-secondary mt-7 h-11 px-4 text-sm"}
                disabled={!canRequest || pending || Boolean(isSaving)}
                onClick={() => handleRequest(type.accountType)}
                type="button"
              >
                {current
                  ? "Current account type"
                  : type.accountType === "standard"
                    ? "Basic account"
                    : !canRequest
                      ? "Access not available"
                    : pending
                      ? "Request pending"
                      : isSaving === type.accountType
                        ? "Sending request..."
                        : `Request ${type.name} Access`}
              </button>
            </article>
          );
        })}
      </section>
    </div>
  );
}
