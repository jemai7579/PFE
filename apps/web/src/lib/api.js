const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";
const API_ORIGIN = API_BASE_URL.replace(/\/api$/, "");

export function getAssetUrl(path) {
  if (!path) {
    return "";
  }

  if (path.startsWith("http")) {
    return path;
  }

  return `${API_ORIGIN}${path}`;
}

async function request(path, options = {}) {
  const {
    token,
    body,
    headers = {},
    isFormData = false,
    ...rest
  } = options;

  const finalHeaders = new Headers(headers);

  if (token) {
    finalHeaders.set("Authorization", `Bearer ${token}`);
  }

  if (!isFormData) {
    finalHeaders.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
    body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const rawMessage = data.message || "Something went wrong.";
    const friendlyMessage =
      response.status === 401 && ["Unauthorized", "Authentication required.", "Invalid or expired session."].includes(rawMessage)
        ? "Please sign in again to continue."
        : response.status === 403 && rawMessage === "Forbidden"
          ? "You do not have permission to do this action."
          : response.status === 429 && /rate limit exceeded|too many requests from this ip/i.test(rawMessage)
            ? "Please wait a moment before trying again."
            : rawMessage;

    throw new Error(friendlyMessage);
  }

  return data;
}

function getDownloadFilename(response, fallbackName) {
  const disposition = response.headers.get("Content-Disposition") || "";
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);

  if (utf8Match?.[1]) {
    return decodeURIComponent(utf8Match[1]);
  }

  const plainMatch = disposition.match(/filename="?([^"]+)"?/i);
  return plainMatch?.[1] || fallbackName;
}

export async function downloadFromApi(path, { fallbackName, token } = {}) {
  const headers = new Headers();

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method: "GET",
    headers,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Download failed.");
  }

  const blob = await response.blob();
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = blobUrl;
  link.download = getDownloadFilename(response, fallbackName || "download");
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export async function fetchProtectedPhoto(photoId, token) {
  const response = await fetch(`${API_BASE_URL}/rooms/photos/${photoId}/content`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!response.ok) {
    throw new Error("Photo preview is unavailable.");
  }

  return response.blob();
}

function buildQuery(params = {}) {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === "") {
      return;
    }

    searchParams.set(key, value);
  });

  const query = searchParams.toString();
  return query ? `?${query}` : "";
}

