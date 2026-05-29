import OpenAI from "openai";
import { pixroomKnowledge } from "../ai/pixroomKnowledge.js";
import { env } from "../config/env.js";
import { getPlanFeatures } from "../services/subscriptionService.js";
import { AppError } from "../utils/appError.js";
import { assistantActions } from "./assistantActions.js";
import {
  actions,
  findMissingRequiredFields,
  getPathValue,
  isCancellationMessage,
  isConfirmationMessage,
  isTemporaryValueMessage,
} from "./assistantSchemas.js";

const client = env.openAiApiKey ? new OpenAI({ apiKey: env.openAiApiKey }) : null;
const pendingActionsByUser = new Map();

function normalizeContextValue(value, fallback = "Not provided") {
  if (typeof value !== "string") {
    return fallback;
  }

  const trimmed = value.trim();
  return trimmed || fallback;
}

function buildAgentResponse({ actionName, intent, data = {}, missingFields = [], message, result = null, pendingAction = null }) {
  const action = assistantActions[actionName] || assistantActions[actions.EXPLAIN_CAPABILITIES];
  const executionData = result?.data || null;
  const refresh = result?.refresh || (result ? action.refresh || [] : []);
  const actionResult = result && Object.hasOwn(result, "result") ? result.result : result;

  return {
    intent: intent || actionName.toLowerCase(),
    action: actionName,
    executedAction: result ? actionName : null,
    actionType: action.actionType,
    requiresConfirmation: action.requiresConfirmation,
    missingFields,
    data,
    executionData,
    refresh,
    uiAction: result?.uiAction || null,
    result: actionResult,
    pendingAction,
    message,
    reply: message,
  };
}

function buildPendingAction(actionName, data, missingFields = [], status = "WAITING_FOR_CONFIRMATION") {
  return {
    action: actionName,
    intent: actionName,
    data,
    missingFields,
    status,
  };
}

function getPendingActionKey(user) {
  return user?._id?.toString?.() || user?.id?.toString?.() || user?.email || "";
}

function getStoredPendingAction(user) {
  const key = getPendingActionKey(user);
  return key ? pendingActionsByUser.get(key) || null : null;
}

function storePendingAction(user, pendingAction) {
  const key = getPendingActionKey(user);

  if (!key) {
    return;
  }

  if (pendingAction) {
    pendingActionsByUser.set(key, pendingAction);
    return;
  }

  pendingActionsByUser.delete(key);
}

function summarizeValue(value) {
  if (Array.isArray(value)) {
    return value.join(", ");
  }

  if (value && typeof value === "object") {
    return Object.entries(value)
      .filter(([, item]) => item !== undefined && item !== null && String(item).trim() !== "")
      .map(([key, item]) => `${key}: ${item}`)
      .join(", ");
  }

  return value;
}

function buildConfirmationMessage(actionName, data) {
  const room = data.room || {};

  if (actionName === actions.CREATE_ROOM || actionName === actions.CREATE_ROOM_AND_INVITE_FRIENDS) {
    const descriptionText = room.description ? ` with ${room.description === "Temporary room description" ? "temporary description" : `description '${room.description}'`}` : "";
    const dateText = room.eventDate || room.date ? ` on ${room.eventDate || room.date}` : "";
    const timeText = room.eventTime || room.time ? ` at ${room.eventTime || room.time}` : "";
    const friendText =
      actionName === actions.CREATE_ROOM_AND_INVITE_FRIENDS && Array.isArray(data.friends) && data.friends.length
        ? ` and invite ${data.friends.join(", ")}`
        : "";

    return `I will create a ${room.privacy || "private"} room called '${room.name}'${descriptionText}${dateText}${timeText}${friendText}. Do you confirm?`;
  }

  if (actionName === actions.UPDATE_ROOM) {
    if (room.name) {
      return `I will rename the room '${data.roomRef}' to '${room.name}'. Do you confirm?`;
    }

    if (room.privacy || room.visibility) {
      return `I will make the room '${data.roomRef}' ${room.privacy || room.visibility}. Do you confirm?`;
    }

    if (room.description) {
      return `I will update the description of room '${data.roomRef}'. Do you confirm?`;
    }

    if (room.date || room.eventDate) {
      return `I will change the date of room '${data.roomRef}' to '${room.date || room.eventDate}'. Do you confirm?`;
    }
  }

  if (actionName === actions.INVITE_FRIENDS) {
    const friends = Array.isArray(data.friends) ? data.friends.join(", ") : data.friends;
    return `I will invite ${friends} to room '${data.roomRef}'. Do you confirm?`;
  }

  if (actionName === actions.OPEN_ENABLE_2FA_MODAL) {
    return "I will open the secure two-factor authentication setup for your account. Do you confirm?";
  }

  if (actionName === actions.OPEN_DISABLE_2FA_MODAL) {
    return "I will open the secure form to disable two-factor authentication for your account. Do you confirm?";
  }

  if (actionName === actions.REVOKE_SESSION) {
    return `I will revoke the session '${data.sessionRef}'. Do you confirm?`;
  }

  const readableAction = actionName
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/^./, (char) => char.toUpperCase());
  const summary = Object.entries(data || {})
    .filter(([, value]) => value !== undefined && value !== null && String(summarizeValue(value)).trim() !== "")
    .map(([key, value]) => `${key}: ${summarizeValue(value)}`)
    .join("; ");

  return summary
    ? `I will ${readableAction.toLowerCase()} with ${summary}. Do you confirm?`
    : `I will ${readableAction.toLowerCase()}. Do you confirm?`;
}

