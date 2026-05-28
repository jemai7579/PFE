const planLabels = {
  free: "Standard User",
  standard: "Standard User",
  premium: "Premium User",
  photographer: "Photographer",
};

const roleLabels = {
  user: "Member",
  photographer: "Photographer",
  admin: "Workspace owner",
};

const subscriptionLabels = {
  active: "Active",
  trial: "Trial",
  inactive: "Needs attention",
};

export const mockUser = {
  fullName: "PixRoom Member",
  email: "",
  avatar: "",
  plan: "Standard User",
  accountTypeStatus: "Active",
  companyName: "",
  companyEmail: "",
  phone: "",
  address: "",
  role: "user",
};

export function buildAppUser(user) {
  const photographerProfile = user?.photographerProfile || {};
  const fullName = user?.fullName || user?.name || mockUser.fullName;
  const email = user?.email || mockUser.email;
  const accountType = planLabels[user?.accountType || user?.subscriptionPlan] || user?.plan || mockUser.plan;
  const accountTypeStatus =
    subscriptionLabels[user?.subscriptionStatus] || user?.accountTypeStatus || mockUser.accountTypeStatus;
  const platformRole = user?.role || mockUser.role;
  const role = user?.accountType === "photographer" ? "photographer" : "user";

  return {
    fullName,
    firstName: fullName.split(" ")[0] || fullName,
    email,
    avatar: photographerProfile.profilePhoto || user?.avatar || mockUser.avatar,
    plan: accountType,
    accountType,
    billingStatus: accountTypeStatus,
    accountTypeStatus,
    companyName: user?.companyName || mockUser.companyName,
    companyEmail: user?.companyEmail || email,
    phone: photographerProfile.phone || mockUser.phone,
    address: photographerProfile.location || user?.address || mockUser.address,
    role,
    platformRole,
    roleLabel: platformRole === "admin" ? roleLabels.admin : roleLabels[role] || "Member",
    isPhotographer: role === "photographer",
    displayName: photographerProfile.displayName || fullName,
    bio: photographerProfile.bio || "",
    location: photographerProfile.location || photographerProfile.city || "",
    specialties: photographerProfile.specialties || [],
    priceRange: photographerProfile.priceRange || "",
    portfolioImages: photographerProfile.portfolioImages || [],
    rating: photographerProfile.rating || 0,
    reviewCount: photographerProfile.reviewCount || 0,
    servicePackages: photographerProfile.servicePackages || [],
    isAvailable: photographerProfile.isAvailable ?? true,
    availabilityLabel: photographerProfile.availabilityLabel || "Available for new bookings",
    bookingPreferences: photographerProfile.bookingPreferences || "",
    communicationPreferences: photographerProfile.communicationPreferences || "",
    canUseAssistant: Boolean(
      user?.features?.canUseAssistant || user?.accountType === "premium" || user?.accountType === "photographer",
    ),
    initials: fullName
      .split(" ")
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase(),
  };
}

