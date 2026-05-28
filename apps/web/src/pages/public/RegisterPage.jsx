import { useState } from "react";
import { ArrowLeft, ArrowRight, BadgeCheck, Camera, LockKeyhole, Mail, UserRound } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { AuthExperienceShell } from "../../components/AuthExperienceShell";
import { StatusBanner } from "../../components/StatusBanner";
import { useAuth } from "../../hooks/useAuth";
import { getPostAuthRoute } from "../../lib/auth";
import { accountTypes } from "../../lib/pricing";

const inputClassName =
  "w-full rounded-[20px] border border-slate-200 bg-slate-50/80 px-4 py-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-300 focus:bg-white focus:ring-4 focus:ring-emerald-100";

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialType = searchParams.get("type") || searchParams.get("plan") || "standard";
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    accountType: ["standard", "premium", "photographer"].includes(initialType) ? initialType : "standard",
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    city: "",
    specialty: "",
    bio: "",
    phone: "",
    servicePackages: "",
  });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  function updateField(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  }

  function continueDetails() {
    setError("");
    if (!form.name.trim() || !form.email.trim() || !form.password) {
      setError("Please fill in your name, email, and password.");
      return;
    }
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,128}$/.test(form.password)) {
      setError("Password must be at least 8 characters and include a letter and a number.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setStep(form.accountType === "photographer" ? 3 : 2);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    if (!form.name.trim() || !form.email.trim() || !form.password) {
      setError("Please fill in your name, email, and password.");
      return;
    }
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,128}$/.test(form.password)) {
      setError("Password must be at least 8 characters and include a letter and a number.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    try {
      setIsSubmitting(true);
      const user = await register(form);
      navigate(getPostAuthRoute(user), { replace: true });
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthExperienceShell
      badge="Create Account"
      cta="Choose the account type that matches your event-sharing workflow. No payment is collected."
      description="A clear workspace for rooms, shared galleries, invitations, and photographer collaboration."
      footer={<p>Already have an account? <Link className="font-semibold text-emerald-700" to="/login">Log in</Link></p>}
      highlights={[
        "Standard User for public event sharing and marketplace discovery.",
        "Premium User for private rooms and PixRoom+ Assistant access.",
        "Photographer for a professional profile and booking requests.",
      ]}
      title="Set up your PixRoom+ workspace."
    >
      <div className="mb-6 flex gap-2">
        {["Account type", "Personal details", "Professional profile"].map((label, index) => {
          const number = index + 1;
          const hidden = number === 3 && form.accountType !== "photographer";
          return hidden ? null : (
            <div className={step >= number ? "h-2 flex-1 rounded-full bg-orange-500" : "h-2 flex-1 rounded-full bg-slate-200"} key={label} />
          );
        })}
      </div>
      <StatusBanner type="error">{error}</StatusBanner>

      {step === 1 ? (
        <div className="mt-5">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Choose your account type</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">Standard access starts immediately. Premium and Photographer access are activated only after administrator approval.</p>
          <div className="mt-6 grid gap-3">
            {accountTypes.map((type) => (
              <button
                className={[
                  "rounded-[22px] border p-4 text-left transition",
                  form.accountType === type.accountType
                    ? "border-orange-300 bg-orange-50 ring-2 ring-orange-100"
                    : "border-slate-200 bg-white hover:border-orange-200",
                ].join(" ")}
                key={type.accountType}
                onClick={() => setForm((current) => ({ ...current, accountType: type.accountType }))}
                type="button"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="font-semibold text-slate-950">{type.name}</p>
                  {form.accountType === type.accountType ? <BadgeCheck className="h-5 w-5 text-orange-600" /> : null}
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-500">{type.description}</p>
              </button>
            ))}
          </div>
          <button className="app-btn-primary mt-6 inline-flex h-12 w-full items-center justify-center gap-2 px-5 text-sm" onClick={() => setStep(2)} type="button">
            Continue <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <form className="mt-5 space-y-5" onSubmit={handleSubmit}>
          <button className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 transition hover:text-slate-900" onClick={() => setStep(step - 1)} type="button">
            <ArrowLeft className="h-4 w-4" /> Back
          </button>
          {step === 2 ? (
            <>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Personal information</h2>
              <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">Full name</span><div className="relative"><UserRound className="absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" /><input className={`${inputClassName} pl-11`} name="name" onChange={updateField} value={form.name} /></div></label>
              <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">Email</span><div className="relative"><Mail className="absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" /><input className={`${inputClassName} pl-11`} name="email" onChange={updateField} type="email" value={form.email} /></div></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label><span className="mb-2 block text-sm font-medium text-slate-700">Password</span><div className="relative"><LockKeyhole className="absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-slate-400" /><input className={`${inputClassName} pl-11`} name="password" onChange={updateField} type="password" value={form.password} /></div></label>
                <label><span className="mb-2 block text-sm font-medium text-slate-700">Confirm password</span><input className={inputClassName} name="confirmPassword" onChange={updateField} type="password" value={form.confirmPassword} /></label>
              </div>
              {form.accountType === "photographer" ? (
                <button className="app-btn-primary h-12 w-full px-5 text-sm" onClick={continueDetails} type="button">Continue to professional profile</button>
              ) : (
                <button className="app-btn-primary h-12 w-full px-5 text-sm" disabled={isSubmitting} type="submit">{isSubmitting ? "Creating account..." : "Create account"}</button>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center gap-3"><Camera className="h-6 w-6 text-orange-600" /><h2 className="text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Professional profile</h2></div>
              <p className="text-sm leading-6 text-slate-500">These details are saved for review. Your profile becomes visible after Photographer access is approved.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <label><span className="mb-2 block text-sm font-medium text-slate-700">City</span><input className={inputClassName} name="city" onChange={updateField} placeholder="Tunis" value={form.city} /></label>
                <label><span className="mb-2 block text-sm font-medium text-slate-700">Phone</span><input className={inputClassName} name="phone" onChange={updateField} value={form.phone} /></label>
              </div>
              <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">Specialty</span><input className={inputClassName} name="specialty" onChange={updateField} placeholder="Weddings, portraits" value={form.specialty} /></label>
              <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">Bio</span><textarea className={`${inputClassName} min-h-24`} name="bio" onChange={updateField} value={form.bio} /></label>
              <label className="block"><span className="mb-2 block text-sm font-medium text-slate-700">Services or packages</span><input className={inputClassName} name="servicePackages" onChange={updateField} placeholder="Wedding coverage, portrait session" value={form.servicePackages} /></label>
              <button className="app-btn-primary h-12 w-full px-5 text-sm" disabled={isSubmitting} type="submit">{isSubmitting ? "Creating account..." : "Create account and request access"}</button>
            </>
          )}
        </form>
      )}
    </AuthExperienceShell>
  );
}