function buildTemporaryConfirmationMessage(actionName, data) {
  if (actionName === actions.CREATE_ROOM || actionName === actions.CREATE_ROOM_AND_INVITE_FRIENDS) {
    return `Okay, I will use temporary values. ${buildConfirmationMessage(actionName, data)}`;
  }

  return buildConfirmationMessage(actionName, data);
}

function parseJson(content) {
  try {
    return JSON.parse(content);
  } catch {
    return null;
  }
}

function normalizeActionName(value) {
  const actionName = String(value || "").trim().toUpperCase();
  return assistantActions[actionName] ? actionName : actions.EXPLAIN_CAPABILITIES;
}

function cleanExtractedValue(value = "") {
  return String(value)
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\s+/g, " ");
}

function cleanRoomName(value = "") {
  return cleanExtractedValue(value)
    .replace(/^(?:bro\s+|please\s+|pls\s+|no,?\s*)/i, "")
    .replace(/^(?:the\s+)?name\s+of\s+(?:the\s+)?room\s*(?::|is)?\s*/i, "")
    .replace(/^(?:i\s+want\s+)?(?:the\s+)?room\s+name\s*(?::|is)?\s*/i, "")
    .replace(/^(?:the\s+)?name\s*(?::|is)?\s*/i, "")
    .replace(/^(?:called|named|call\s+it|change\s+it\s+to)\s+/i, "")
    .replace(/^["']|["']$/g, "")
    .trim();
}

function cleanRoomRef(value = "") {
  return cleanExtractedValue(value)
    .replace(/^(?:the\s+)?room\s+/i, "")
    .replace(/^name\s+/i, "")
    .replace(/\s+name$/i, "");
}

function extractCurrentRoomRef(currentPage) {
  const match = normalizeContextValue(currentPage, "").match(/\/app\/rooms\/([^/?#]+)/i);
  const roomRef = match?.[1] ? decodeURIComponent(match[1]) : "";

  return roomRef && roomRef !== "new" ? roomRef : "";
}

function extractRoomName(message) {
  const correctionName = extractRoomNameCorrection(message);

  if (correctionName) {
    return correctionName;
  }

  const explicitMatch = message.match(
    /(?:called|named)\s+["']?(.+?)(?=\s+(?:and|with|on|at|for|invite|description|private|public)\b|[.?!]|$)/i,
  );

  if (explicitMatch?.[1]) {
    return cleanRoomName(explicitMatch[1]);
  }

  const roomMatch = message.match(
    /\broom\s+["']?(.+?)(?=\s+(?:and|with|on|at|for|invite|description|private|public)\b|[.?!]|$)/i,
  );
  const candidate = cleanRoomName(roomMatch?.[1] || "");
  const invalidCandidates = ["", "a", "an", "the", "called", "named", "for me", "for us", "me", "us"];

  return invalidCandidates.includes(candidate.toLowerCase()) ? "" : candidate;
}

function extractRoomNameCorrection(message) {
  const patterns = [
    /\b(?:the\s+)?name\s+of\s+(?:the\s+)?room\s+is\s+["']?(.+?)(?:[.?!]|$)/i,
    /\b(?:the\s+)?room\s+name\s*(?::|is)?\s*["']?(.+?)(?:[.?!]|$)/i,
    /\bname\s*(?::|is)\s*["']?(.+?)(?:[.?!]|$)/i,
    /\bi\s+want\s+(?:the\s+)?room\s+name\s*(?::|is)?\s*["']?(.+?)(?:[.?!]|$)/i,
    /\bchange\s+it\s+to\s+["']?(.+?)(?:[.?!]|$)/i,
    /\bno,?\s+call\s+it\s+["']?(.+?)(?:[.?!]|$)/i,
    /\bcall\s+it\s+["']?(.+?)(?:[.?!]|$)/i,
  ];

  for (const pattern of patterns) {
    const match = message.match(pattern);
    const candidate = cleanRoomName(match?.[1] || "");

    if (candidate) {
      return candidate;
    }
  }

  return "";
}

function extractFriendNames(message) {
  const match = message.match(
    /\binvite\s+(?:a\s+)?(?:friend\s+)?(?:called\s+|named\s+)?["']?(.+?)(?=\s+(?:to|with|on|at|for)\s+(?:this|the|my|a|an)?\s*(?:room|event)\b|[.?!]|$)/i,
  );
  const candidate = cleanExtractedValue(match?.[1] || "").replace(/^(?:friend|called|named)\s+/i, "");

  if (!candidate || /^my friends?$/i.test(candidate) || /^friends?$/i.test(candidate)) {
    return [];
  }

  return candidate
    .split(/\s*,\s*|\s+and\s+/i)
    .map(cleanExtractedValue)
    .filter(Boolean);
}

function extractEventType(message) {
  const knownType = message.match(/\b(birthday|wedding|engagement|graduation|conference|party|family|corporate)\b/i);

  if (knownType?.[1]) {
    return knownType[1].toLowerCase();
  }

  const match = message.match(/\bfor\s+(?:a\s+|an\s+|the\s+)?([a-z][a-z\s-]+?)(?:\s+(?:photographer|photoshoot|booking)|[.?!]|$)/i);
  const candidate = cleanExtractedValue(match?.[1] || "");

  return ["me", "us", "myself", "ourselves"].includes(candidate.toLowerCase()) ? "" : candidate;
}

function extractDescription(message) {
  const match = message.match(/\b(?:description|about|described as)\s*(?::|is)?\s+["']?(.+?)(?:[.?!]|$)/i);
  return cleanExtractedValue(match?.[1] || "");
}

function extractDateValue(message) {
  if (/\btomorrow\b/i.test(message)) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().slice(0, 10);
  }

  const match = message.match(/\b(?:to|on)\s+(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})\b/i);
  return cleanExtractedValue(match?.[1] || "");
}

function getSecurityActionPlan(message) {
  const text = message.toLowerCase();

  if (text.includes("password") && (text.includes("change") || text.includes("update") || text.includes("modify"))) {
    return { action: actions.OPEN_CHANGE_PASSWORD_MODAL, data: {} };
  }

  if (
    (text.includes("2fa") || text.includes("two-factor") || text.includes("two factor") || text.includes("double authentication")) &&
    (text.includes("enable") || text.includes("activate") || text.includes("secure"))
  ) {
    return { action: actions.OPEN_ENABLE_2FA_MODAL, data: {} };
  }

  if (
    (text.includes("2fa") || text.includes("two-factor") || text.includes("two factor") || text.includes("double authentication")) &&
    (text.includes("disable") || text.includes("turn off") || text.includes("remove"))
  ) {
    return { action: actions.OPEN_DISABLE_2FA_MODAL, data: {} };
  }

  if (text.includes("active sessions") || text.includes("logged in") || text.includes("connected devices")) {
    return { action: actions.LIST_ACTIVE_SESSIONS, data: {} };
  }

  if ((text.includes("logout") || text.includes("disconnect") || text.includes("remove")) && (text.includes("session") || text.includes("device") || text.includes("iphone") || text.includes("windows"))) {
    return { action: actions.REVOKE_SESSION, data: { sessionRef: "" } };
  }

  if (text.includes("security") && (text.includes("open") || text.includes("go to") || text.includes("show"))) {
    return { action: actions.OPEN_SECURITY_SETTINGS, data: {} };
  }

  if (/(password|otp|recovery code|secret)\s*[:=]/i.test(message)) {
    return { action: actions.OPEN_SECURITY_SETTINGS, data: {} };
  }

  return null;
}

function extractUpdatePlan(message, currentPage) {
  const currentRoomRef = extractCurrentRoomRef(currentPage);
  const renameMatch =
    message.match(/\b(?:change|rename|update)\s+(?:the\s+)?(?:room\s+)?(.+?)\s+(?:name\s+)?to\s+["']?(.+?)(?:[.?!]|$)/i) ||
    message.match(/\b(?:change|rename|update)\s+(?:the\s+)?name\s+to\s+["']?(.+?)(?:[.?!]|$)/i);

  if (renameMatch) {
    const hasImplicitRoom = renameMatch.length === 2;
    const explicitRoomRef = hasImplicitRoom ? currentRoomRef : cleanRoomRef(renameMatch[1]);

    return {
      action: actions.UPDATE_ROOM,
      data: {
        roomRef: /^(?:this|current)$/i.test(explicitRoomRef) ? currentRoomRef : explicitRoomRef,
        room: { name: cleanExtractedValue(renameMatch[hasImplicitRoom ? 1 : 2]) },
      },
    };
  }

  const privacyMatch = message.match(/\bmake\s+(.+?)\s+(private|public)\b/i);

  if (privacyMatch) {
    const ref = cleanExtractedValue(privacyMatch[1]);
    return {
      action: actions.UPDATE_ROOM,
      data: {
        roomRef: /^(?:this|current|the room)$/i.test(ref) ? currentRoomRef : ref,
        room: { privacy: privacyMatch[2].toLowerCase() },
      },
    };
  }

  const descriptionMatch = message.match(
    /\b(?:update|change|set|add)\s+(?:the\s+)?description\s+(?:of|for)\s+(.+?)(?:\s+to\s+(.+?))?(?:[.?!]|$)/i,
  );

  if (descriptionMatch) {
    return {
      action: actions.UPDATE_ROOM,
      data: {
        roomRef: cleanRoomRef(descriptionMatch[1]),
        room: { description: cleanExtractedValue(descriptionMatch[2] || "") },
      },
    };
  }

  const dateMatch = message.match(/\b(?:change|update)\s+(?:the\s+)?date\s+of\s+(.+?)\s+to\s+(.+?)(?:[.?!]|$)/i);

  if (dateMatch) {
    return {
      action: actions.UPDATE_ROOM,
      data: {
        roomRef: cleanExtractedValue(dateMatch[1]),
        room: { date: extractDateValue(dateMatch[2]) || cleanExtractedValue(dateMatch[2]) },
      },
    };
  }

  return null;
}

function mergeRoomDefaultsForConfirmation(actionName, data = {}) {
  if (actionName !== actions.CREATE_ROOM && actionName !== actions.CREATE_ROOM_AND_INVITE_FRIENDS) {
    return data;
  }

  return {
    ...data,
    room: {
      ...(data.room || {}),
      privacy: data.room?.privacy || "public",
      eventDate: data.room?.eventDate || data.room?.date || null,
      eventTime: data.room?.eventTime || data.room?.time || null,
    },
  };
}

function getScopedIntentPlan(message, currentPage) {
  const text = message.toLowerCase().trim();
  const currentRoomRef = extractCurrentRoomRef(currentPage);
  const hasPlatformSubject =
    /\b(pixroom|room|rooms|photo|photos|gallery|invite|invitation|friend|photographer|booking|profile|account|premium|standard|security|setting|upload|download|dashboard|plan)\b/i.test(
      text,
    );

  if (/^(hi|hello|hey|help|what can you do)\??$/i.test(text)) {
    return { intent: "help_about_platform", action: actions.EXPLAIN_CAPABILITIES, data: {} };
  }

  if (/\b(capital of|python|javascript|write (?:me )?code|programming|solve|equation|history|recipe|weather|business advice)\b/i.test(text)) {
    return { intent: "out_of_scope", action: actions.OUT_OF_SCOPE, data: {} };
  }

  if (!hasPlatformSubject) {
    return { intent: "out_of_scope", action: actions.OUT_OF_SCOPE, data: {} };
  }

  if (/\b(how do i|how can i|where can i)\b/.test(text) && /\b(create|start)\b/.test(text) && /\broom\b/.test(text)) {
    return { intent: "help_about_platform", action: actions.GUIDE_USER, data: { topic: "create_room" } };
  }

  if (/\b(how do i|how can i|where can i)\b/.test(text) && /\binvite\b/.test(text)) {
    return { intent: "help_about_platform", action: actions.GUIDE_USER, data: { topic: "invite_friends" } };
  }

  if (/\b(create|make|start|new)\b/.test(text) && /\broom\b/.test(text)) {
    const friends = extractFriendNames(message);
    const privacy = /\bprivate\b/.test(text) ? "private" : /\bpublic\b/.test(text) ? "public" : "public";
    return {
      intent: "create_room",
      action: friends.length ? actions.CREATE_ROOM_AND_INVITE_FRIENDS : actions.CREATE_ROOM,
      data: {
        room: {
          name: extractRoomName(message),
          privacy,
          eventType: extractEventType(message),
          description: extractDescription(message),
        },
        ...(friends.length ? { friends } : {}),
      },
    };
  }

  if (/\b(show|list|view)\b/.test(text) && /\b(my\s+)?rooms?\b/.test(text)) {
    return { intent: "help_about_platform", action: actions.LIST_ROOMS, data: {} };
  }

  if (/\b(delete|remove)\b/.test(text) && /\broom\b/.test(text)) {
    return { intent: "delete_room", action: actions.DELETE_ROOM, data: { roomRef: currentRoomRef } };
  }

  if (/\b(make|change|update|rename)\b/.test(text) && /\b(room|private|public)\b/.test(text)) {
    const update = extractUpdatePlan(message, currentPage);
    if (update) {
      return { intent: "update_room", ...update };
    }
  }

  if (/\binvite\b/.test(text) && /\b(friend|friends)\b/.test(text)) {
    return {
      intent: "invite_friends",
      action: actions.INVITE_FRIENDS,
      data: { roomRef: currentRoomRef, friends: extractFriendNames(message) },
    };
  }

  if (/\b(show|list|view)\b/.test(text) && /\b(my\s+)?friends?\b/.test(text)) {
    return { intent: "help_about_platform", action: actions.LIST_FRIENDS, data: {} };
  }

  if (/\bjoin\b/.test(text) && /\broom\b/.test(text)) {
    return { intent: "join_room", action: actions.GUIDE_USER, data: { topic: "join_room" } };
  }

  if (/\bupload\b/.test(text) && /\b(photo|photos)\b/.test(text)) {
    return { intent: "upload_photo_help", action: actions.GUIDE_USER, data: { topic: "upload_photo" } };
  }

  if (/\bdownload\b/.test(text) && /\b(photo|photos|all|gallery)\b/.test(text)) {
    return { intent: "download_photo_help", action: actions.GUIDE_USER, data: { topic: "download_photo" } };
  }

  if (/\b(find|search|show|recommend)\b/.test(text) && /\bphotographer/.test(text)) {
    const location = message.match(/\bin\s+([a-z\s-]+?)(?:[.?!]|$)/i)?.[1]?.trim();
    return {
      intent: "find_photographer",
      action: actions.SEARCH_PHOTOGRAPHERS,
      data: { query: { ...(location ? { location } : {}), eventType: extractEventType(message) } },
    };
  }

  if (/\b(book|booking request)\b/.test(text) && /\bphotographer/.test(text)) {
    return {
      intent: "create_booking_request",
      action: actions.SEND_BOOKING_REQUEST,
      data: { photographer: "", booking: { eventType: extractEventType(message), eventDate: extractDateValue(message) } },
    };
  }

  if (/\b(accept|reject|refuse|complete|cancel)\b/.test(text) && /\bbooking/.test(text)) {
    const status = /\baccept/.test(text)
      ? "accepted"
      : /\bcomplete/.test(text)
        ? "completed"
        : /\b(cancel|reject|refuse)/.test(text)
          ? "rejected"
          : "";
    return { intent: "manage_booking", action: actions.UPDATE_BOOKING_REQUEST, data: { bookingRequest: "", status } };
  }

  if (/\b(profile|account settings?)\b/.test(text)) {
    return { intent: "account_settings_help", action: actions.GUIDE_USER, data: { topic: "account_settings" } };
  }

  if (/\b(account type|premium|standard|plan)\b/.test(text)) {
    return { intent: "billing_or_plan_help", action: actions.SHOW_CURRENT_PLAN, data: {} };
  }

  return { intent: "unknown_pixroom_request", action: actions.GUIDE_USER, data: {} };
}

function enrichActionPlan({ plan, message, currentPage }) {
  const text = message.toLowerCase();
  const updatePlan = extractUpdatePlan(message, currentPage);
  const securityPlan = getSecurityActionPlan(message);

  if (securityPlan) {
    return securityPlan;
  }

  if (updatePlan) {
    return updatePlan;
  }

  if (text.includes("photographer") && (text.includes("suggest") || text.includes("choose") || text.includes("recommend") || text.includes("help me"))) {
    return { action: actions.SUGGEST_PHOTOGRAPHERS, data: { query: { eventType: extractEventType(message) } } };
  }

  const actionName = normalizeActionName(plan.action);
  const data = { ...(plan.data || {}) };

  if (actionName === actions.CREATE_ROOM || actionName === actions.CREATE_ROOM_AND_INVITE_FRIENDS) {
    const roomName = extractRoomName(message);
    const friends = extractFriendNames(message);
    const nextAction = friends.length ? actions.CREATE_ROOM_AND_INVITE_FRIENDS : actionName;

    return {
      intent: plan.intent,
      action: nextAction,
      data: mergeRoomDefaultsForConfirmation(nextAction, {
        ...data,
        room: {
          ...(data.room || {}),
          ...(roomName ? { name: roomName } : {}),
        },
        ...(friends.length ? { friends } : {}),
      }),
    };
  }

  if (actionName === actions.INVITE_FRIENDS && extractCurrentRoomRef(currentPage)) {
    return {
      intent: plan.intent,
      action: actionName,
      data: {
        ...data,
        roomRef: data.roomRef || extractCurrentRoomRef(currentPage),
        friends: data.friends?.length ? data.friends : extractFriendNames(message),
      },
    };
  }

  if (actionName === actions.UPDATE_ROOM && !data.roomRef && extractCurrentRoomRef(currentPage)) {
    return {
      intent: plan.intent,
      action: actionName,
      data: {
        ...data,
        roomRef: extractCurrentRoomRef(currentPage),
      },
    };
  }

  return { intent: plan.intent, action: actionName, data };
}

function fallbackPlan(message) {
  const text = message.toLowerCase();
  const securityPlan = getSecurityActionPlan(message);

  if (securityPlan) {
    return securityPlan;
  }

  if (text.includes("clear") || text.includes("new conversation")) {
    return { action: actions.CLEAR_CONVERSATION, data: {} };
  }

  if (text.includes("photographer") && (text.includes("choose") || text.includes("suggest") || text.includes("recommend") || text.includes("help me"))) {
    return { action: actions.SUGGEST_PHOTOGRAPHERS, data: { query: { eventType: extractEventType(message) } } };
  }

  if (text.includes("what can") || text.includes("can you do") || (text.includes("help") && !text.includes("photographer"))) {
    return { action: actions.EXPLAIN_CAPABILITIES, data: {} };
  }

  if (text.includes("dashboard")) {
    return { action: actions.SHOW_DASHBOARD, data: {} };
  }

  if (text.includes("notification")) {
    return { action: actions.SHOW_NOTIFICATIONS, data: {} };
  }

  if (text.includes("plan") || text.includes("subscription")) {
    return { action: actions.SHOW_CURRENT_PLAN, data: {} };
  }

  if (text.includes("premium")) {
    return { action: actions.EXPLAIN_PREMIUM_FEATURES, data: {} };
  }

  if (text.includes("room")) {
    if (text.includes("delete") || text.includes("remove")) {
      return { action: actions.DELETE_ROOM, data: {} };
    }

    if (text.includes("show") || text.includes("list") || text.includes("my rooms")) {
      return { action: actions.LIST_ROOMS, data: {} };
    }

    if (text.includes("create")) {
      if (text.includes("invite")) {
        return { action: actions.CREATE_ROOM_AND_INVITE_FRIENDS, data: { room: {}, friends: extractFriendNames(message) } };
      }

      return { action: actions.CREATE_ROOM, data: { room: {} } };
    }
  }

  if (text.includes("friend")) {
    if (text.includes("invite")) {
      return { action: actions.INVITE_FRIENDS, data: {} };
    }

    if (text.includes("show") || text.includes("list") || text.includes("my friends")) {
      return { action: actions.LIST_FRIENDS, data: {} };
    }

    if (text.includes("search")) {
      return { action: actions.SEARCH_FRIENDS, data: { query: message.replace(/search/i, "").replace(/friends?/i, "").trim() } };
    }
  }

  if (text.includes("photographer")) {
    if (text.includes("booking") || text.includes("request")) {
      return { action: actions.LIST_BOOKING_REQUESTS, data: {} };
    }

    return { action: actions.SEARCH_PHOTOGRAPHERS, data: { query: {} } };
  }

  return { intent: "out_of_scope", action: actions.OUT_OF_SCOPE, data: {} };
}

const safeDefaultFields = new Set([
  "room.name",
  "room.description",
  "room.privacy",
  "room.eventDate",
  "room.eventTime",
  "room.date",
  "room.time",
]);

function splitMissingFields(missingFields) {
  return {
    safeMissingFields: missingFields.filter((field) => safeDefaultFields.has(field)),
    strictMissingFields: missingFields.filter((field) => !safeDefaultFields.has(field)),
  };
}

function fillSafeDefaults(actionName, data = {}) {
  if (actionName !== actions.CREATE_ROOM && actionName !== actions.CREATE_ROOM_AND_INVITE_FRIENDS) {
    return data;
  }

  const nextData = {
    ...data,
    room: {
      ...(data.room || {}),
    },
  };

  if (!nextData.room.name) {
    nextData.room.name = `Untitled Room ${new Date().toLocaleDateString("fr-FR")}`;
  }

  if (!nextData.room.description) {
    nextData.room.description = "Temporary room description";
  }

  if (!nextData.room.privacy) {
    nextData.room.privacy = "public";
  }

  if (!nextData.room.eventDate) {
    nextData.room.eventDate = null;
  }

  if (!nextData.room.eventTime) {
    nextData.room.eventTime = null;
  }

  return nextData;
}

function applyMissingFieldAnswer(actionName, data = {}, missingFields = [], message = "") {
  const answer = cleanRoomName(message);

  if (!answer) {
    return data;
  }

  const nextData = {
    ...data,
    room: data.room ? { ...data.room } : data.room,
  };

  if (
    (actionName === actions.CREATE_ROOM || actionName === actions.CREATE_ROOM_AND_INVITE_FRIENDS) &&
    missingFields.includes("room.name") &&
    !missingFields.includes("friends")
  ) {
    nextData.room = {
      ...(nextData.room || {}),
      name: answer,
    };
  }

  if (actionName === actions.CREATE_ROOM_AND_INVITE_FRIENDS && missingFields.includes("friends")) {
    nextData.friends = [answer];
  }

  return nextData;
}

function applyPendingConfirmationCorrection(actionName, data = {}, message = "") {
  if (actionName !== actions.CREATE_ROOM && actionName !== actions.CREATE_ROOM_AND_INVITE_FRIENDS) {
    return null;
  }

  const roomName = extractRoomNameCorrection(message);

  if (!roomName) {
    return null;
  }

  return mergeRoomDefaultsForConfirmation(actionName, {
    ...data,
    room: {
      ...(data.room || {}),
      name: roomName,
    },
  });
}

function getStrictMissingMessage(missingFields) {
  if (missingFields.includes("friends")) {
    return "Which friends do you want to invite? I cannot choose friends automatically.";
  }

  if (missingFields.includes("roomRef")) {
    return "Which room do you mean? I cannot choose or modify a room automatically.";
  }

  if (missingFields.includes("photographer")) {
    return "Which photographer do you mean? I cannot choose a photographer automatically.";
  }

  if (missingFields.includes("photoRef")) {
    return "Which photo do you mean? I cannot choose or modify a photo automatically.";
  }

  if (missingFields.includes("sessionRef")) {
    return "Which session do you want to revoke? I cannot choose a device automatically.";
  }

  return `Some information is still required and I cannot invent it safely. Missing: ${missingFields.join(", ")}.`;
}

function findActionSpecificMissingFields(actionName, data) {
  if (actionName === actions.UPDATE_ROOM) {
    const hasUpdate = ["room.name", "room.description", "room.date", "room.eventDate", "room.time", "room.privacy", "room.visibility"].some(
      (field) => {
        const value = getPathValue(data, field);
        return value !== undefined && value !== null && String(value).trim() !== "";
      },
    );

    return hasUpdate ? [] : ["room.name or room.description or room.date or room.privacy"];
  }

  return [];
}

async function extractActionPlan({ message, currentPage, user }) {
  if (!client) {
    return fallbackPlan(message);
  }

  const availableActions = Object.values(actions).join(", ");
  const completion = await client.chat.completions.create({
    model: env.aiModel,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "system",
        content: `You are the PixRoom+ assistant action planner. You only process PixRoom+ platform requests.
Return only JSON with this shape:
{
  "action": "ONE_OF_THE_ALLOWED_ACTIONS",
  "data": {}
}

Allowed actions:
${availableActions}

Use OUT_OF_SCOPE for any question unrelated to PixRoom+, including general knowledge, programming, math, history, business, and casual requests unrelated to the platform.
Use only these action names. If the user only asks what you can do, use EXPLAIN_CAPABILITIES.
If the user asks about a feature that is not executable, use GUIDE_USER or EXPLAIN_CAPABILITIES.
Never invent IDs. If names, room names, photographer names, or emails are missing, leave the required field empty.
Never ask for, extract, or include passwords, OTP codes, recovery codes, or secrets. Security-sensitive actions must open secure UI forms.
For optional fields, omit them if missing. If the user says pass, skip, passe, or n'importe quoi, only omit optional fields.
Map "add description to a room" and "change room privacy" to UPDATE_ROOM.
Map "create a room and invite friends" to CREATE_ROOM_AND_INVITE_FRIENDS. Put friend names or emails in data.friends.
Map "help me choose/suggest/recommend a photographer" to SUGGEST_PHOTOGRAPHERS and put the event type in data.query.eventType.
Map password changes to OPEN_CHANGE_PASSWORD_MODAL. Map enabling 2FA to OPEN_ENABLE_2FA_MODAL. Map disabling 2FA to OPEN_DISABLE_2FA_MODAL. Map active sessions to LIST_ACTIVE_SESSIONS. Map security settings navigation to OPEN_SECURITY_SETTINGS.
Map "accept/refuse booking request" to UPDATE_BOOKING_REQUEST with status accepted or rejected.
Map "show photos in a room" to SHOW_PHOTOS.
Map "comment on a photo" to COMMENT_ON_PHOTO using room-level comment if the app has no photo-specific comments.
`,
      },
      {
        role: "system",
        content: `Current page: ${normalizeContextValue(currentPage)}
User role: ${user.role}
User account type: ${getPlanFeatures(user).accountType}

PixRoom+ knowledge:
${pixroomKnowledge}`,
      },
      {
        role: "user",
        content: message.trim(),
      },
    ],
  });

  return parseJson(completion.choices[0]?.message?.content || "") || fallbackPlan(message);
}

async function answerWithKnowledge({ message, currentPage, user }) {
  if (!client) {
    return assistantActions[actions.EXPLAIN_CAPABILITIES].execute({ user, data: {} });
  }

  const completion = await client.chat.completions.create({
    model: env.aiModel,
    messages: [
      {
        role: "system",
        content: `You are the PixRoom+ Assistant. You only answer PixRoom+ platform questions.
You can help with rooms, photos, invitations, friends, photographers, bookings, settings, account types, and platform navigation.
Refuse unrelated questions using the simple PixRoom+ scope refusal message.
Use only the provided PixRoom+ knowledge and never invent unsupported features.
Answer simply and clearly.
Ask one short follow-up question when required. Respect the user's role, account type, and permissions.
Do not expose technical implementation details.`,
      },
      {
        role: "system",
        content: `Current page: ${normalizeContextValue(currentPage)}
User role: ${user.role}
User account type: ${getPlanFeatures(user).accountType}

PixRoom+ knowledge:
${pixroomKnowledge}`,
      },
      { role: "user", content: message.trim() },
    ],
  });

  return {
    message: completion.choices[0]?.message?.content || "I could not generate a reply right now.",
    result: null,
  };
}

async function executeAction({ actionName, data, req, user }) {
  const action = assistantActions[actionName];

  if (!action) {
    throw new AppError("This assistant action is not allowed.", 403);
  }

  await action.permissionCheck({ data, user });

  return action.execute({ data, req, user });
}

export async function handleAssistantMessage({ body, req, user }) {
  const { currentPage, message } = body;
  const pendingAction = body.pendingAction || getStoredPendingAction(user);

  if (!message?.trim()) {
    throw new AppError("Please enter a message.");
  }

  if (message.trim().length > 2000) {
    throw new AppError("Keep assistant messages under 2,000 characters.");
  }

  const features = getPlanFeatures(user);

  if (!features.canUseAssistant) {
    throw new AppError("PixRoom+ Assistant access is included with Premium User and Photographer account types.", 403);
  }

  const replacementPlan = pendingAction?.action ? getSecurityActionPlan(message) || getScopedIntentPlan(message, currentPage) : null;
  const replacesPendingAction =
    pendingAction?.action &&
    replacementPlan &&
    ![actions.OUT_OF_SCOPE, actions.GUIDE_USER, actions.EXPLAIN_CAPABILITIES].includes(replacementPlan.action) &&
    normalizeActionName(replacementPlan.action) !== normalizeActionName(pendingAction.action) &&
    !isConfirmationMessage(message) &&
    !isCancellationMessage(message);

  if (replacesPendingAction) {
    storePendingAction(user, null);
  }

  if (pendingAction?.action && pendingAction?.data && !replacesPendingAction) {
    const pendingActionName = normalizeActionName(pendingAction.action);

    if (isCancellationMessage(message)) {
      storePendingAction(user, null);

      return buildAgentResponse({
        actionName: pendingActionName,
        data: pendingAction.data,
        message: "No problem. I cancelled that pending action.",
      });
    }

    if (pendingAction.status === "WAITING_FOR_MISSING_FIELDS" && isTemporaryValueMessage(message)) {
      const currentMissingFields = [
        ...findMissingRequiredFields(pendingActionName, pendingAction.data),
        ...findActionSpecificMissingFields(pendingActionName, pendingAction.data),
      ];
      const { strictMissingFields } = splitMissingFields(currentMissingFields);

      if (strictMissingFields.length) {
        const nextPendingAction = buildPendingAction(
          pendingActionName,
          pendingAction.data,
          currentMissingFields,
          "WAITING_FOR_MISSING_FIELDS",
        );
        storePendingAction(user, nextPendingAction);

        return buildAgentResponse({
          actionName: pendingActionName,
          data: pendingAction.data,
          missingFields: currentMissingFields,
          pendingAction: nextPendingAction,
          message: getStrictMissingMessage(strictMissingFields),
        });
      }

      const dataWithDefaults = fillSafeDefaults(pendingActionName, pendingAction.data);
      await assistantActions[pendingActionName].permissionCheck({ data: dataWithDefaults, user });
      const nextPendingAction = buildPendingAction(pendingActionName, dataWithDefaults);
      storePendingAction(user, nextPendingAction);

      return buildAgentResponse({
        actionName: pendingActionName,
        data: dataWithDefaults,
        pendingAction: nextPendingAction,
        message: buildTemporaryConfirmationMessage(pendingActionName, dataWithDefaults),
      });
    }

    if (pendingAction.status === "WAITING_FOR_MISSING_FIELDS") {
      const currentMissingFields = [
        ...findMissingRequiredFields(pendingActionName, pendingAction.data),
        ...findActionSpecificMissingFields(pendingActionName, pendingAction.data),
      ];
      const updatedData = applyMissingFieldAnswer(pendingActionName, pendingAction.data, currentMissingFields, message);
      const updatedMissingFields = [
        ...findMissingRequiredFields(pendingActionName, updatedData),
        ...findActionSpecificMissingFields(pendingActionName, updatedData),
      ];

      if (updatedData !== pendingAction.data && updatedMissingFields.length < currentMissingFields.length) {
        if (updatedMissingFields.length) {
          const nextPendingAction = buildPendingAction(
            pendingActionName,
            updatedData,
            updatedMissingFields,
            "WAITING_FOR_MISSING_FIELDS",
          );
          storePendingAction(user, nextPendingAction);

          return buildAgentResponse({
            actionName: pendingActionName,
            data: updatedData,
            missingFields: updatedMissingFields,
            pendingAction: nextPendingAction,
            message: `Thanks. I still need: ${updatedMissingFields.join(", ")}. You can provide it, or say 'pass' and I will use temporary values when possible.`,
          });
        }

        const dataWithDefaults = mergeRoomDefaultsForConfirmation(pendingActionName, updatedData);
        await assistantActions[pendingActionName].permissionCheck({ data: dataWithDefaults, user });
        const nextPendingAction = buildPendingAction(pendingActionName, dataWithDefaults);
        storePendingAction(user, nextPendingAction);

        return buildAgentResponse({
          actionName: pendingActionName,
          data: dataWithDefaults,
          pendingAction: nextPendingAction,
          message: buildConfirmationMessage(pendingActionName, dataWithDefaults),
        });
      }
    }

    if (pendingAction.status === "WAITING_FOR_CONFIRMATION") {
      const correctedData = applyPendingConfirmationCorrection(pendingActionName, pendingAction.data, message);

      if (correctedData) {
        await assistantActions[pendingActionName].permissionCheck({ data: correctedData, user });
        const nextPendingAction = buildPendingAction(pendingActionName, correctedData);
        storePendingAction(user, nextPendingAction);

        return buildAgentResponse({
          actionName: pendingActionName,
          data: correctedData,
          pendingAction: nextPendingAction,
          message: `Got it. I updated the room name to "${correctedData.room.name}".\n${buildConfirmationMessage(pendingActionName, correctedData)}`,
        });
      }
    }

    if (isConfirmationMessage(message)) {
      const result = await executeAction({ actionName: pendingActionName, data: pendingAction.data, req, user });
      storePendingAction(user, null);

      return buildAgentResponse({
        actionName: pendingActionName,
        data: pendingAction.data,
        message: result.message,
        result,
      });
    }

    storePendingAction(user, null);
  }

  const extractedPlan =
    getSecurityActionPlan(message) ||
    getScopedIntentPlan(message, currentPage) ||
    (await extractActionPlan({ message, currentPage, user }));
  const plan = enrichActionPlan({ plan: extractedPlan, message, currentPage });
  const actionName = normalizeActionName(plan.action);
  const intent = plan.intent;
  const data = plan.data || {};
  const action = assistantActions[actionName];

  if (!action) {
    throw new AppError("This assistant action is not allowed.", 403);
  }

  if (actionName === actions.EXPLAIN_CAPABILITIES && intent !== "help_about_platform") {
    const result = await answerWithKnowledge({ message, currentPage, user });

    return buildAgentResponse({
      actionName,
      intent,
      data,
      message: result.message,
      result: result.result,
    });
  }

  const missingFields = [
    ...findMissingRequiredFields(actionName, data),
    ...findActionSpecificMissingFields(actionName, data),
  ];

  if (missingFields.length) {
    const { strictMissingFields } = splitMissingFields(missingFields);
    const messageText =
      isTemporaryValueMessage(message) && strictMissingFields.length
        ? getStrictMissingMessage(strictMissingFields)
        : (actionName === actions.CREATE_ROOM || actionName === actions.CREATE_ROOM_AND_INVITE_FRIENDS) &&
            missingFields.includes("room.name")
          ? `Sure. What name do you want for this ${data.room?.eventType || "event"} room?`
          : `I need one more detail: ${getStrictMissingMessage(missingFields)}`;
    const nextPendingAction = buildPendingAction(actionName, data, missingFields, "WAITING_FOR_MISSING_FIELDS");
    storePendingAction(user, nextPendingAction);

    return buildAgentResponse({
      actionName,
      intent,
      data,
      missingFields,
      pendingAction: nextPendingAction,
      message: messageText,
    });
  }

  await action.permissionCheck({ data, user });

  if (action.requiresConfirmation) {
    const nextPendingAction = buildPendingAction(actionName, data);
    storePendingAction(user, nextPendingAction);

    return buildAgentResponse({
      actionName,
      intent,
      data,
      pendingAction: nextPendingAction,
      message: buildConfirmationMessage(actionName, data),
    });
  }

  const result = await executeAction({ actionName, data, req, user });
  storePendingAction(user, null);

  return buildAgentResponse({
    actionName,
    intent,
    data,
    message: result.message,
    result,
  });
}
