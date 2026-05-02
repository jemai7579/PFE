import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { PricingCard } from "../../components/PricingCard";
import { StatusBanner } from "../../components/StatusBanner";
import { useAuth } from "../../hooks/useAuth";
import { api } from "../../lib/api";
import { pricingPlans } from "../../lib/pricing";

export function BillingPage() {
  const { token, user, updateUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [summary, setSummary] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const requestedPlan = searchParams.get("plan");

  useEffect(() => {
    let ignore = false;

    async function loadSummary() {
      try {
        const data = await api.billing.summary(token);
        if (!ignore) {
          setSummary(data.subscription);
        }
      } catch (loadError) {
        if (!ignore) {
          setError(loadError.message);
        }
      } finally {
        if (!ignore) {
          setIsLoading(false);
        }
      }
    }

    loadSummary();

    return () => {
      ignore = true;
    };
  }, [token]);

  useEffect(() => {
    if (!requestedPlan || !summary) {
      return;
    }

    if (requestedPlan === summary.plan) {
      setMessage(`You are already on the ${requestedPlan} plan.`);
      setSearchParams({});
    }
  }, [requestedPlan, setSearchParams, summary]);

  async function handleSelectPlan(plan) {
    setMessage("");
    setError("");

    try {
      const data = await api.billing.selectPlan(token, plan);
      setSummary(data.subscription);
      updateUser({
        ...user,
        subscriptionPlan: data.subscription.plan,
        subscriptionStatus: data.subscription.status,
        trialEndsAt: data.subscription.trialEndsAt,
        features: data.subscription.features,
        role: plan === "photographer" ? "photographer" : "user",
      });
      setMessage(`Your workspace is now on the ${plan} plan.`);
    } catch (selectError) {
      setError(selectError.message);
    }
  }

  if (isLoading) {
    return <div className="page-state">Loading your subscription...</div>;
  }

  return (
    <div className="space-y-6 lg:space-y-8">
      <section className="rounded-[32px] border border-white/80 bg-white/90 p-6 shadow-[0_22px_55px_rgba(15,23,42,0.06)] sm:p-8">
        <span className="inline-flex rounded-full border border-orange-200 bg-orange-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-orange-700">
          Subscription
        </span>
        <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950">{summary?.plan} plan access</h2>
        <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-500">
          Status: {summary?.status}. Choose the plan that matches your rooms, AI, privacy, and photographer workflow.
        </p>
      </section>

      <StatusBanner type="success">{message}</StatusBanner>
      <StatusBanner type="error">{error}</StatusBanner>

      <div className="grid gap-5 lg:grid-cols-3">
        {pricingPlans.map((plan) => (
          <div key={plan.plan} className="flex flex-col gap-3">
            <PricingCard {...plan} />
            <button
              className="app-btn-secondary h-11 px-4 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              disabled={summary?.plan === plan.plan}
              onClick={() => handleSelectPlan(plan.plan)}
              type="button"
            >
              {summary?.plan === plan.plan ? "Current plan" : `Choose ${plan.name}`}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