export function buildDashboardData(appUser, liveDashboard) {
  const stats = {
    roomsCount: liveDashboard?.stats?.roomsCount ?? 0,
    uploadsCount: liveDashboard?.stats?.uploadsCount ?? 0,
    pendingInvites: liveDashboard?.stats?.pendingInvites ?? 0,
    storageUsedGb: liveDashboard?.stats?.storageUsedGb ?? 0,
  };

  return {
    workspaceScore: "92%",
    stats: [
      {
        key: "rooms",
        label: "Active rooms",
        value: stats.roomsCount,
        change: "Your accessible rooms",
        tone: "emerald",
      },
      {
        key: "uploads",
        label: "Recent uploads",
        value: stats.uploadsCount.toLocaleString(),
        change: "Photos shared in your rooms",
        tone: "sky",
      },
      {
        key: "invites",
        label: "Pending invitations",
        value: stats.pendingInvites,
        change: "Waiting for your response",
        tone: "violet",
      },
      {
        key: "storage",
        label: "Storage used",
        value: `${stats.storageUsedGb} GB`,
        change: "Local storage tracking not enabled",
        tone: "amber",
      },
    ],
    highlights: [
      { label: "Private rooms", value: "7 enabled" },
      { label: "Shared galleries", value: "18 live" },
      { label: "Review time", value: "4 min avg" },
    ],
    latestRooms:
      liveDashboard?.rooms?.map((room) => ({
        id: room.id,
        name: room.name,
        type: room.eventType || "Event room",
        status: room.visibility === "private" ? "Private" : "Live",
        participants: room.membersCount ?? 0,
        uploads: room.uploadsCount ?? room.uploads?.length ?? 0,
        visibility: room.visibility === "private" ? "Private gallery" : "Public join link",
        code: room.code || "",
        updatedAt: room.updatedAt ? new Date(room.updatedAt).toLocaleDateString() : "",
        href: `/app/rooms/${room.id}`,
      })) ?? [],
    recentUploads: [
      {
        title: "Cocktail entrance portraits",
        room: "Sofitel Launch Party",
        author: appUser.role === "photographer" ? appUser.fullName : "Sarah Ben Hassen",
        time: "8 min ago",
        visibility: "Shared with guests",
      },
      {
        title: "Wedding ceremony highlights",
        room: "Yasmine Wedding Weekend",
        author: "Youssef Ben Ali",
        time: "24 min ago",
        visibility: "Private review only",
      },
      {
        title: "VIP lounge photo set",
        room: "Summit VIP Lounge",
        author: "Client uploads",
        time: "1h ago",
        visibility: "Team only",
      },
    ],
    invitations: [
      { name: "Mouna Trabelsi", room: "Yasmine Wedding Weekend", role: "Client", status: "Awaiting response" },
      { name: "Rania Gharbi", room: "Sofitel Launch Party", role: "Guest uploader", status: "Accepted" },
      { name: "Omar Mhiri", room: "Summit VIP Lounge", role: "Photographer", status: "Needs resend" },
    ],
    activity: [
      { title: "Guest uploads enabled", detail: "Sofitel Launch Party now accepts mobile uploads.", time: "15 min ago" },
      { title: "Gallery shared", detail: "Private preview sent to the Yasmine Wedding client.", time: "43 min ago" },
      { title: "Room privacy updated", detail: "Summit VIP Lounge changed from public to invite-only.", time: "2h ago" },
    ],
    storage: {
      used: "182 GB",
      total: "250 GB",
      uploadsThisWeek: "341 photos",
      sharedGalleries: "18 live galleries",
    },
    roles: {
      member: [
        "Join invited rooms and shared galleries.",
        "Upload photos when a room allows guest uploads.",
        "Review invitations and manage your profile.",
      ],
      photographer: [
        "Create rooms, manage privacy, and deliver collections.",
        "Invite clients, guests, and collaborators into each room.",
        "Access premium tools for branding, AI help, and higher storage.",
      ],
    },
    accountTypeSummary: {
      accountType: appUser.accountType,
      status: appUser.accountTypeStatus,
      privateRooms: appUser.accountType === "Standard User" ? "Not included" : "Included",
      assistant: appUser.canUseAssistant ? "Included" : "Not included",
    },
    team: {
      usedSeats: 4,
      totalSeats: 8,
      members: [
        { name: appUser.fullName, email: appUser.email, role: "Owner", status: "Online" },
        { name: "Ameni Triki", email: "ameni@pixroom.ai", role: "Client success", status: "Reviewing invites" },
        { name: "Youssef Ben Ali", email: "youssef@pixroom.ai", role: "Photographer ops", status: "Uploading" },
      ],
    },
  };
}

export const userSettingsTabs = [
  { id: "profile", label: "Profile" },
  { id: "security", label: "Security" },
  { id: "accountType", label: "Account Type" },
];

export const photographerSettingsTabs = [
  { id: "profile", label: "Profile" },
  { id: "portfolio", label: "Portfolio visibility" },
  { id: "services", label: "Services & packages" },
  { id: "availability", label: "Availability" },
  { id: "booking", label: "Booking preferences" },
  { id: "communication", label: "Communication" },
  { id: "security", label: "Security" },
  { id: "accountType", label: "Account Type" },
];
