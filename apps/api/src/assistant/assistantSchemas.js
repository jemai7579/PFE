export const actions = {
  OUT_OF_SCOPE: "OUT_OF_SCOPE",
  CREATE_ROOM: "CREATE_ROOM",
  CREATE_ROOM_AND_INVITE_FRIENDS: "CREATE_ROOM_AND_INVITE_FRIENDS",
  UPDATE_ROOM: "UPDATE_ROOM",
  DELETE_ROOM: "DELETE_ROOM",
  LIST_ROOMS: "LIST_ROOMS",
  SHOW_ROOM_DETAILS: "SHOW_ROOM_DETAILS",
  INVITE_FRIENDS: "INVITE_FRIENDS",
  SEARCH_FRIENDS: "SEARCH_FRIENDS",
  LIST_FRIENDS: "LIST_FRIENDS",
  SEND_FRIEND_REQUEST: "SEND_FRIEND_REQUEST",
  ACCEPT_FRIEND_REQUEST: "ACCEPT_FRIEND_REQUEST",
  REJECT_FRIEND_REQUEST: "REJECT_FRIEND_REQUEST",
  SHOW_PHOTOS: "SHOW_PHOTOS",
  DELETE_MY_PHOTO: "DELETE_MY_PHOTO",
  DOWNLOAD_ROOM_PHOTOS: "DOWNLOAD_ROOM_PHOTOS",
  COMMENT_ON_PHOTO: "COMMENT_ON_PHOTO",
  SEARCH_PHOTOGRAPHERS: "SEARCH_PHOTOGRAPHERS",
  SUGGEST_PHOTOGRAPHERS: "SUGGEST_PHOTOGRAPHERS",
  SHOW_PHOTOGRAPHER_PROFILE: "SHOW_PHOTOGRAPHER_PROFILE",
  SAVE_PHOTOGRAPHER: "SAVE_PHOTOGRAPHER",
  SKIP_PHOTOGRAPHER: "SKIP_PHOTOGRAPHER",
  SEND_BOOKING_REQUEST: "SEND_BOOKING_REQUEST",
  LIST_BOOKING_REQUESTS: "LIST_BOOKING_REQUESTS",
  LIST_BOOKINGS: "LIST_BOOKING_REQUESTS",
  UPDATE_BOOKING_REQUEST: "UPDATE_BOOKING_REQUEST",
  SHOW_DASHBOARD: "SHOW_DASHBOARD",
  OPEN_SECURITY_SETTINGS: "OPEN_SECURITY_SETTINGS",
  OPEN_CHANGE_PASSWORD_MODAL: "OPEN_CHANGE_PASSWORD_MODAL",
  OPEN_ENABLE_2FA_MODAL: "OPEN_ENABLE_2FA_MODAL",
  OPEN_DISABLE_2FA_MODAL: "OPEN_DISABLE_2FA_MODAL",
  LIST_ACTIVE_SESSIONS: "LIST_ACTIVE_SESSIONS",
  REVOKE_SESSION: "REVOKE_SESSION",
  SHOW_NOTIFICATIONS: "SHOW_NOTIFICATIONS",
  SHOW_CURRENT_PLAN: "SHOW_CURRENT_PLAN",
  EXPLAIN_PREMIUM_FEATURES: "EXPLAIN_PREMIUM_FEATURES",
  GUIDE_USER: "GUIDE_USER",
  CLEAR_CONVERSATION: "CLEAR_CONVERSATION",
  EXPLAIN_CAPABILITIES: "EXPLAIN_CAPABILITIES",
};

export const temporaryValueTerms = [
  "pass",
  "skip",
  "passe",
  "n'importe quoi",
  "n importe quoi",
  "just continue",
  "continue",
  "met n'importe quoi",
  "met n importe quoi",
  "use default",
  "use defaults",
  "use temporary value",
  "use temporary values",
];

export const confirmationTerms = [
  "yes",
  "y",
  "confirm",
  "confirmed",
  "ok",
  "okay",
  "sure",
  "oui",
  "ey",
  "go",
  "create it",
  "do it",
];

export const cancellationTerms = ["no", "cancel", "stop", "nevermind", "non", "annuler", "forget it"];

