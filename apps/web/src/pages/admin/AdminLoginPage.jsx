import { useState } from "react";
import { ArrowRight, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { StatusBanner } from "../../components/StatusBanner";
import { useAdminAuth } from "../../hooks/useAdminAuth";

const inputClassName =
  "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3.5 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-emerald-400 focus:ring-4 focus:ring-emerald-400/10";

export function AdminLoginPage() {
  const { login } = useAdminAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [form, setForm] = useState({ email: "", password: "", otpCode: "" });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const redirect = searchParams.get("redirect") || "/admin/dashboard";

  function handleChange(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.email || !form.password) {
      setError("Please enter the admin email and password.");
      return;
    }

    try {
      setIsSubmitting(true);
      const result = await login(form);

      if (result.requiresTwoFactor) {
        setRequiresTwoFactor(true);
        setForm((current) => ({ ...current, otpCode: "" }));
        return;
      }

      navigate(redirect.startsWith("/admin") ? redirect : "/admin/dashboard", { replace: true });
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="min-h-svh bg-slate-950 px-4 py-8 text-white sm:px-6">
      <div className="mx-auto grid min-h-[calc(100svh-4rem)] max-w-6xl items-center gap-10 lg:grid-cols-[1fr_420px]">
        <section>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-4 py-2 text-sm font-semibold text-emerald-200">
            <ShieldCheck className="h-4 w-4" />
            PixRoom+ Back-Office
          </div>
          <h1 className="mt-6 max-w-2xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Platform management for users, rooms, uploads, support, and AI.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-8 text-slate-300">
            This area is separated from the normal event workspace and is reserved for PixRoom administrators only.
          </p>
          <Link className="mt-8 inline-flex text-sm font-semibold text-slate-300 transition hover:text-white" to="/login">
            Go to normal user login
          </Link>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl">
          <h2 className="text-2xl font-semibold tracking-tight">Admin login</h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">Sign in with a platform administrator account.</p>
          <div className="mt-5">
            <StatusBanner type="error">{error}</StatusBanner>
          </div>

          <form className="mt-6 space-y-5" onSubmit={handleSubmit}>
            {!requiresTwoFactor ? (
              <>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-300">Admin email</span>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-500" />
                    <input className={`${inputClassName} pl-11`} name="email" onChange={handleChange} placeholder="admin@pixroom.local" type="email" value={form.email} />
                  </div>
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-300">Password</span>
                  <div className="relative">
                    <LockKeyhole className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-500" />
                    <input className={`${inputClassName} pl-11`} name="password" onChange={handleChange} placeholder="Enter admin password" type="password" value={form.password} />
                  </div>
                </label>
              </>
            ) : (
              <>
                <StatusBanner type="info">
                  Your password was accepted. Enter your authenticator code to complete admin sign-in.
                </StatusBanner>
                <label className="block">
                  <span className="mb-2 block text-sm font-medium text-slate-300">Authenticator code</span>
                  <input autoComplete="one-time-code" autoFocus className={inputClassName} inputMode="numeric" maxLength="6" name="otpCode" onChange={handleChange} placeholder="6-digit code" value={form.otpCode} />
                </label>
                <button
                  className="text-sm font-semibold text-slate-400 transition hover:text-white"
                  onClick={() => {
                    setError("");
                    setRequiresTwoFactor(false);
                    setForm((current) => ({ ...current, password: "", otpCode: "" }));
                  }}
                  type="button"
                >
                  Use a different admin account
                </button>
              </>
            )}
            <button className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-emerald-800 disabled:text-slate-300" disabled={isSubmitting} type="submit">
              {isSubmitting ? "Checking access..." : requiresTwoFactor ? "Verify and open dashboard" : "Open admin dashboard"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
