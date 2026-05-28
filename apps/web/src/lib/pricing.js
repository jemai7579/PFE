export const accountTypes = [
  {
    name: "Standard User",
    badge: "For everyday events",
    description: "For normal users who want to create event rooms and share photos with friends.",
    features: [
      "Create and manage event photo rooms",
      "Invite friends and guests",
      "Upload and share event photos",
      "Comment and interact inside rooms",
      "Download photos from rooms",
      "Basic room organization",
      "Access to photographer marketplace",
      "Basic support",
    ],
    limitations: ["Public rooms only", "AI assistant is not included"],
    ctaLabel: "Choose Standard",
    accountType: "standard",
  },
  {
    name: "Premium User",
    badge: "Private sharing and AI",
    description: "For users who want the full PixRoom+ experience with private rooms and AI features.",
    features: [
      "Everything in Standard User",
      "Private and public rooms",
      "Unlimited room creation",
      "AI assistant access",
      "AI can create rooms, invite friends, update room details, and guide you",
      "Authenticated photo access inside rooms",
      "Best for weddings, birthdays, family events, and recurring events",
    ],
    ctaLabel: "Choose Premium",
    accountType: "premium",
    featured: true,
  },
  {
    name: "Photographer",
    badge: "For professionals",
    description: "For photographers who want visibility, clients, and professional event management.",
    features: [
      "Professional photographer profile",
      "Portfolio showcase",
      "Add specialties, city, and service packages",
      "Receive booking requests from users",
      "Manage client event rooms",
      "Get discovered in the marketplace",
      "Build trust with a professional profile",
      "Access to premium room and AI tools",
      "Ideal for studios, freelancers, and event photographers",
    ],
    ctaLabel: "Choose Photographer",
    accountType: "photographer",
  },
];

export const pricingPlans = accountTypes.map((item) => ({ ...item, plan: item.accountType }));

export const planValueCards = [
  {
    title: "Create private event rooms",
    description: "Keep weddings, birthdays, family gatherings, and client events organized in dedicated photo rooms.",
  },
  {
    title: "Invite friends and collect photos",
    description: "Guests can upload, comment, share, and download memories from one clean place.",
  },
  {
    title: "Find and book photographers",
    description: "Discover professionals, compare profiles, and send booking requests from the marketplace.",
  },
];

export const planComparison = [
  ["Standard", "Basic rooms and sharing"],
  ["Premium", "AI assistant + private rooms"],
  ["Photographer", "Marketplace + bookings + client management"],
];
