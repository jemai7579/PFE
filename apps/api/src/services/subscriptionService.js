export const accountTypes = ["standard", "premium", "photographer"];

export function normalizeAccountType(value) {
  const accountType = value === "free" ? "standard" : String(value || "").toLowerCase();
  return accountTypes.includes(accountType) ? accountType : "standard";
}

export function getPlanFeatures(user) {
  const accountType = normalizeAccountType(user.accountType || user.subscriptionPlan);
  const isPremium = accountType === "premium" || accountType === "photographer";
  const isPhotographer = accountType === "photographer";

  return {
    accountType,
    plan: accountType,
    isPremium,
    isPhotographerPro: isPhotographer,
    canUseAssistant: isPremium,
    canCreatePrivateRooms: isPremium,
    canUseAdvancedPrivacyControls: isPremium,
    canUseAdvancedInvitationManagement: isPremium,
    canUsePhotographerTools: isPhotographer,
    canManageBookingRequests: isPhotographer,
    canAccessMarketplace: true,
    roomLimit: accountType === "standard" ? 8 : null,
  };
}

export function resolveAccountType(requestedAccountType) {
  const accountType = normalizeAccountType(requestedAccountType);
  return {
    accountType,
    subscriptionPlan: accountType,
    subscriptionStatus: "active",
    trialEndsAt: null,
  };
}

// Kept for older API consumers while accountType replaces billing-oriented naming.
export function resolveSubscription(role, requestedPlan) {
  return resolveAccountType(role === "photographer" ? "photographer" : requestedPlan);
}
