import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BellRing,
  FolderLock,
  KeyRound,
  Mail,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { SettingsTabs } from "../../components/SettingsTabs";
import { SubscriptionCard } from "../../components/SubscriptionCard";
import { useAuth } from "../../hooks/useAuth";
import {
  buildAppUser,
  photographerSettingsTabs,
  userSettingsTabs,
} from "../../lib/mockAppData";
import { api } from "../../lib/api";

function Field({ label, ...props }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700">{label}</span>
      <input
        className="app-field w-full"
        {...props}
      />
    </label>
  );
}

function TextAreaField({ label, ...props }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700">{label}</span>
      <textarea
        className="app-field min-h-36 w-full"
        {...props}
      />
    </label>
  );
}

function SelectField({ label, children, ...props }) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700">{label}</span>
      <select
        className="app-field w-full"
        {...props}
      >
        {children}
      </select>
    </label>
  );
}

function SectionCard({ children, className = "" }) {
  return (
    <section
      className={`rounded-[28px] border border-white/80 bg-white/88 p-5 shadow-[0_22px_55px_rgba(15,23,42,0.06)] sm:rounded-[32px] sm:p-6 ${className}`}
    >
      {children}
    </section>
  );
}

function SecurityModal({ children, onClose, title }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/35 backdrop-blur-sm sm:items-center sm:px-4 sm:py-6">
      <section className="max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-white/80 bg-white p-5 shadow-[0_28px_80px_rgba(15,23,42,0.22)] sm:rounded-[28px] sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <h3 className="text-xl font-semibold tracking-tight text-slate-950">{title}</h3>
          <button className="app-btn-secondary h-11 w-full px-4 text-sm sm:w-auto" onClick={onClose} type="button">
            Close
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function SettingsPage() {
  const { token, user, updateUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const appUser = useMemo(() => buildAppUser(user), [user]);
  const isPhotographer = appUser.isPhotographer;
  const settingsTabs = isPhotographer ? photographerSettingsTabs : userSettingsTabs;
  const [activeTab, setActiveTab] = useState(settingsTabs[0].id);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [profileForm, setProfileForm] = useState({
    name: appUser.fullName,
    displayName: appUser.displayName,
    bio: appUser.bio,
    location: appUser.location,
    city: appUser.location,
    phone: appUser.phone,
    priceRange: appUser.priceRange,
    specialties: appUser.specialties.join(", "),
    servicePackages: appUser.servicePackages.join(", "),
    portfolioImages: appUser.portfolioImages.join(", "),
    profilePhoto: appUser.avatar,
    isAvailable: appUser.isAvailable,
    availabilityLabel: appUser.availabilityLabel,
    bookingPreferences: appUser.bookingPreferences,
    communicationPreferences: appUser.communicationPreferences,
  });
  const [normalUserPreferences, setNormalUserPreferences] = useState({
    invitationFlow: "friends_first",
    roomPrivacy: "invite_only",
    savedPhotographerAlerts: "enabled",
    friendVisibility: "friends_only",
    discoveryPrivacy: "visible",
  });
  const [securityState, setSecurityState] = useState({
    has2FA: Boolean(user?.twoFactor?.enabled),
    activeSessions: 1,
    lastPasswordUpdate: "27 days ago",
  });
  const [securityModal, setSecurityModal] = useState(null);
  const [securityMessage, setSecurityMessage] = useState("");
  const [securityError, setSecurityError] = useState("");
  const [isSecuritySaving, setIsSecuritySaving] = useState(false);
  const [sessions, setSessions] = useState([]);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [twoFactorForm, setTwoFactorForm] = useState({
    currentPassword: "",
    otpCode: "",
  });
  const [twoFactorSetup, setTwoFactorSetup] = useState(null);

  useEffect(() => {
    const requestedTab = location.state?.settingsTab;
    if (requestedTab && settingsTabs.some((tab) => tab.id === requestedTab)) {
      setActiveTab(requestedTab);
    }

    if (location.state?.securityModal) {
      setSecurityModal(location.state.securityModal);
    }
  }, [location.state, settingsTabs]);

  const loadSessions = useCallback(async () => {
    try {
      const data = await api.security.listSessions(token);
      setSessions(data.sessions || []);
      setSecurityState((current) => ({ ...current, activeSessions: data.sessions?.length || 0 }));
    } catch (loadError) {
      setSecurityError(loadError.message);
    }
  }, [token]);

  useEffect(() => {
    if (activeTab === "security") {
      loadSessions();
    }
  }, [activeTab, loadSessions]);

  useEffect(() => {
    function handleAssistantUi(event) {
      const action = event.detail || {};

      if (action.tab === "security" || action.type === "OPEN_SETTINGS_TAB") {
        setActiveTab("security");
      }

      if (action.type === "OPEN_MODAL" && action.modal) {
        setActiveTab("security");
        setSecurityModal(action.modal);
      }
    }

    window.addEventListener("pixroom:assistant-ui", handleAssistantUi);
    return () => window.removeEventListener("pixroom:assistant-ui", handleAssistantUi);
  }, []);

  function closeSecurityModal() {
    setSecurityModal(null);
    setSecurityError("");
    setTwoFactorSetup(null);
    setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    setTwoFactorForm({ currentPassword: "", otpCode: "" });
  }

  async function handleChangePassword(event) {
    event.preventDefault();

    try {
      setIsSecuritySaving(true);
      setSecurityError("");
      const response = await api.security.changePassword(token, passwordForm);
      setSecurityMessage(response.message);
      setSecurityState((current) => ({ ...current, lastPasswordUpdate: "just now" }));
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setSecurityModal(null);
    } catch (saveError) {
      setSecurityError(saveError.message);
    } finally {
      setIsSecuritySaving(false);
    }
  }

  async function handleStartTwoFactor(event) {
    event.preventDefault();

    try {
      setIsSecuritySaving(true);
      setSecurityError("");
      const response = await api.security.setupTwoFactor(token, { currentPassword: twoFactorForm.currentPassword });
      setTwoFactorSetup(response);
      setTwoFactorForm((current) => ({ ...current, currentPassword: "" }));
    } catch (saveError) {
      setSecurityError(saveError.message);
    } finally {
      setIsSecuritySaving(false);
    }
  }

  async function handleVerifyTwoFactor(event) {
    event.preventDefault();

    try {
      setIsSecuritySaving(true);
      setSecurityError("");
      const response = await api.security.verifyTwoFactor(token, { otpCode: twoFactorForm.otpCode });
      setSecurityMessage(response.message);
      setSecurityState((current) => ({ ...current, has2FA: true }));
      closeSecurityModal();
    } catch (saveError) {
      setSecurityError(saveError.message);
    } finally {
      setIsSecuritySaving(false);
    }
  }

  async function handleDisableTwoFactor(event) {
    event.preventDefault();

    try {
      setIsSecuritySaving(true);
      setSecurityError("");
      const response = await api.security.disableTwoFactor(token, twoFactorForm);
      setSecurityMessage(response.message);
      setSecurityState((current) => ({ ...current, has2FA: false }));
      closeSecurityModal();
    } catch (saveError) {
      setSecurityError(saveError.message);
    } finally {
      setIsSecuritySaving(false);
    }
  }

  async function handleRevokeSession(sessionId) {
    try {
      setSecurityError("");
      const response = await api.security.revokeSession(token, sessionId);
      setSecurityMessage(response.message);
      await loadSessions();
    } catch (revokeError) {
      setSecurityError(revokeError.message);
    }
  }

  async function saveProfile(payload, successMessage) {
    try {
      setIsSaving(true);
      setError("");
      setMessage("");
      const response = await api.users.updateProfile(token, payload);
      updateUser(response.user);
      setMessage(successMessage);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  }

  function renderUserProfileTab() {
    return (
      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-sky-50 p-3 text-sky-700">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Profile settings</h2>
              <p className="text-sm text-slate-500">
                Keep your member identity clear for rooms, invites, and saved photographer workflows.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Field
              label="Full name"
              onChange={(event) =>
                setProfileForm((current) => ({ ...current, name: event.target.value }))
              }
              value={profileForm.name}
            />
            <Field label="Email" readOnly type="email" value={appUser.email} />
            <Field label="Account role" readOnly value={appUser.roleLabel} />
          </div>

          <div className="mt-6">
            <button
              className="app-btn-primary inline-flex h-12 items-center justify-center px-5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving}
              onClick={() =>
                saveProfile(
                  { name: profileForm.name },
                  "Profile updated successfully.",
                )
              }
              type="button"
            >
              {isSaving ? "Saving..." : "Save profile"}
            </button>
          </div>
        </SectionCard>

        <SectionCard className="bg-[linear-gradient(180deg,#f9fbff_0%,#ffffff_100%)]">
          <h3 className="text-lg font-semibold text-slate-950">Member focus</h3>
          <div className="mt-5 space-y-4">
            {[
              "Create or join rooms quickly without extra workspace clutter.",
              "Keep invitation handling and saved photographers close to your daily flow.",
              "Use settings mainly for privacy, security, and account type information.",
            ].map((item) => (
              <div key={item} className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm leading-6 text-slate-600">
                {item}
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  function renderPhotographerProfileTab() {
    return (
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-emerald-50 p-3 text-emerald-700">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Photographer profile</h2>
              <p className="text-sm text-slate-500">
                Shape the marketplace profile clients see when they discover your work.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4">
            <Field
              label="Display name"
              onChange={(event) =>
                setProfileForm((current) => ({ ...current, displayName: event.target.value }))
              }
              value={profileForm.displayName}
            />
            <Field
              label="Profile photo"
              onChange={(event) =>
                setProfileForm((current) => ({ ...current, profilePhoto: event.target.value }))
              }
              placeholder="https://example.com/your-profile-photo.jpg"
              value={profileForm.profilePhoto}
            />
            <TextAreaField
              label="Bio"
              onChange={(event) =>
                setProfileForm((current) => ({ ...current, bio: event.target.value }))
              }
              placeholder="Describe your photography style, event focus, and what makes your work feel distinct."
              rows="5"
              value={profileForm.bio}
            />
            <div className="grid gap-4 md:grid-cols-2">
              <Field
                label="Location"
                onChange={(event) =>
                  setProfileForm((current) => ({
                    ...current,
                    location: event.target.value,
                    city: event.target.value,
                  }))
                }
                value={profileForm.location}
              />
              <Field
                label="Phone"
                onChange={(event) =>
                  setProfileForm((current) => ({ ...current, phone: event.target.value }))
                }
                value={profileForm.phone}
              />
            </div>
          </div>

          <div className="mt-6">
            <button
              className="app-btn-primary inline-flex h-12 items-center justify-center px-5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving}
              onClick={() =>
                saveProfile(
                  {
                    name: profileForm.name,
                    displayName: profileForm.displayName,
                    profilePhoto: profileForm.profilePhoto,
                    bio: profileForm.bio,
                    location: profileForm.location,
                    city: profileForm.city,
                    phone: profileForm.phone,
                  },
                  "Photographer profile updated successfully.",
                )
              }
              type="button"
            >
              {isSaving ? "Saving..." : "Save photographer profile"}
            </button>
          </div>
        </SectionCard>

        <SectionCard className="bg-[linear-gradient(180deg,#f9fbff_0%,#ffffff_100%)]">
          <h3 className="text-lg font-semibold text-slate-950">Marketplace preview</h3>
          <div className="mt-5 rounded-[32px] border border-slate-200 bg-[linear-gradient(180deg,#ffffff_0%,#f6fbff_100%)] p-5">
            <p className="text-2xl font-semibold text-slate-950">
              {profileForm.displayName || "Your display name"}
            </p>
            <p className="mt-2 text-sm text-slate-500">
              {profileForm.location || "Location not added"} • {profileForm.priceRange || "Pricing on request"}
            </p>
            <p className="mt-4 text-sm leading-7 text-slate-500">
              {profileForm.bio || "Your short photographer bio will appear here once you add it."}
            </p>
          </div>
        </SectionCard>
      </div>
    );
  }

  function renderPortfolioTab() {
    return (
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-sky-50 p-3 text-sky-700">
              <FolderLock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Portfolio visibility</h2>
              <p className="text-sm text-slate-500">
                Control what users can see when they browse your photographer profile.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4">
            <TextAreaField
              label="Portfolio images"
              onChange={(event) =>
                setProfileForm((current) => ({ ...current, portfolioImages: event.target.value }))
              }
              placeholder="Separate image paths or URLs with commas"
              rows="6"
              value={profileForm.portfolioImages}
            />
          </div>

          <div className="mt-6">
            <button
              className="app-btn-primary inline-flex h-12 items-center justify-center px-5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving}
              onClick={() =>
                saveProfile(
                  {
                    portfolioImages: profileForm.portfolioImages,
                    profilePhoto: profileForm.profilePhoto,
                  },
                  "Portfolio visibility updated successfully.",
                )
              }
              type="button"
            >
              {isSaving ? "Saving..." : "Save portfolio visibility"}
            </button>
          </div>
        </SectionCard>

        <SectionCard className="bg-[linear-gradient(180deg,#f9fbff_0%,#ffffff_100%)]">
          <h3 className="text-lg font-semibold text-slate-950">Visibility notes</h3>
          <div className="mt-5 space-y-4">
            {[
              "Add your strongest event work first so the top of the profile feels premium.",
              "Keep a balanced mix of portraits, atmosphere, and storytelling moments.",
              "Refresh the portfolio when your style evolves or your target clients change.",
            ].map((item) => (
              <div key={item} className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm leading-6 text-slate-600">
                {item}
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  function renderServicesTab() {
    return (
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-amber-50 p-3 text-amber-700">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Services and pricing</h2>
              <p className="text-sm text-slate-500">
                Tell users what you shoot and how your offer is packaged.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4">
            <Field
              label="Specialties"
              onChange={(event) =>
                setProfileForm((current) => ({ ...current, specialties: event.target.value }))
              }
              placeholder="Wedding, graduation, birthday, corporate event"
              value={profileForm.specialties}
            />
            <Field
              label="Price range"
              onChange={(event) =>
                setProfileForm((current) => ({ ...current, priceRange: event.target.value }))
              }
              placeholder="900 - 1800 TND"
              value={profileForm.priceRange}
            />
            <TextAreaField
              label="Services and packages"
              onChange={(event) =>
                setProfileForm((current) => ({ ...current, servicePackages: event.target.value }))
              }
              placeholder="Half-day coverage, full-day coverage, same-day teaser delivery..."
              rows="5"
              value={profileForm.servicePackages}
            />
          </div>

          <div className="mt-6">
            <button
              className="app-btn-primary inline-flex h-12 items-center justify-center px-5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving}
              onClick={() =>
                saveProfile(
                  {
                    specialties: profileForm.specialties,
                    priceRange: profileForm.priceRange,
                    servicePackages: profileForm.servicePackages,
                  },
                  "Services and pricing updated successfully.",
                )
              }
              type="button"
            >
              {isSaving ? "Saving..." : "Save services & pricing"}
            </button>
          </div>
        </SectionCard>

        <SectionCard className="bg-[linear-gradient(180deg,#f9fbff_0%,#ffffff_100%)]">
          <h3 className="text-lg font-semibold text-slate-950">Offer summary</h3>
          <div className="mt-5 space-y-4">
            {[
              ["Specialties", profileForm.specialties || "Add the kinds of events you cover best"],
              ["Price range", profileForm.priceRange || "Set the budget signal clients should expect"],
              [
                "Packages",
                profileForm.servicePackages || "Describe the services or packages you want clients to compare.",
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl border border-slate-200 bg-white px-4 py-4">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400">{label}</p>
                <p className="mt-2 text-sm font-medium leading-6 text-slate-900">{value}</p>
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  function renderAvailabilityTab() {
    return (
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-emerald-50 p-3 text-emerald-700">
              <BellRing className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Availability</h2>
              <p className="text-sm text-slate-500">
                Make it obvious when you are open to new work and what your current schedule looks like.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <label className="flex items-center justify-between rounded-[24px] border border-slate-200 bg-slate-50/90 px-4 py-4">
              <div>
                <p className="font-medium text-slate-900">Open for new bookings</p>
                <p className="mt-1 text-sm text-slate-500">
                  Turn this off when your calendar is full.
                </p>
              </div>
              <input
                checked={profileForm.isAvailable}
                className="h-5 w-5 accent-emerald-600"
                onChange={(event) =>
                  setProfileForm((current) => ({ ...current, isAvailable: event.target.checked }))
                }
                type="checkbox"
              />
            </label>

            <Field
              label="Availability label"
              onChange={(event) =>
                setProfileForm((current) => ({ ...current, availabilityLabel: event.target.value }))
              }
              placeholder="Available for weddings in June"
              value={profileForm.availabilityLabel}
            />
          </div>

          <div className="mt-6">
            <button
              className="app-btn-primary inline-flex h-12 items-center justify-center px-5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving}
              onClick={() =>
                saveProfile(
                  {
                    isAvailable: profileForm.isAvailable,
                    availabilityLabel: profileForm.availabilityLabel,
                  },
                  "Availability updated successfully.",
                )
              }
              type="button"
            >
              {isSaving ? "Saving..." : "Save availability"}
            </button>
          </div>
        </SectionCard>

        <SectionCard className="bg-[linear-gradient(180deg,#f9fbff_0%,#ffffff_100%)]">
          <h3 className="text-lg font-semibold text-slate-950">Client-facing status</h3>
          <div className="mt-5 rounded-[28px] border border-slate-200 bg-white px-5 py-5">
            <p className="text-sm font-medium text-slate-900">
              {profileForm.isAvailable ? "Visible as available" : "Visible as currently unavailable"}
            </p>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {profileForm.availabilityLabel || "Add a label so clients understand your current schedule."}
            </p>
          </div>
        </SectionCard>
      </div>
    );
  }

  function renderBookingTab() {
    return (
      <SectionCard>
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-violet-50 p-3 text-violet-700">
            <Mail className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-slate-950">Booking preferences</h2>
            <p className="text-sm text-slate-500">
              Set expectations before a client sends a collaboration request.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4">
          <TextAreaField
            label="Booking preferences"
            onChange={(event) =>
              setProfileForm((current) => ({ ...current, bookingPreferences: event.target.value }))
            }
            placeholder="Share the details you need before saying yes to a booking request."
            rows="5"
            value={profileForm.bookingPreferences}
          />
        </div>

        <div className="mt-6">
          <button
            className="app-btn-primary inline-flex h-12 items-center justify-center px-5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSaving}
            onClick={() =>
              saveProfile(
                { bookingPreferences: profileForm.bookingPreferences },
                "Booking preferences updated successfully.",
              )
            }
            type="button"
          >
            {isSaving ? "Saving..." : "Save booking preferences"}
          </button>
        </div>
      </SectionCard>
    );
  }

  function renderCommunicationTab() {
    return (
      <SectionCard>
        <div className="flex items-center gap-3">
          <div className="rounded-2xl bg-amber-50 p-3 text-amber-700">
            <MessageSquareText className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-slate-950">Client communication preferences</h2>
            <p className="text-sm text-slate-500">
              Share how you like to communicate once a client reaches out.
            </p>
          </div>
        </div>

        <div className="mt-6 grid gap-4">
          <TextAreaField
            label="Communication preferences"
            onChange={(event) =>
              setProfileForm((current) => ({
                ...current,
                communicationPreferences: event.target.value,
              }))
            }
            placeholder="Example: Email first for planning details, WhatsApp for day-of coordination."
            rows="5"
            value={profileForm.communicationPreferences}
          />
        </div>

        <div className="mt-6">
          <button
            className="app-btn-primary inline-flex h-12 items-center justify-center px-5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSaving}
            onClick={() =>
              saveProfile(
                { communicationPreferences: profileForm.communicationPreferences },
                "Communication preferences updated successfully.",
              )
            }
            type="button"
          >
            {isSaving ? "Saving..." : "Save communication preferences"}
          </button>
        </div>
      </SectionCard>
    );
  }

  function renderSecurityTab() {
    return (
      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-sky-50 p-3 text-sky-700">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Account security</h2>
              <p className="text-sm text-slate-500">
                Keep your PixRoom+ account protected with strong sign-in habits and session awareness.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">Password updates</p>
                  <p className="mt-1 text-sm text-slate-500">
                    Last changed {securityState.lastPasswordUpdate}.
                  </p>
                </div>
                <button
                  className="app-btn-primary inline-flex h-11 items-center justify-center px-4 text-sm"
                  onClick={() => setSecurityModal("CHANGE_PASSWORD")}
                  type="button"
                >
                  Change
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">Two-factor authentication</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {securityState.has2FA
                      ? "Enabled. You enter a code only after your password is accepted at sign-in."
                      : "Optional. Enable it to add one code step after a correct password at sign-in."}
                  </p>
                </div>
                <button
                  className={`inline-flex h-11 items-center justify-center rounded-2xl px-4 text-sm font-semibold transition ${
                    securityState.has2FA
                      ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                      : "app-btn-primary"
                  }`}
                  onClick={() => setSecurityModal(securityState.has2FA ? "DISABLE_2FA" : "ENABLE_2FA")}
                  type="button"
                >
                  {securityState.has2FA ? "Disable" : "Enable"}
                </button>
              </div>
            </div>
          </div>
        </SectionCard>

        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-violet-50 p-3 text-violet-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Active sessions</h2>
              <p className="text-sm text-slate-500">
                {securityState.activeSessions} devices are currently signed in.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            {sessions.map((session) => (
              <div
                key={session.id}
                className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium text-slate-900">{session.device}</p>
                  <p className="text-sm text-slate-500">{session.location}</p>
                  <p className="mt-1 text-xs text-slate-400">Last active {session.lastActiveAt}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      session.current ? "bg-emerald-50 text-emerald-700" : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {session.current ? "Current session" : "Recent session"}
                  </span>
                  {!session.current ? (
                    <button className="app-btn-secondary h-9 px-3 text-xs" onClick={() => handleRevokeSession(session.id)} type="button">
                      Revoke
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
            {!sessions.length ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-500">
                No active sessions found.
              </div>
            ) : null}
          </div>
        </SectionCard>
      </div>
    );
  }

  function renderUserInvitationsTab() {
    return (
      <div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-amber-50 p-3 text-amber-700">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Invitation preferences</h2>
              <p className="text-sm text-slate-500">
                Control how room invites and friend flows feel in your daily experience.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <SelectField
              label="Preferred invitation flow"
              onChange={(event) =>
                setNormalUserPreferences((current) => ({
                  ...current,
                  invitationFlow: event.target.value,
                }))
              }
              value={normalUserPreferences.invitationFlow}
            >
              <option value="friends_first">Invite through friends first</option>
              <option value="manual_code">Prefer room code entry</option>
            </SelectField>
            <SelectField
              label="Default room privacy"
              onChange={(event) =>
                setNormalUserPreferences((current) => ({
                  ...current,
                  roomPrivacy: event.target.value,
                }))
              }
              value={normalUserPreferences.roomPrivacy}
            >
              <option value="invite_only">Invite only</option>
              <option value="public">Public</option>
              <option value="private">Private</option>
            </SelectField>
          </div>

          <div className="mt-6 rounded-[28px] border border-slate-200 bg-slate-50/90 p-5 text-sm text-slate-500">
            Keep invitations simple: rooms, friends, and photographer discovery should feel coordinated instead of noisy.
          </div>
        </SectionCard>

        <SectionCard className="bg-[linear-gradient(180deg,#f9fbff_0%,#ffffff_100%)]">
          <h3 className="text-lg font-semibold text-slate-950">What this affects</h3>
          <div className="mt-5 space-y-4">
            {[
              "How quickly you can invite trusted people into rooms.",
              "Whether room access feels more private or more open by default.",
              "How friend requests and room invitations fit together across PixRoom+.",
            ].map((item) => (
              <div key={item} className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm leading-6 text-slate-600">
                {item}
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  function renderPrivacyTab() {
    return (
      <div className="grid gap-6 xl:grid-cols-[1fr_1fr]">
        <SectionCard>
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-violet-50 p-3 text-violet-700">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-slate-950">Friends and privacy</h2>
              <p className="text-sm text-slate-500">
                Decide how visible your account feels inside the social and discovery parts of PixRoom+.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4">
            <SelectField
              label="Friend visibility"
              onChange={(event) =>
                setNormalUserPreferences((current) => ({
                  ...current,
                  friendVisibility: event.target.value,
                }))
              }
              value={normalUserPreferences.friendVisibility}
            >
              <option value="friends_only">Friends only</option>
              <option value="discoverable">Discoverable to all signed-in users</option>
            </SelectField>
            <SelectField
              label="Saved photographer alerts"
              onChange={(event) =>
                setNormalUserPreferences((current) => ({
                  ...current,
                  savedPhotographerAlerts: event.target.value,
                }))
              }
              value={normalUserPreferences.savedPhotographerAlerts}
            >
              <option value="enabled">Enabled</option>
              <option value="muted">Muted</option>
            </SelectField>
            <SelectField
              label="Discovery visibility"
              onChange={(event) =>
                setNormalUserPreferences((current) => ({
                  ...current,
                  discoveryPrivacy: event.target.value,
                }))
              }
              value={normalUserPreferences.discoveryPrivacy}
            >
              <option value="visible">Visible to other members</option>
              <option value="limited">Keep profile lower-key</option>
            </SelectField>
          </div>
        </SectionCard>

        <SectionCard className="bg-[linear-gradient(180deg,#f9fbff_0%,#ffffff_100%)]">
          <h3 className="text-lg font-semibold text-slate-950">Privacy guidance</h3>
          <div className="mt-5 space-y-4">
            {[
              "Friends are for trusted, reusable room invitations.",
              "Saved photographer alerts help you keep up with professionals you are considering.",
              "Privacy settings should support rooms and discovery without making the app feel hidden.",
            ].map((item) => (
              <div key={item} className="rounded-2xl border border-slate-200 bg-white px-4 py-4 text-sm leading-6 text-slate-600">
                {item}
              </div>
            ))}
          </div>
        </SectionCard>
      </div>
    );
  }

  function renderAccountTypeTab() {
    return (
      <div className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-6">
          <SectionCard>
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-slate-100 p-3 text-slate-700">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-xl font-semibold text-slate-950">Current account type</h2>
                <p className="text-sm text-slate-500">
                  {isPhotographer
                    ? "Review the professional tools included with your Photographer account."
                    : "Review which PixRoom+ features are included with your account type."}
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {[
                ["Account Type", appUser.accountType],
                ["Status", appUser.accountTypeStatus],
                ["Private rooms", appUser.accountType === "Standard User" ? "Not included" : "Included"],
                ["AI assistant", appUser.canUseAssistant ? "Included" : "Not included"],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                  <p className="text-xs uppercase tracking-[0.18em] text-slate-400">{label}</p>
                  <p className="mt-2 text-lg font-semibold text-slate-950">{value}</p>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>

        <SubscriptionCard
          ctaLabel="Review access options"
          description={
            isPhotographer
              ? "A professional account type with marketplace presence, room delivery tools, and booking requests."
              : "Request Premium User access for private rooms and PixRoom+ Assistant support."
          }
          features={
            isPhotographer
              ? [
                  "Photographer discovery presence",
                  "Professional room delivery workflow",
                  "Portfolio and pricing visibility",
                  "PixRoom+ Assistant access",
                ]
              : [
                  "Private and invite-only rooms",
                  "AI assistant across the dashboard",
                  "Private rooms for invited event sharing",
                  "AI-assisted room workflows",
                ]
          }
          highlighted
          onAction={() => navigate("/app/account-type")}
          plan={isPhotographer ? "Photographer" : "Premium User"}
          status={isPhotographer ? "Professional account type" : "Available account type"}
        />
      </div>
    );
  }

  const photographerContent = {
    profile: renderPhotographerProfileTab(),
    portfolio: renderPortfolioTab(),
    services: renderServicesTab(),
    availability: renderAvailabilityTab(),
    booking: renderBookingTab(),
    communication: renderCommunicationTab(),
    security: renderSecurityTab(),
    accountType: renderAccountTypeTab(),
  };

  const userContent = {
    profile: renderUserProfileTab(),
    security: renderSecurityTab(),
    invitations: renderUserInvitationsTab(),
    privacy: renderPrivacyTab(),
    accountType: renderAccountTypeTab(),
  };

  const tabContent = isPhotographer ? photographerContent : userContent;

  return (
    <div className="mx-auto max-w-6xl space-y-5 lg:space-y-7">
      <section className="rounded-[30px] border border-white/80 bg-white/90 p-5 shadow-[0_22px_55px_rgba(15,23,42,0.06)] sm:p-7">
        <div className="max-w-3xl">
          <span className="inline-flex rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.24em] text-slate-600">
            Settings
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 sm:text-[2.35rem]">Settings</h2>
          <p className="mt-3 text-sm leading-7 text-slate-500 sm:text-base">
            {isPhotographer
              ? "Manage your profile, portfolio visibility, services, availability, booking preferences, security, and account type."
              : "Manage your profile, security, and account type. Photographer settings appear after your photographer account is approved."}
          </p>
        </div>
      </section>

      {message ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {message}
        </div>
      ) : null}
      {securityMessage ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {securityMessage}
        </div>
      ) : null}
      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
      {securityError ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {securityError}
        </div>
      ) : null}

      <SettingsTabs activeTab={activeTab} onChange={setActiveTab} tabs={settingsTabs} />

      {!isPhotographer ? (
        <p className="rounded-2xl border border-slate-200 bg-white/75 px-4 py-3 text-sm text-slate-600">
          Photographer settings become available after your photographer account is approved.
        </p>
      ) : null}

      {tabContent[activeTab]}

      {securityModal === "CHANGE_PASSWORD" ? (
        <SecurityModal onClose={closeSecurityModal} title="Change password">
          <form className="mt-6 space-y-4" onSubmit={handleChangePassword}>
            <Field
              autoComplete="current-password"
              label="Current password"
              onChange={(event) => setPasswordForm((current) => ({ ...current, currentPassword: event.target.value }))}
              type="password"
              value={passwordForm.currentPassword}
            />
            <Field
              autoComplete="new-password"
              label="New password"
              onChange={(event) => setPasswordForm((current) => ({ ...current, newPassword: event.target.value }))}
              type="password"
              value={passwordForm.newPassword}
            />
            <Field
              autoComplete="new-password"
              label="Confirm new password"
              onChange={(event) => setPasswordForm((current) => ({ ...current, confirmPassword: event.target.value }))}
              type="password"
              value={passwordForm.confirmPassword}
            />
            <p className="text-sm leading-6 text-slate-500">Passwords are submitted directly to the secure backend form, not through AI chat.</p>
            <button className="app-btn-primary h-11 px-5 text-sm" disabled={isSecuritySaving} type="submit">
              {isSecuritySaving ? "Updating..." : "Update password"}
            </button>
          </form>
        </SecurityModal>
      ) : null}

      {securityModal === "ENABLE_2FA" ? (
        <SecurityModal onClose={closeSecurityModal} title="Enable two-factor authentication">
          {!twoFactorSetup ? (
            <form className="mt-6 space-y-4" onSubmit={handleStartTwoFactor}>
              <Field
                autoComplete="current-password"
                label="Current password"
                onChange={(event) => setTwoFactorForm((current) => ({ ...current, currentPassword: event.target.value }))}
                type="password"
                value={twoFactorForm.currentPassword}
              />
              <p className="text-sm leading-6 text-slate-500">Enter your password here to generate a setup key. Do not send passwords in AI chat.</p>
              <button className="app-btn-primary h-11 px-5 text-sm" disabled={isSecuritySaving} type="submit">
                {isSecuritySaving ? "Starting..." : "Generate setup key"}
              </button>
            </form>
          ) : (
            <form className="mt-6 space-y-4" onSubmit={handleVerifyTwoFactor}>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">Setup key</p>
                <p className="mt-2 break-all font-mono text-sm text-slate-900">{twoFactorSetup.setupKey}</p>
              </div>
              <Field
                autoComplete="one-time-code"
                label="Authenticator code"
                onChange={(event) => setTwoFactorForm((current) => ({ ...current, otpCode: event.target.value }))}
                inputMode="numeric"
                value={twoFactorForm.otpCode}
              />
              <button className="app-btn-primary h-11 px-5 text-sm" disabled={isSecuritySaving} type="submit">
                {isSecuritySaving ? "Verifying..." : "Verify and enable"}
              </button>
            </form>
          )}
        </SecurityModal>
      ) : null}

      {securityModal === "DISABLE_2FA" ? (
        <SecurityModal onClose={closeSecurityModal} title="Disable two-factor authentication">
          <form className="mt-6 space-y-4" onSubmit={handleDisableTwoFactor}>
            <Field
              autoComplete="current-password"
              label="Current password"
              onChange={(event) => setTwoFactorForm((current) => ({ ...current, currentPassword: event.target.value }))}
              type="password"
              value={twoFactorForm.currentPassword}
            />
            <Field
              autoComplete="one-time-code"
              label="Authenticator code"
              onChange={(event) => setTwoFactorForm((current) => ({ ...current, otpCode: event.target.value }))}
              inputMode="numeric"
              value={twoFactorForm.otpCode}
            />
            <p className="text-sm leading-6 text-slate-500">These values go only to the secure backend form. Do not send them in AI chat.</p>
            <button className="app-btn-primary h-11 px-5 text-sm" disabled={isSecuritySaving} type="submit">
              {isSecuritySaving ? "Disabling..." : "Disable 2FA"}
            </button>
          </form>
        </SecurityModal>
      ) : null}
    </div>
  );
}
