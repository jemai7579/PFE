import { ArrowLeft, Camera, CheckCircle2, LockKeyhole, Sparkles, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { PricingCard } from "../../components/PricingCard";
import { planComparison, planValueCards, pricingPlans } from "../../lib/pricing";

const valueIcons = [LockKeyhole, UsersRound, Camera];

export function PricingPage() {
  return (
    <main className="min-h-screen bg-[linear-gradient(180deg,#fffaf5_0%,#ffffff_42%,#f7fbff_100%)] text-slate-950">
      <section className="mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 lg:px-8 lg:pb-12">
        <Link
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 shadow-sm transition hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700"
          to="/"
        >
          <ArrowLeft className="h-4 w-4" />
          Back home
        </Link>

        <div className="mx-auto mt-10 max-w-4xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-orange-700 shadow-sm">
            <Sparkles className="h-4 w-4" />
            PixRoom+ subscriptions
          </span>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl">
            Choose the plan that fits your event experience
          </h1>
          <p className="mx-auto mt-5 max-w-3xl text-base leading-8 text-slate-600 sm:text-lg">
            Create rooms, invite people, share memories, and connect with photographers - all in one simple platform.
          </p>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {planValueCards.map((item, index) => {
            const Icon = valueIcons[index];

            return (
              <article
                className="rounded-[24px] border border-white/80 bg-white/90 p-5 shadow-[0_18px_45px_rgba(15,23,42,0.05)]"
                key={item.title}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-50 text-orange-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-semibold text-slate-950">{item.title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">{item.description}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid gap-5 lg:grid-cols-3 lg:items-stretch">
          {pricingPlans.map((plan) => (
            <PricingCard key={plan.plan} {...plan} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-14 pt-8 sm:px-6 lg:px-8">
        <div className="rounded-[32px] border border-white/80 bg-white/90 p-6 shadow-[0_22px_55px_rgba(15,23,42,0.06)] sm:p-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-orange-700">Quick comparison</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-950">Pick by workflow, not by guesswork</h2>
            </div>
            <Link className="app-btn-primary inline-flex h-11 items-center justify-center px-5 text-sm" to="/register?plan=premium">
              Start with PixRoom+
            </Link>
          </div>

          <div className="mt-6 grid gap-3 md:grid-cols-3">
            {planComparison.map(([label, value]) => (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4" key={label}>
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  {label}
                </div>
                <p className="mt-2 text-sm leading-6 text-slate-500">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