export const api = {
  adminAuth: {
    login(payload) {
      return request("/admin/auth/login", { method: "POST", body: payload });
    },
    me(token) {
      return request("/admin/auth/me", { token });
    },
  },
  auth: {
    register(payload) {
      return request("/auth/register", { method: "POST", body: payload });
    },
    login(payload) {
      return request("/auth/login", { method: "POST", body: payload });
    },
    me(token) {
      return request("/auth/me", { token });
    },
  },
  rooms: {
    dashboard(token) {
      return request("/rooms/dashboard", { token });
    },
    list(token) {
      return request("/rooms", { token });
    },
    create(token, payload) {
      return request("/rooms", { method: "POST", token, body: payload });
    },
    get(token, roomId) {
      return request(`/rooms/${roomId}`, { token });
    },
    listInvitations(token) {
      return request("/rooms/invitations/mine", { token });
    },
    listRoomInvitations(token, roomId) {
      return request(`/rooms/${roomId}/invitations`, { token });
    },
    inviteFriend(token, roomId, inviteeId) {
      return request(`/rooms/${roomId}/invitations`, {
        method: "POST",
        token,
        body: { inviteeId },
      });
    },
    invitePhotographer(token, roomId, photographerId) {
      return request(`/rooms/${roomId}/invite-photographer`, {
        method: "POST",
        token,
        body: { photographerId },
      });
    },
    acceptInvitation(token, invitationId) {
      return request(`/rooms/invitations/${invitationId}/accept`, { method: "POST", token });
    },
    rejectInvitation(token, invitationId) {
      return request(`/rooms/invitations/${invitationId}/reject`, { method: "POST", token });
    },
    join(token, code) {
      return request("/rooms/join", { method: "POST", token, body: { code } });
    },
    upload(token, roomId, file) {
      const formData = new FormData();
      formData.append("photo", file);
      return request(`/rooms/${roomId}/uploads`, {
        method: "POST",
        token,
        body: formData,
        isFormData: true,
      });
    },
    addComment(token, roomId, message) {
      return request(`/rooms/${roomId}/comments`, {
        method: "POST",
        token,
        body: { message },
      });
    },
    downloadPhoto(token, photoId, fallbackName) {
      return downloadFromApi(`/rooms/photos/${photoId}/download`, {
        token,
        fallbackName,
      });
    },
    downloadRoomPhotos(token, roomId, options = {}) {
      const query = buildQuery({
        photoIds: options.photoIds?.length ? options.photoIds.join(",") : undefined,
      });

      return downloadFromApi(`/rooms/${roomId}/download${query}`, {
        token,
        fallbackName: options.fallbackName || "pixroom-room-photos.zip",
      });
    },
  },
  users: {
    updateProfile(token, payload) {
      return request("/users/profile", { method: "PATCH", token, body: payload });
    },
  },
  security: {
    changePassword(token, payload) {
      return request("/security/change-password", { method: "POST", token, body: payload });
    },
    setupTwoFactor(token, payload) {
      return request("/security/2fa/setup", { method: "POST", token, body: payload });
    },
    verifyTwoFactor(token, payload) {
      return request("/security/2fa/verify", { method: "POST", token, body: payload });
    },
    disableTwoFactor(token, payload) {
      return request("/security/2fa/disable", { method: "POST", token, body: payload });
    },
    listSessions(token) {
      return request("/security/sessions", { token });
    },
    revokeSession(token, sessionId) {
      return request(`/security/sessions/${sessionId}`, { method: "DELETE", token });
    },
  },
  social: {
    searchUsers(token, query) {
      return request(`/social/users/search${buildQuery({ q: query })}`, { token });
    },
    overview(token) {
      return request("/social/friendships", { token });
    },
    sendFriendRequest(token, receiverId) {
      return request("/social/friend-requests", {
        method: "POST",
        token,
        body: { receiverId },
      });
    },
    acceptFriendRequest(token, requestId) {
      return request(`/social/friend-requests/${requestId}/accept`, { method: "POST", token });
    },
    rejectFriendRequest(token, requestId) {
      return request(`/social/friend-requests/${requestId}/reject`, { method: "POST", token });
    },
    cancelFriendRequest(token, requestId) {
      return request(`/social/friend-requests/${requestId}/cancel`, { method: "POST", token });
    },
  },
  accountType: {
    summary(token) {
      return request("/account-type/summary", { token });
    },
    myRequest(token) {
      return request("/account-type/my-request", { token });
    },
    request(token, requestedType, reason = "") {
      return request("/account-type/request", { method: "POST", token, body: { requestedType, reason } });
    },
  },
  admin: {
    overview(token) {
      return request("/admin/stats", { token });
    },
    listAccountTypeRequests(token, status = "pending") {
      return request(`/admin/account-type-requests${buildQuery({ status })}`, { token });
    },
    approveAccountTypeRequest(token, requestId, adminNote = "") {
      return request(`/admin/account-type-requests/${requestId}/approve`, {
        method: "PATCH",
        token,
        body: { adminNote },
      });
    },
    rejectAccountTypeRequest(token, requestId, adminNote = "") {
      return request(`/admin/account-type-requests/${requestId}/reject`, {
        method: "PATCH",
        token,
        body: { adminNote },
      });
    },
    listUsers(token, filters = {}) {
      return request(`/admin/users${buildQuery(filters)}`, { token });
    },
    getUser(token, userId) {
      return request(`/admin/users/${userId}`, { token });
    },
    updateUser(token, userId, payload) {
      return request(`/admin/users/${userId}`, { method: "PATCH", token, body: payload });
    },
    blockUser(token, userId, reason = "") {
      return request(`/admin/users/${userId}/block`, { method: "PATCH", token, body: { reason } });
    },
    unblockUser(token, userId) {
      return request(`/admin/users/${userId}/unblock`, { method: "PATCH", token });
    },
    updateSubscription(token, userId, payload) {
      return request(`/admin/users/${userId}/plan`, { method: "PATCH", token, body: payload });
    },
    addDays(token, userId, days) {
      return request(`/admin/users/${userId}/grant-days`, { method: "PATCH", token, body: { days } });
    },
    deleteUser(token, userId) {
      return request(`/admin/users/${userId}`, { method: "DELETE", token });
    },
    listRooms(token, filters = {}) {
      return request(`/admin/rooms${buildQuery(filters)}`, { token });
    },
    updateRoom(token, roomId, payload) {
      return request(`/admin/rooms/${roomId}`, { method: "PATCH", token, body: payload });
    },
    deleteRoom(token, roomId) {
      return request(`/admin/rooms/${roomId}`, { method: "DELETE", token });
    },
    listUploads(token, filters = {}) {
      return request(`/admin/uploads${buildQuery(filters)}`, { token });
    },
    deleteUpload(token, photoId) {
      return request(`/admin/uploads/${photoId}`, { method: "DELETE", token });
    },
    listPhotographers(token, filters = {}) {
      return request(`/admin/photographers${buildQuery(filters)}`, { token });
    },
    updatePhotographer(token, photographerId, payload) {
      return request(`/admin/photographers/${photographerId}`, { method: "PATCH", token, body: payload });
    },
    listBookingRequests(token, filters = {}) {
      return request(`/admin/bookings${buildQuery(filters)}`, { token });
    },
    updateBookingStatus(token, requestId, status) {
      return request(`/admin/bookings/${requestId}/status`, { method: "PATCH", token, body: { status } });
    },
    deleteBookingRequest(token, requestId) {
      return request(`/admin/bookings/${requestId}`, { method: "DELETE", token });
    },
    listSubscriptionRequests(token, filters = {}) {
      return request(`/admin/subscriptions${buildQuery(filters)}`, { token });
    },
    approveSubscriptionRequest(token, requestId, adminNote = "") {
      return request(`/admin/subscriptions/${requestId}/approve`, { method: "PATCH", token, body: { adminNote } });
    },
    rejectSubscriptionRequest(token, requestId, adminNote = "") {
      return request(`/admin/subscriptions/${requestId}/reject`, { method: "PATCH", token, body: { adminNote } });
    },
    listSupportRequests(token, filters = {}) {
      return request(`/admin/support-tickets${buildQuery(filters)}`, { token });
    },
    updateSupportRequest(token, requestId, payload) {
      return request(`/admin/support-tickets/${requestId}/status`, { method: "PATCH", token, body: payload });
    },
    aiSummary(token) {
      return request("/admin/ai/settings", { token });
    },
    aiUsage(token, filters = {}) {
      return request(`/admin/ai/logs${buildQuery(filters)}`, { token });
    },
    updateAiSettings(token, payload) {
      return request("/admin/ai/settings", { method: "PATCH", token, body: payload });
    },
    getSettings(token) {
      return request("/admin/settings", { token });
    },
    updateSettings(token, payload) {
      return request("/admin/settings", { method: "PATCH", token, body: payload });
    },
    auditLogs(token, filters = {}) {
      return request(`/admin/audit-logs${buildQuery(filters)}`, { token });
    },
  },
  marketplace: {
    listPhotographers(token, filters = {}) {
      return request(`/marketplace/photographers${buildQuery(filters)}`, { token });
    },
    listSaved(token) {
      return request("/marketplace/saved", { token });
    },
    listSkipped(token) {
      return request("/marketplace/skipped", { token });
    },
    listBookingRequests(token) {
      return request("/marketplace/booking-requests", { token });
    },
    updateBookingRequestStatus(token, requestId, status) {
      return request(`/marketplace/booking-requests/${requestId}/status`, {
        method: "PATCH",
        token,
        body: { status },
      });
    },
    updateInterest(token, photographerId, action) {
      return request(`/marketplace/photographers/${photographerId}/interest`, {
        method: "POST",
        token,
        body: { action },
      });
    },
    undoInterest(token, photographerId) {
      return request("/marketplace/photographers/actions/undo", {
        method: "POST",
        token,
        body: photographerId ? { photographerId } : {},
      });
    },
    resetSkipped(token) {
      return request("/marketplace/photographers/skipped/reset", {
        method: "POST",
        token,
      });
    },
    requestBooking(token, photographerId, payload) {
      return request(`/marketplace/photographers/${photographerId}/booking-requests`, {
        method: "POST",
        token,
        body: payload,
      });
    },
  },
  photographer: {
    listInvitations(token) {
      return request("/photographer/invitations", { token });
    },
  },
  invitations: {
    accept(token, invitationId) {
      return request(`/invitations/${invitationId}/accept`, { method: "POST", token });
    },
    reject(token, invitationId) {
      return request(`/invitations/${invitationId}/reject`, { method: "POST", token });
    },
  },
  assistant: {
    chat(token, payload) {
      const body = typeof payload === "string" ? { message: payload } : payload;
      return request("/assistant/chat", { method: "POST", token, body });
    },
  },
  support: {
    create(token, payload) {
      return request("/support", { method: "POST", token, body: payload });
    },
    mine(token) {
      return request("/support/my-requests", { token });
    },
  },
};
