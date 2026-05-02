import { Check, Sparkles, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";

export function PricingCard({
  badge,
  ctaLabel,
  description,
  featured,
  features,
  limitations = [],
  name,
  period,
  plan,
  price,
}) {
  const { isAuthenticated } = useAuth();
  const target = isAuthenticated ? `/app/billing?plan=${plan}` : `/register?plan=${plan}`;

  return (
    <article
      className={[
        "flex h-full flex-col rounded-[28px] border bg-white p-6 shadow-[0_22px_55px_rgba(15,23,42,0.06)] transition",
        featured
          ? "relative scale-[1.02] border-orange-200 bg-[linear-gradient(180deg,#fff7ed_0%,#ffffff_45%,#f8fbff_100%)] shadow-[0_30px_80px_rgba(249,115,22,0.14)]"
          : "border-slate-200/80 hover:-translate-y-1 hover:border-orange-100",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-3">
        <span
          className={[
            "inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold",
            featured ? "bg-orange-500 text-white" : "bg-orange-50 text-orange-700",
          ].join(" ")}
        >
          {featured ? <Sparkles className="h-3.5 w-3.5" /> : null}
          {badge}
        </span>
      </div>

      <div className="mt-5">
        <h3 className="text-2xl font-semibold tracking-tight text-slate-950">{name}</h3>
        <p className="mt-3 min-h-[72px] text-sm leading-6 text-slate-500">{description}</p>
      </div>

      <div className="mt-6 flex items-end gap-2">
        <strong className="text-4xl font-semibold tracking-tight text-slate-950">{price}</strong>
        <span className="pb-1 text-sm font-medium text-slate-500">{period}</span>
      </div>

      <ul className="mt-6 space-y-3">
        {features.map((feature) => (
          <li className="flex gap-3 text-sm leading-6 text-slate-700" key={feature}>
            <Check className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      {limitations.length ? (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Limitations</p>
          <ul className="mt-3 space-y-2">
            {limitations.map((limitation) => (
              <li className="flex gap-2 text-sm leading-5 text-slate-500" key={limitation}>
                <X className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                <span>{limitation}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <Link
        className={[
          "mt-7 inline-flex h-12 w-full items-center justify-center rounded-2xl px-5 text-sm font-semibold transition",
          featured
            ? "bg-orange-500 text-white shadow-[0_18px_40px_rgba(249,115,22,0.22)] hover:bg-orange-600"
            : "border border-slate-200 bg-white text-slate-800 hover:border-orange-200 hover:bg-orange-50 hover:text-orange-700",
        ].join(" ")}
        to={target}
      >
        {ctaLabel}
      </Link>
    </article>
  );
}