function normalizeIntentMessage(message = "") {
  return message
    .trim()
    .toLowerCase()
    .replace(/[’`´]/g, "'")
    .replace(/'/g, " ")
    .replace(/[.!?]+$/g, "")
    .replace(/\s+/g, " ");
}

export function isTemporaryValueMessage(message = "") {
  const normalized = normalizeIntentMessage(message);
  return temporaryValueTerms.includes(normalized);
}

export function isConfirmationMessage(message = "") {
  const normalized = normalizeIntentMessage(message);
  return confirmationTerms.includes(normalized);
}

export function isCancellationMessage(message = "") {
  const normalized = normalizeIntentMessage(message);
  return cancellationTerms.includes(normalized);
}

export const assistantActionSchemas = {
  [actions.CREATE_ROOM]: {
    requiredFields: ["room.name"],
    optionalFields: ["room.description", "room.date", "room.time", "room.eventDate", "room.eventTime", "room.privacy"],
  },
  [actions.CREATE_ROOM_AND_INVITE_FRIENDS]: {
    requiredFields: ["room.name", "friends"],
    optionalFields: ["room.description", "room.date", "room.time", "room.eventDate", "room.eventTime", "room.privacy"],
  },
  [actions.UPDATE_ROOM]: {
    requiredFields: ["roomRef"],
    optionalFields: ["room.name", "room.description", "room.date", "room.time", "room.privacy"],
  },
  [actions.DELETE_ROOM]: {
    requiredFields: ["roomRef"],
    optionalFields: [],
  },
  [actions.SHOW_ROOM_DETAILS]: {
    requiredFields: ["roomRef"],
    optionalFields: [],
  },
  [actions.INVITE_FRIENDS]: {
    requiredFields: ["roomRef", "friends"],
    optionalFields: [],
  },
  [actions.SEARCH_FRIENDS]: {
    requiredFields: ["query"],
    optionalFields: [],
  },
  [actions.SEND_FRIEND_REQUEST]: {
    requiredFields: ["friend"],
    optionalFields: [],
  },
  [actions.ACCEPT_FRIEND_REQUEST]: {
    requiredFields: ["friendRequest"],
    optionalFields: [],
  },
  [actions.REJECT_FRIEND_REQUEST]: {
    requiredFields: ["friendRequest"],
    optionalFields: [],
  },
  [actions.SHOW_PHOTOS]: {
    requiredFields: ["roomRef"],
    optionalFields: [],
  },
  [actions.DELETE_MY_PHOTO]: {
    requiredFields: ["roomRef", "photoRef"],
    optionalFields: [],
  },
  [actions.DOWNLOAD_ROOM_PHOTOS]: {
    requiredFields: ["roomRef"],
    optionalFields: ["photoRefs"],
  },
  [actions.COMMENT_ON_PHOTO]: {
    requiredFields: ["roomRef", "message"],
    optionalFields: ["photoRef"],
  },
  [actions.SEARCH_PHOTOGRAPHERS]: {
    requiredFields: [],
    optionalFields: ["query.location", "query.eventType", "query.budget"],
  },
  [actions.SUGGEST_PHOTOGRAPHERS]: {
    requiredFields: [],
    optionalFields: ["query.location", "query.eventType", "query.budget"],
  },
  [actions.SHOW_PHOTOGRAPHER_PROFILE]: {
    requiredFields: ["photographer"],
    optionalFields: [],
  },
  [actions.SAVE_PHOTOGRAPHER]: {
    requiredFields: ["photographer"],
    optionalFields: [],
  },
  [actions.SKIP_PHOTOGRAPHER]: {
    requiredFields: ["photographer"],
    optionalFields: [],
  },
  [actions.SEND_BOOKING_REQUEST]: {
    requiredFields: ["photographer", "booking.eventType"],
    optionalFields: ["booking.eventDate", "booking.location", "booking.message"],
  },
  [actions.LIST_BOOKING_REQUESTS]: {
    requiredFields: [],
    optionalFields: [],
  },
  [actions.UPDATE_BOOKING_REQUEST]: {
    requiredFields: ["bookingRequest", "status"],
    optionalFields: [],
  },
  [actions.OPEN_SECURITY_SETTINGS]: {
    requiredFields: [],
    optionalFields: [],
  },
  [actions.OPEN_CHANGE_PASSWORD_MODAL]: {
    requiredFields: [],
    optionalFields: [],
  },
  [actions.OPEN_ENABLE_2FA_MODAL]: {
    requiredFields: [],
    optionalFields: [],
  },
  [actions.OPEN_DISABLE_2FA_MODAL]: {
    requiredFields: [],
    optionalFields: [],
  },
  [actions.LIST_ACTIVE_SESSIONS]: {
    requiredFields: [],
    optionalFields: [],
  },
  [actions.REVOKE_SESSION]: {
    requiredFields: ["sessionRef"],
    optionalFields: [],
  },
};

export function getPathValue(source, path) {
  return path.split(".").reduce((value, key) => {
    if (value === undefined || value === null) {
      return undefined;
    }

    return value[key];
  }, source);
}

export function findMissingRequiredFields(actionName, data = {}) {
  const schema = assistantActionSchemas[actionName];

  if (!schema) {
    return [];
  }

  return schema.requiredFields.filter((field) => {
    const value = getPathValue(data, field);

    if (Array.isArray(value)) {
      return value.length === 0;
    }

    return value === undefined || value === null || String(value).trim() === "";
  });
}
