export function getPlanFeatures(user) {
  const plan = user.subscriptionPlan === "free" ? "standard" : user.subscriptionPlan;
  const isPremium = plan === "premium" || plan === "photographer";
  const isPhotographerPro = plan === "photographer";

  return {
    plan,
    isPremium,
    isPhotographerPro,
    canUseAssistant: isPremium,
    canCreatePrivateRooms: isPremium,
    canUseAdvancedPrivacyControls: isPremium,
    canUseAdvancedInvitationManagement: isPremium,
    canUsePhotographerTools: isPhotographerPro,
    canManageBookingRequests: isPhotographerPro,
    canAccessMarketplace: true,
    roomLimit: plan === "standard" ? 8 : null,
  };
}

export function resolveSubscription(role, requestedPlan) {
  if (role === "photographer" || requestedPlan === "photographer") {
    return {
      role: "photographer",
      subscriptionPlan: "photographer",
      subscriptionStatus: "active",
      trialEndsAt: null,
    };
  }

  if (requestedPlan === "premium") {
    return {
      role: "user",
      subscriptionPlan: "premium",
      subscriptionStatus: "active",
      trialEndsAt: null,
    };
  }

  return {
    role: "user",
    subscriptionPlan: "standard",
    subscriptionStatus: "active",
    trialEndsAt: null,
  };
}
