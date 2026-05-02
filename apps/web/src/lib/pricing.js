export const pricingPlans = [
  {
    name: "Standard User",
    badge: "For everyday events",
    price: "19 DT",
    period: "/month",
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
    limitations: ["No AI assistant advanced actions", "No private premium rooms", "No advanced privacy controls"],
    ctaLabel: "Start with Standard",
    plan: "standard",
  },
  {
    name: "Premium User",
    badge: "Most Popular",
    price: "49 DT",
    period: "/month",
    description: "For users who want the full PixRoom+ experience with private rooms and AI features.",
    features: [
      "Everything in Standard User",
      "Private and public rooms",
      "Unlimited room creation",
      "AI assistant access",
      "AI can create rooms, invite friends, update room details, and guide you",
      "Advanced privacy controls",
      "Better guest and invitation management",
      "Priority experience",
      "Best for weddings, birthdays, family events, and recurring events",
    ],
    ctaLabel: "Go Premium",
    plan: "premium",
    featured: true,
  },
  {
    name: "Photographer Pro",
    badge: "For professionals",
    price: "99 DT",
    period: "/month",
    description: "For photographers who want visibility, clients, and professional event management.",
    features: [
      "Professional photographer profile",
      "Portfolio showcase",
      "Add specialties, city, prices, and packages",
      "Receive booking requests from users",
      "Manage client event rooms",
      "Get discovered in the marketplace",
      "Build trust with a professional profile",
      "Access to premium room tools",
      "Better visibility inside PixRoom+",
      "Ideal for studios, freelancers, and event photographers",
    ],
    ctaLabel: "Join as Photographer",
    plan: "photographer",
  },
];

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
  ["Premium", "AI + private rooms + advanced controls"],
  ["Photographer", "Marketplace + bookings + client management"],
];
