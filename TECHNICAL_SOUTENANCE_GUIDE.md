# PixRoom+ Technical Soutenance Guide

This guide is written to help you explain the project orally. It is based on the real source code in `apps/api` and `apps/web`. I ignored `node_modules`, generated builds, uploads, and `.git`.

## 1. Global Architecture

### Simple oral explanation

PixRoom+ is a MERN-style full-stack web application. The frontend is a React/Vite single-page application, the backend is an Express API, and MongoDB is used through Mongoose models. Users authenticate with JWT tokens. Rooms contain members, uploads, comments, and invitations. Premium and Photographer access is controlled by `accountType` and admin approval.

### Frontend stack

- React 19 in `apps/web`
- Vite in `apps/web/vite.config.js`
- React Router in `apps/web/src/routes/AppRouter.jsx`
- Tailwind CSS/global CSS in `apps/web/src/styles/global.css`
- API wrapper in `apps/web/src/lib/api.js`
- Context auth state in `apps/web/src/contexts/AuthContext.jsx` and `apps/web/src/contexts/AdminAuthContext.jsx`

### Backend stack

- Node.js with Express 5 in `apps/api/src/app.js`
- MongoDB with Mongoose in `apps/api/src/config/db.js`
- JWT authentication with `jsonwebtoken`
- Password hashing with `bcryptjs`
- Image upload with `multer`
- ZIP download with `archiver`
- AI assistant with `openai`
- Security headers with `helmet`
- CORS configured in `apps/api/src/app.js`

### Database

MongoDB stores:

- Users and photographer profiles: `apps/api/src/models/User.js`
- Rooms, uploads, and comments: `apps/api/src/models/Room.js`
- Friendships: `apps/api/src/models/Friendship.js`
- Room invitations: `apps/api/src/models/RoomInvitation.js`
- Photographer marketplace actions: `apps/api/src/models/PhotographerInterest.js`
- Booking requests: `apps/api/src/models/BookingRequest.js`
- Account type requests: `apps/api/src/models/AccountTypeRequest.js`
- Support tickets: `apps/api/src/models/SupportRequest.js`
- Platform settings: `apps/api/src/models/PlatformSettings.js`
- AI usage logs: `apps/api/src/models/AiUsageLog.js`
- Admin audit logs: `apps/api/src/models/AdminAuditLog.js`

### Authentication

Authentication is JWT-based:

- Login/register returns a token using `signToken()` in `apps/api/src/utils/auth.js`.
- The token contains `{ userId }` and expires in 7 days.
- Protected routes use `requireAuth` in `apps/api/src/middleware/authMiddleware.js`.
- Admin-only routes add `requireAdmin`.
- The frontend stores normal tokens through `apps/web/src/lib/auth.js` and admin tokens through `apps/web/src/lib/adminAuth.js`.

### Upload system

Image upload is local filesystem storage:

- Route setup: `apps/api/src/routes/roomRoutes.js`
- Storage: `multer.diskStorage`
- Destination: `env.uploadDir` from `apps/api/src/config/env.js`
- File name: random UUID plus original extension
- Allowed MIME types: JPEG, PNG, WebP, GIF
- Max size: 10 MB in route code
- Metadata is embedded inside the `uploads` array of the `Room` model
- Actual files are stored locally, not in cloud storage

### AI assistant system

The assistant is implemented.

- Entry route: `POST /api/assistant/chat`
- Controller: `askAssistant` in `apps/api/src/controllers/assistantController.js`
- Core planner/flow: `handleAssistantMessage` in `apps/api/src/assistant/assistant.service.js`
- Executable actions: `assistantActions` in `apps/api/src/assistant/assistantActions.js`
- Action schema: `apps/api/src/assistant/assistantSchemas.js`
- Knowledge base: `apps/api/src/ai/pixroomKnowledge.js`
- Usage tracking: `AiUsageLog`
- Access: only approved Premium and Photographer accounts can use it

The assistant detects actions, asks for missing fields, stores pending actions in memory, asks for confirmation for dangerous mutations, then executes allowed actions.

### Folder structure

```text
apps/
  api/
    src/
      app.js                 Express app setup
      server.js              Starts server and database
      config/                env and MongoDB connection
      routes/                API route definitions
      controllers/           Business logic per route group
      models/                Mongoose schemas
      middleware/            auth, error handling, rate limiting
      assistant/             AI planner, actions, schemas
      services/              subscription/account feature logic
      utils/                 shared helpers
  web/
    src/
      routes/                React Router config and route guards
      pages/                 Public, app, demo, admin pages
      layouts/               Shared page layouts
      components/            Reusable UI components
      contexts/              Auth/admin/demo providers
      hooks/                 Context hooks
      lib/                   API client, auth storage, data helpers
```

### Request flow

1. User interacts with a React page, for example `RoomDetailsPage`.
2. The page calls an API function from `apps/web/src/lib/api.js`.
3. The API client adds `Authorization: Bearer <token>` when needed.
4. Express receives the request in `apps/api/src/routes/...`.
5. `requireAuth` validates JWT and loads the user.
6. The controller validates input and permissions.
7. The controller uses Mongoose models to read/write MongoDB.
8. The response JSON is returned to frontend state.

## 2. Complete Backend Route Map

Base URL is `/api`. `GET /` outside `/api` returns API name/version.

| Method | URL | Route file | Controller | Middleware | Models used | Access | Purpose |
|---|---|---|---|---|---|---|---|
| GET | `/health` | `routes/index.js` | inline | none | none | visitor | Health check |
| POST | `/auth/register` | `authRoutes.js` | `register` | none | `User`, `AccountTypeRequest`, `PlatformSettings` | visitor | Create user, hash password, optionally create pending premium/photographer request |
| POST | `/auth/login` | `authRoutes.js` | `login` | login lock helpers | `User` | visitor | Verify password/2FA and return JWT |
| GET | `/auth/me` | `authRoutes.js` | `getMe` | `requireAuth` | `User` | authenticated | Return current user |
| PATCH | `/users/profile` | `userRoutes.js` | `updateProfile` | `requireAuth` | `User` | authenticated | Update name and photographer profile fields |
| GET | `/social/users/search?q=` | `socialRoutes.js` | `searchUsers` | `requireAuth` | `User`, `Friendship` | authenticated | Search users and include friendship status |
| GET | `/social/friendships` | `socialRoutes.js` | `getFriendshipsOverview` | `requireAuth` | `Friendship` | authenticated | Return friends, pending received/sent, history |
| POST | `/social/friend-requests` | `socialRoutes.js` | `sendFriendRequest` | `requireAuth` | `Friendship`, `User` | authenticated | Send or reopen friend request |
| POST | `/social/friend-requests/:requestId/accept` | `socialRoutes.js` | `acceptFriendRequest` | `requireAuth` | `Friendship` | receiver | Accept friend request |
| POST | `/social/friend-requests/:requestId/reject` | `socialRoutes.js` | `rejectFriendRequest` | `requireAuth` | `Friendship` | receiver | Reject friend request |
| POST | `/social/friend-requests/:requestId/cancel` | `socialRoutes.js` | `cancelFriendRequest` | `requireAuth` | `Friendship` | requester | Cancel own pending request |
| POST | `/support` | `supportRoutes.js` | `createSupportRequest` | `requireAuth` | `SupportRequest` | authenticated | Create support ticket |
| GET | `/support/my-requests` | `supportRoutes.js` | `listMySupportRequests` | `requireAuth` | `SupportRequest` | authenticated | List own support tickets |
| GET | `/rooms/dashboard` | `roomRoutes.js` | `getDashboard` | `requireAuth` | `Room`, `User`, `Friendship`, `RoomInvitation` | authenticated | Dashboard summary |
| GET | `/rooms` | `roomRoutes.js` | `listRooms` | `requireAuth` | `Room` | authenticated | List owned/admin/member rooms |
| POST | `/rooms` | `roomRoutes.js` | `createRoom` | `requireAuth` | `Room` | authenticated, plan-limited | Create public/private room |
| POST | `/rooms/join` | `roomRoutes.js` | `joinRoomByCode` | `requireAuth` | `Room` | authenticated | Join room with code |
| GET | `/rooms/invitations/mine` | `roomRoutes.js` | `getMyRoomInvitations` | `requireAuth` | `RoomInvitation` | authenticated | List sent/received room invitations |
| POST | `/rooms/invitations/:invitationId/accept` | `roomRoutes.js` | `acceptRoomInvitation` | `requireAuth` | `RoomInvitation`, `Room` | invitee | Accept room invitation and become member |
| POST | `/rooms/invitations/:invitationId/reject` | `roomRoutes.js` | `rejectRoomInvitation` | `requireAuth` | `RoomInvitation` | invitee | Reject room invitation |
| GET | `/rooms/photos/:photoId/content` | `roomRoutes.js` | `getPhotoContent` | `requireAuth` | `Room` | room access | Protected image preview |
| GET | `/rooms/photos/:photoId/download` | `roomRoutes.js` | `downloadPhoto` | `requireAuth` | `Room` | room access | Download one photo |
| POST | `/rooms/:roomId/invitations` | `roomRoutes.js` | `inviteFriendToRoom` | `requireAuth` | `Room`, `Friendship`, `RoomInvitation`, `User` | room owner/admin | Invite accepted friend |
| POST | `/rooms/:roomId/invite-photographer` | `roomRoutes.js` | `invitePhotographerToRoom` | `requireAuth` | `Room`, `RoomInvitation`, `User` | room owner | Invite photographer account |
| GET | `/rooms/:roomId/invitations` | `roomRoutes.js` | `getRoomInvitations` | `requireAuth` | `RoomInvitation` | room owner/admin | List invitations for a room |
| GET | `/rooms/:roomId/download?photoIds=` | `roomRoutes.js` | `downloadRoomPhotos` | `requireAuth` | `Room` | room access | Download all or selected photos as ZIP |
| GET | `/rooms/:roomId` | `roomRoutes.js` | `getRoom` | `requireAuth` | `Room` | room access | Room details |
| POST | `/rooms/:roomId/uploads` | `roomRoutes.js` | `uploadPhoto` | `requireAuth`, `requireRoomAccess`, `multer` | `Room` | room access | Upload one image |
| POST | `/rooms/:roomId/comments` | `roomRoutes.js` | `addComment` | `requireAuth` | `Room` | room access | Add room-level comment |
| GET | `/photographer/invitations` | `photographerRoutes.js` | `getPhotographerInvitations` | `requireAuth` | `RoomInvitation` | photographer account | Photographer room invitations |
| POST | `/invitations/:invitationId/accept` | `invitationRoutes.js` | `acceptRoomInvitation` | `requireAuth` | `RoomInvitation`, `Room` | invitee | Alias for room invitation accept |
| POST | `/invitations/:invitationId/reject` | `invitationRoutes.js` | `rejectRoomInvitation` | `requireAuth` | `RoomInvitation` | invitee | Alias for room invitation reject |
| GET | `/billing/summary` | `billingRoutes.js` | `getBillingSummary` | `requireAuth` | `AccountTypeRequest` | authenticated | Account type summary |
| POST | `/billing/select-plan` | `billingRoutes.js` | `selectPlan` | `requireAuth` | none | authenticated | Legacy endpoint; refuses direct plan change |
| GET | `/account-type/summary` | `accountTypeRoutes.js` | `getAccountTypeSummary` | `requireAuth` | `AccountTypeRequest` | authenticated | Account type/features/request |
| GET | `/account-type/my-request` | `accountTypeRoutes.js` | `getMyAccountTypeRequest` | `requireAuth` | `AccountTypeRequest` | authenticated | Latest access request |
| POST | `/account-type/request` | `accountTypeRoutes.js` | `requestAccountTypeChange` | `requireAuth` | `AccountTypeRequest` | authenticated | Request premium/photographer approval |
| POST | `/account-type/select` | `accountTypeRoutes.js` | `selectAccountType` | `requireAuth` | none | authenticated | Legacy endpoint; refuses direct account type grant |
| GET | `/marketplace/photographers` | `marketplaceRoutes.js` | `listPhotographers` | `requireAuth` | `User`, `PhotographerInterest` | authenticated | List/filter photographers |
| GET | `/marketplace/saved` | `marketplaceRoutes.js` | `listSavedPhotographers` | `requireAuth` | `PhotographerInterest` | authenticated | Saved/liked photographers |
| GET | `/marketplace/skipped` | `marketplaceRoutes.js` | `listSkippedPhotographers` | `requireAuth` | `PhotographerInterest` | authenticated | Skipped photographers |
| GET | `/marketplace/booking-requests` | `marketplaceRoutes.js` | `listMyBookingRequests` | `requireAuth` | `BookingRequest` | client/photographer | List related bookings |
| PATCH | `/marketplace/booking-requests/:requestId/status` | `marketplaceRoutes.js` | `updateBookingRequestStatus` | `requireAuth` | `BookingRequest` | assigned photographer | Accept/reject/complete booking |
| POST | `/marketplace/photographers/actions/undo` | `marketplaceRoutes.js` | `undoPhotographerInterest` | `requireAuth` | `PhotographerInterest` | authenticated | Undo latest/selected marketplace action |
| POST | `/marketplace/photographers/skipped/reset` | `marketplaceRoutes.js` | `resetSkippedPhotographers` | `requireAuth` | `PhotographerInterest` | authenticated | Remove all skipped actions |
| POST | `/marketplace/photographers/:photographerId/interest` | `marketplaceRoutes.js` | `savePhotographerInterest` | `requireAuth` | `PhotographerInterest`, `User` | authenticated | Mark liked/skipped/saved |
| POST | `/marketplace/photographers/:photographerId/booking-requests` | `marketplaceRoutes.js` | `createBookingRequest` | `requireAuth` | `BookingRequest`, `User` | authenticated | Send booking request |
| POST | `/security/change-password` | `securityRoutes.js` | `changePassword` | `requireAuth` | `User` | authenticated | Change password |
| POST | `/security/2fa/setup` | `securityRoutes.js` | `setupTwoFactor` | `requireAuth` | `User` | authenticated | Start TOTP setup |
| POST | `/security/2fa/verify` | `securityRoutes.js` | `verifyTwoFactor` | `requireAuth` | `User` | authenticated | Enable TOTP after code check |
| POST | `/security/2fa/disable` | `securityRoutes.js` | `disableTwoFactor` | `requireAuth` | `User` | authenticated | Disable TOTP |
| GET | `/security/sessions` | `securityRoutes.js` | `listSessions` | `requireAuth` | none | authenticated | Returns current JWT-derived session only |
| DELETE | `/security/sessions/:sessionId` | `securityRoutes.js` | `revokeSession` | `requireAuth` | none | authenticated | Placeholder revocation response; no session store |
| POST | `/assistant/chat` | `assistantRoutes.js` | `askAssistant` | `requireAuth`, `assistantLimiter` | `AiUsageLog`, `PlatformSettings`, `AccountTypeRequest`, action models | premium/photographer | AI chat/action endpoint |

### Admin routes

All admin routes except `/admin/auth/login` use `requireAuth` and `requireAdmin`. They are implemented in `apps/api/src/routes/adminRoutes.js` and `apps/api/src/controllers/adminController.js`.

| Method | URL | Controller | Purpose |
|---|---|---|---|
| POST | `/admin/auth/login` | `loginAdmin` | Admin login with password and optional 2FA |
| GET | `/admin/auth/me` | `getAdminMe` | Current admin |
| GET | `/admin/overview`, `/admin/stats` | `getAdminOverview` | Platform statistics and recent records |
| GET | `/admin/users` | `listAdminUsers` | Filter/paginate users |
| GET | `/admin/users/:userId` | `getAdminUser` | User detail and stats |
| PATCH | `/admin/users/:userId` | `updateAdminUser` | Update name, role, account type, subscription status |
| PATCH | `/admin/users/:userId/block` | `blockAdminUser` | Block user |
| PATCH | `/admin/users/:userId/unblock` | `unblockAdminUser` | Unblock user |
| PATCH | `/admin/users/:userId/subscription`, `/admin/users/:userId/plan` | `updateAdminUserSubscription` | Change account type/status |
| POST/PATCH | `/admin/users/:userId/add-days`, `/admin/users/:userId/grant-days` | `addAdminUserDays` | Add trial days |
| DELETE | `/admin/users/:userId` | `deleteAdminUser` | Soft-delete user |
| GET | `/admin/rooms` | `listAdminRooms` | List/filter rooms |
| GET | `/admin/rooms/:roomId` | `getAdminRoom` | Room detail |
| PATCH | `/admin/rooms/:roomId` | `updateAdminRoom` | Update room title/description/visibility |
| DELETE | `/admin/rooms/:roomId` | `deleteAdminRoom` | Delete room and local uploads |
| GET | `/admin/uploads` | `listAdminUploads` | Flatten room uploads |
| DELETE | `/admin/uploads/:photoId` | `deleteAdminUpload` | Remove upload metadata and file |
| GET | `/admin/photographers` | `listAdminPhotographers` | List users with photographer account |
| GET | `/admin/photographers/:userId` | `getAdminPhotographer` | Alias of user detail |
| PATCH | `/admin/photographers/:id` | `updateAdminPhotographer` | Update photographer profile |
| PATCH | `/admin/photographers/:userId/verify` | `verifyAdminPhotographer` | Grant photographer account |
| PATCH | `/admin/photographers/:userId/block` | `blockAdminUser` | Block photographer |
| GET | `/admin/booking-requests`, `/admin/bookings` | `listAdminBookingRequests` | List bookings |
| GET | `/admin/booking-requests/:id`, `/admin/bookings/:id` | `getAdminBookingRequest` | Booking detail |
| PATCH | `/admin/booking-requests/:id/status`, `/admin/bookings/:id/status` | `updateAdminBookingRequestStatus` | Change booking status |
| DELETE | `/admin/booking-requests/:id`, `/admin/bookings/:id` | `deleteAdminBookingRequest` | Delete booking |
| GET | `/admin/subscription-requests`, `/admin/account-type-requests`, `/admin/subscriptions` | `listAdminSubscriptionRequests` | List account type requests |
| PATCH | `.../:id/approve` | `approveAdminSubscriptionRequest` | Approve premium/photographer |
| PATCH | `.../:id/reject` | `rejectAdminSubscriptionRequest` | Reject request |
| GET | `/admin/support-requests`, `/admin/support-tickets` | `listAdminSupportRequests` | List support tickets |
| GET | `/admin/support-requests/:id`, `/admin/support-tickets/:id` | `getAdminSupportRequest` | Ticket detail |
| PATCH | `/admin/support-requests/:id`, `/admin/support-tickets/:id/status` | `updateAdminSupportRequest` | Update ticket status, priority, note |
| GET | `/admin/ai/summary`, `/admin/ai/settings` | `getAdminAiSummary` | AI config and usage summary |
| GET | `/admin/ai/usage`, `/admin/ai/logs` | `listAdminAiUsage` | AI usage logs |
| PATCH | `/admin/ai/settings` | `updateAdminAiSettings` | Change assistant limits/enabled flag |
| GET | `/admin/settings` | `getAdminSettings` | Platform settings |
| PATCH | `/admin/settings` | `updateAdminSettings` | Update platform settings |
| GET | `/admin/audit-logs` | `listAdminAuditLogs` | Admin action logs |

## 3. Models Explanation

### `apps/api/src/models/User.js`

Purpose: Stores users, admins, and photographer profiles.

Important fields:

- `name`, `email`, `passwordHash`
- `twoFactor.enabled`, `twoFactor.secret`
- `role`: `user`, `admin`, or legacy `photographer`
- `accountType`: `standard`, `premium`, `photographer`
- `subscriptionPlan`, `subscriptionStatus`, `trialEndsAt`
- `isBlocked`, `isDeleted`, audit fields
- `photographerProfile`: display name, city, phone, bio, specialties, price range, portfolio, rating, availability, packages

Relations:

- Referenced by rooms as owner/admin/member/upload author/comment author
- Referenced by friendships, room invitations, booking requests, support, account type requests, AI usage, audit logs

Example:

```json
{
  "name": "Hamza",
  "email": "hamza@example.com",
  "passwordHash": "$2a$10$...",
  "role": "user",
  "accountType": "premium",
  "subscriptionStatus": "active",
  "photographerProfile": {
    "displayName": "Hamza Studio",
    "city": "Tunis",
    "specialties": ["wedding", "birthday"],
    "isAvailable": true
  }
}
```

### `apps/api/src/models/Room.js`

Purpose: Stores photo rooms/events.

Fields:

- `title`, `description`, `eventDate`
- `visibility`: `public` or `private`
- `code`: unique join code
- `owner`, `admins`, `members`
- `uploads`: embedded `{ filename, originalName, url, uploadedBy }`
- `comments`: embedded `{ message, author }`

Relations:

- Owner/admins/members reference `User`
- Upload and comment authors reference `User`
- Invitations reference rooms

Example:

```json
{
  "title": "Wedding Party",
  "visibility": "private",
  "code": "AB12CD",
  "owner": "userId",
  "admins": [],
  "members": ["friendId"],
  "uploads": [{ "filename": "uuid.jpg", "originalName": "photo.jpg", "uploadedBy": "userId" }],
  "comments": [{ "message": "Great photo!", "author": "userId" }]
}
```

### `apps/api/src/models/Friendship.js`

Purpose: Manages friend requests and accepted friendships.

Fields: `requester`, `receiver`, `status` (`pending`, `accepted`, `rejected`, `cancelled`).

Relation: both users reference `User`.

Unique index: one friendship pair per requester/receiver order.

### `apps/api/src/models/RoomInvitation.js`

Purpose: Tracks room invitations for friends and photographers.

Fields: `room`, `inviter`, `invitee`, `status`, `respondedAt`.

Unique index: one invitation per room/invitee.

### `apps/api/src/models/BookingRequest.js`

Purpose: Client sends booking requests to photographers.

Fields: `client`, `photographer`, `eventType`, `eventDate`, `location`, `message`, `status`.

Status values: `pending`, `accepted`, `rejected`, `completed`.

### `apps/api/src/models/PhotographerInterest.js`

Purpose: Stores marketplace actions by a user on a photographer.

Fields: `user`, `photographer`, `action`.

Actions: `liked`, `skipped`, `saved`.

Unique index: one interest per user/photographer.

### `apps/api/src/models/AccountTypeRequest.js`

Purpose: Admin approval workflow for Premium and Photographer access.

Fields: `user`, `requestedType`, `currentType`, `status`, `reason`, `adminNote`, `reviewedAt`, `reviewedBy`.

Important: pending requests are unique per user.

### Other models

- `SupportRequest`: support tickets with category, subject, message, status, priority, admin note.
- `PlatformSettings`: admin-controlled registration, assistant, upload, and AI limit settings.
- `AiUsageLog`: monthly AI message/token tracking.
- `AdminAuditLog`: records admin actions with target type/id and metadata.

## 4. Feature-by-Feature Explanation

### Register

- Frontend: `apps/web/src/pages/public/RegisterPage.jsx`
- API: `api.auth.register()` -> `POST /api/auth/register`
- Backend: `register` in `apps/api/src/controllers/authController.js`
- Validation: name/email/password required, email regex, password 8-128 with letter and number, valid account type.
- Logic: checks `PlatformSettings.registrationEnabled`, prevents duplicate email, hashes password with bcrypt, creates standard account. If user requested premium/photographer, creates `AccountTypeRequest`.
- Response: token, sanitized user, message.

What to say: "Registration always creates a safe standard account first. Premium and Photographer access is not granted directly; it becomes a pending admin request."

### Login

- Frontend: `LoginPage.jsx`, `AuthContext.login`
- API: `POST /api/auth/login`
- Backend: `login`
- Logic: finds user by email, checks blocked/deleted, compares bcrypt password, applies failed login lock, checks TOTP if enabled, updates `lastLoginAt`, returns JWT.
- Response can be `{ requiresTwoFactor: true }`.

### Get current user

- API: `GET /api/auth/me`
- Middleware: `requireAuth`
- Backend: `getMe`
- Returns sanitized user with plan features.

### JWT protection

- File: `apps/api/src/middleware/authMiddleware.js`
- Reads `Authorization: Bearer token`
- Verifies using `env.jwtSecret`
- Loads user without password hash
- Rejects deleted/blocked users
- Attaches `req.user`

### Create room

- Frontend: `CreateRoomPage.jsx`
- API: `api.rooms.create(token, payload)` -> `POST /api/rooms`
- Backend: `createRoom`
- Validation: title required, max lengths, visibility `public/private`.
- Permissions: private rooms require `features.canCreatePrivateRooms`; standard users have `roomLimit` of 8/month.
- Logic: generates unique code using `generateRoomCode()`, creates `Room`.

### List rooms

- Frontend: `RoomsPage.jsx`
- API: `GET /api/rooms`
- Backend: `listRooms`
- Logic: returns rooms where user is owner, admin, or member.

### Room details

- Frontend: `RoomDetailsPage.jsx`
- API: `GET /api/rooms/:roomId`
- Backend: `getRoom`
- Permission: `ensureRoomAccess`
- Access rule: public rooms or owner/admin/member.

### Join room by code

- Frontend: `RoomsPage.jsx`
- API: `POST /api/rooms/join`
- Backend: `joinRoomByCode`
- Logic: finds code uppercased, adds user to members if not already owner/admin/member.

Important limitation: private rooms are still joinable by code because `joinRoomByCode` does not check `visibility`. Defend it as a demo implementation and say production should require invitation for private rooms.

### Room owner/admin/member logic

- Owner: `room.owner`
- Admins: `room.admins`
- Members: `room.members`
- Management access: `ensureRoomManagementAccess` allows owner/admin to invite friends.
- Owner-only access: `ensureRoomOwnerAccess` allows only owner to invite photographers.

There is a model field for admins, but no user-facing route found to promote/demote room admins.

### Invite friend to room

- Frontend: `RoomDetailsPage.jsx`, `InviteFriendsModal.jsx`
- API: `POST /api/rooms/:roomId/invitations`
- Backend: `inviteFriendToRoom`
- Permission: room owner/admin.
- Validation: invitee must exist, must be accepted friend, not already member/admin/owner.
- Model: `RoomInvitation`.

### Accept/reject room invitation

- Frontend: `DashboardPage.jsx`, `PhotographerDashboardPage.jsx`
- API: `/api/rooms/invitations/:id/accept` or `/api/invitations/:id/accept`
- Backend: `acceptRoomInvitation`, `rejectRoomInvitation`
- Permission: only invitee.
- Accept logic: status becomes accepted and user is pushed into room members.

### Invite photographer to room

- Frontend: `RoomDetailsPage.jsx`
- API: `POST /api/rooms/:roomId/invite-photographer`
- Backend: `invitePhotographerToRoom`
- Permission: owner only.
- Validation: invitee must have `accountType: "photographer"`.

### Upload photo

- Frontend: `RoomDetailsPage.handleUpload`
- API: `api.rooms.upload()` uses `FormData` field `photo`
- Backend route: `POST /api/rooms/:roomId/uploads`
- Middleware: `requireAuth`, `requireRoomAccess`, `multer.single("photo")`
- Validation: one image, max 10 MB, allowed image type/extension.
- Logic: file stored locally; upload metadata added to `Room.uploads`.

### Download one photo

- Frontend: `RoomDetailsPage.handleSingleDownload`
- API: `GET /api/rooms/photos/:photoId/download`
- Backend: `downloadPhoto`
- Permission: room access.
- Logic: validates file path stays inside upload dir and uses `res.download`.

### Download selected/all photos as ZIP

- Frontend: `RoomDetailsPage.handleBulkDownload`
- API: `GET /api/rooms/:roomId/download?photoIds=id1,id2`
- Backend: `downloadRoomPhotos`
- Library: `archiver`
- Logic: selects requested uploads or all uploads, streams ZIP.

### Comments

- Frontend: `RoomDetailsPage.handleComment`
- API: `POST /api/rooms/:roomId/comments`
- Backend: `addComment`
- Model: embedded `Room.comments`
- Validation: non-empty, max 1000 characters.
- Important: comments are room-level, not photo-specific.

### Search users and friendships

- Frontend: `FriendsPage.jsx`
- Search API: `GET /api/social/users/search?q=`
- Request API: `POST /api/social/friend-requests`
- Accept/reject/cancel APIs: social routes.
- Model: `Friendship`
- Logic: statuses are pending/accepted/rejected/cancelled; overview groups them for UI.

### Photographer marketplace

- Frontend: `MarketplacePage.jsx`
- API: `GET /api/marketplace/photographers`
- Backend: `listPhotographers`
- Model: photographers are `User` documents with `accountType: "photographer"`.
- Filters: `location`, `eventType`, `budget`, `rating`, `availability`, `excludeAction`.
- Actions: save/skip/undo/reset use `PhotographerInterest`.

### Booking request creation

- Frontend: `MarketplacePage.handleBookingSubmit`
- API: `POST /api/marketplace/photographers/:photographerId/booking-requests`
- Backend: `createBookingRequest`
- Validation: photographer exists, `eventType` required, field max lengths.
- Model: `BookingRequest`.

### Photographer booking management

- Frontend: `PhotographerRequestsPage.jsx`
- API: `PATCH /api/marketplace/booking-requests/:requestId/status`
- Backend: `updateBookingRequestStatus`
- Permission: user must have photographer tools and must be the request photographer.
- Status: `accepted`, `rejected`, `completed`.

### Photographer profile update

- Frontend pages: `PhotographerPortfolioPage.jsx`, `PhotographerAvailabilityPage.jsx`, `PhotographerServicesPage.jsx`, `SettingsPage.jsx`
- API: `PATCH /api/users/profile`
- Backend: `updateProfile`
- Permission: photographer profile fields require `getPlanFeatures(user).canUsePhotographerTools`.

### Subscription/account type logic

- Service: `apps/api/src/services/subscriptionService.js`
- Account types: `standard`, `premium`, `photographer`
- Standard: room limit 8/month, no private rooms, no assistant.
- Premium: private rooms and assistant.
- Photographer: premium features plus photographer tools and booking management.
- Direct plan selection endpoints intentionally refuse changes; admin approval is required.

### Premium/private room limitation

- Enforced in `createRoom` and assistant room creation through `ensureCanCreateRoom`.
- Private room creation requires `canCreatePrivateRooms`.
- Standard monthly limit is hardcoded in `getPlanFeatures` as 8, even though `PlatformSettings.standardRoomLimit` exists. So admin settings store a limit but the creation logic currently uses service logic.

### AI assistant

- Frontend: `AssistantPage.jsx`
- API: `POST /api/assistant/chat`
- Controller: `askAssistant`
- Flow:
  - Checks platform assistant enabled.
  - Checks account type allows assistant.
  - Checks monthly message/token limits from `PlatformSettings`.
  - Calls `handleAssistantMessage`.
  - Logs usage in `AiUsageLog`.

### AI assistant action detection

- File: `assistant.service.js`
- If OpenAI key exists, uses OpenAI JSON action planning.
- If no key exists, uses local fallback rules.
- It detects PixRoom actions such as create room, invite friends, search photographers, send booking request, security UI actions, etc.

### AI pending action flow

- Pending actions are stored in memory in `pendingActionsByUser`.
- If required fields are missing, status is `WAITING_FOR_MISSING_FIELDS`.
- If ready but confirmation is required, status is `WAITING_FOR_CONFIRMATION`.
- User can cancel with words like `cancel`, `no`, `annuler`.

Important limitation: pending actions are in memory, so they disappear if the server restarts.

### AI confirmation flow

- Mutations like creating rooms, inviting friends, deleting rooms, updating rooms, saving photographers, booking requests, 2FA modal opening, and session revocation require confirmation.
- Confirmation terms include `yes`, `confirm`, `ok`, `oui`, `do it`.

### AI permissions

- Assistant endpoint requires premium/photographer access.
- Each action also has a permission check in `assistantActions`.
- Examples:
  - `CREATE_ROOM`: checks plan/private room/room limit.
  - `INVITE_FRIENDS`: checks room manager.
  - `UPDATE_ROOM` and `DELETE_ROOM`: owner only.
  - `UPDATE_BOOKING_REQUEST`: only the photographer can manage booking.

### Security settings

Implemented:

- Change password
- TOTP setup/verify/disable
- Current session listing
- Session revocation placeholder

Not fully implemented:

- There is no persistent session table or refresh-token system.
- `revokeSession` does not invalidate JWTs server-side.

### Admin dashboard

Implemented.

- Frontend routes: `/admin/login`, `/admin/dashboard`, `/admin/users`, `/admin/rooms`, `/admin/uploads`, `/admin/photographers`, `/admin/bookings`, `/admin/subscriptions`, `/admin/support`, `/admin/ai-management`, `/admin/settings`, `/admin/audit-logs`
- Frontend file: `apps/web/src/pages/app/admin/AdminPages.jsx`
- Backend namespace: `/api/admin`
- Middleware: `requireAuth`, `requireAdmin`
- Admin can view stats, manage users, rooms, uploads, photographers, bookings, account requests, support tickets, AI settings/logs, platform settings, and audit logs.

## 5. Frontend Explanation

### Public pages

- `apps/web/src/pages/public/HomePage.jsx`: landing page.
- `LoginPage.jsx`: calls `AuthContext.login`, handles 2FA response.
- `RegisterPage.jsx`: calls `AuthContext.register`, sends name/email/password/account type and optional photographer fields.
- `DemoPage.jsx` and `pages/demo/*`: demo-only pages using mock/demo data, not core backend logic.

### App routes

Main router: `apps/web/src/routes/AppRouter.jsx`.

- `ProtectedRoute.jsx`: protects `/app`.
- `ProtectedAdminRoute.jsx`: protects `/admin`.
- `RoleRoute.jsx`: protects photographer-only app routes.
- `PublicOnlyRoute.jsx`: prevents authenticated users from visiting login/register.

### `DashboardPage.jsx`

Loads:

- `api.rooms.dashboard(token)`
- `api.rooms.listInvitations(token)`

State:

- `dashboard`, `rawRooms`, `roomInvitations`, `message`, `error`, `activeInvitationId`, `isLoading`, `dataMode`

Handlers:

- `handleInvitationAction(invitationId, action)` accepts/rejects invitations and reloads invitation state.

### `RoomsPage.jsx`

Loads:

- `api.rooms.list(token)`

State:

- `rooms`, `joinCode`, `isJoining`, `isLoading`, `error`

Handlers:

- `handleJoin` calls `api.rooms.join(token, code)` and navigates to room detail.
- Also listens for assistant refresh events.

### `CreateRoomPage.jsx`

Calls:

- `api.rooms.create(token, payload)`

State:

- `form`, `error`, `isSubmitting`, `showMoreSettings`

Handlers:

- `handleChange`
- `handleSubmit`: validates UI form, sends title/description/eventDate/visibility.

### `RoomDetailsPage.jsx`

Loads:

- `api.rooms.get(token, roomId)`
- `api.social.overview(token)`
- `api.rooms.listRoomInvitations(token, roomId)`
- `api.marketplace.listPhotographers(token, { availability: "available" })`

State:

- `room`, `roomInvitations`, `friends`, `photographers`
- upload/comment/invite/download state
- `selectedPhotoIds`, `previewPhotoId`

Handlers:

- `handleUpload` -> upload photo
- `handleComment` -> add comment
- `handleInvite` -> invite friend
- `handleInvitePhotographer` -> invite photographer
- `handleCopyCode` -> copy room code
- `handleSingleDownload`
- `handleBulkDownload`
- `handleSelectAll`, `handleClearSelection`

### `FriendsPage.jsx`

Loads:

- `api.social.overview(token)`

Calls:

- search: `api.social.searchUsers`
- send: `api.social.sendFriendRequest`
- accept/reject/cancel request APIs

State:

- `overview`, `query`, `results`, messages/errors, loading/action IDs

### `MarketplacePage.jsx`

Loads:

- `api.marketplace.listPhotographers`
- `api.marketplace.listSaved`
- `api.marketplace.listSkipped`
- `api.marketplace.listBookingRequests`

State:

- filters, photographers, saved/skipped lists, booking requests, modals/forms, loading/action states.

Handlers:

- `handleFilterChange`
- `handleInterest` for liked/saved/skipped
- `handleResetSkipped`
- `handleClearFilters`
- `handleBookingSubmit`

### Photographer pages

- `PhotographerDashboardPage.jsx`: loads rooms, booking requests, photographer invitations.
- `PhotographerRequestsPage.jsx`: lists bookings and updates status.
- `PhotographerPortfolioPage.jsx`: updates portfolio/profile fields.
- `PhotographerAvailabilityPage.jsx`: updates availability/profile preferences.
- `PhotographerServicesPage.jsx`: updates services/packages.

### `BillingPage.jsx` / Account Type

Loads:

- `api.accountType.summary(token)`

Calls:

- `api.accountType.request(token, requestedType, reason)`

Purpose:

- Shows current account type, features, pending request, and allows request submission.

### `AssistantPage.jsx`

Calls:

- `api.accountType.myRequest`
- `api.assistant.chat`

State:

- `input`, `messages`, `error`, `isSending`, `pendingAction`, `accessRequest`

Flow:

- Builds assistant payload with current page context.
- Sends message.
- Stores pending action returned by API.
- Dispatches refresh/UI actions when assistant returns them.

### `SettingsPage.jsx`

Calls:

- `api.security.listSessions`
- `api.security.changePassword`
- `api.security.setupTwoFactor`
- `api.security.verifyTwoFactor`
- `api.security.disableTwoFactor`
- `api.security.revokeSession`
- `api.users.updateProfile`

Purpose:

- Profile, preferences, photographer profile fields, security settings.

### Admin pages

File: `apps/web/src/pages/app/admin/AdminPages.jsx`

- `AdminOverviewPage`: `api.admin.overview`
- `AdminUsersPage`: list/update/block/unblock/delete users, grant days, toggle premium
- `AdminRoomsPage`: list/delete rooms
- `AdminUploadsPage`: list/delete uploads
- `AdminPhotographersPage`: list photographers
- `AdminBookingsPage`: list/update booking statuses
- `AdminSubscriptionsPage`: approve/reject subscription/account requests
- `AdminSupportPage`: update support tickets
- `AdminAiPage`: AI settings and usage logs
- `AdminSettingsPage`: platform settings
- `AdminAuditLogsPage`: audit log list

## 6. API Client Explanation

File: `apps/web/src/lib/api.js`

- Base URL: `const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:4000/api";`
- Asset origin: strips `/api` from the base URL.
- Token: `request()` adds `Authorization: Bearer ${token}` when token exists.
- JSON: if not FormData, it sets `Content-Type: application/json` and stringifies body.
- FormData: upload passes `isFormData: true`, so browser sets multipart boundary automatically.
- Errors: non-OK responses parse JSON and throw `Error(friendlyMessage)`.
- Downloads: `downloadFromApi()` fetches blob, creates object URL, clicks temporary anchor, then revokes URL.
- Protected photo preview: `fetchProtectedPhoto(photoId, token)` fetches blob with Authorization.

## 7. Permission Matrix

| Role/type | Can do | Cannot do |
|---|---|---|
| Visitor | Register, login, view public frontend pages | Access `/app`, API protected routes, admin |
| Standard user | Create public rooms, up to 8/month; join by code; upload/comment/download in accessible rooms; friends; marketplace; booking requests | Create private rooms, use assistant, photographer tools |
| Premium user | Standard features plus private rooms and AI assistant | Photographer profile tools and booking management |
| Photographer | Premium features plus marketplace profile, photographer dashboard, room invitations, booking request management | Admin dashboard unless role is admin |
| Room owner | View/manage own room, invite friends, invite photographers, upload/download/comment | Cannot manage unrelated private rooms |
| Room admin | Access room, invite friends, upload/download/comment | Cannot invite photographers; no route found to add admins |
| Room member | Access room, upload/download/comment | Cannot manage invitations |
| Global admin | Admin dashboard: users, rooms, uploads, photographers, bookings, subscriptions, support, AI, settings, audit logs | Cannot block/delete/demote self or remove last admin |

## 8. Mermaid Sequence Diagrams

### Register/login

```mermaid
sequenceDiagram
  actor U as User
  participant Web as React
  participant API as Express API
  participant DB as MongoDB
  U->>Web: Submit register/login form
  Web->>API: POST /api/auth/register or /login
  API->>DB: Find/create User
  API->>API: bcrypt hash/compare, optional 2FA
  API-->>Web: JWT + sanitized user
  Web->>Web: Store token and update AuthContext
```

### Create room

```mermaid
sequenceDiagram
  actor U as User
  participant Web as CreateRoomPage
  participant API as createRoom
  participant DB as Room
  U->>Web: Submit room form
  Web->>API: POST /api/rooms
  API->>API: requireAuth + plan/private/limit checks
  API->>DB: Create Room with generated code
  API-->>Web: room JSON
  Web->>Web: Navigate to room details
```

### Invite friend to room

```mermaid
sequenceDiagram
  actor Owner as Owner/Admin
  participant Web as RoomDetailsPage
  participant API as inviteFriendToRoom
  participant DB as MongoDB
  Owner->>Web: Select accepted friend
  Web->>API: POST /api/rooms/:roomId/invitations
  API->>DB: Check room management access
  API->>DB: Check accepted Friendship
  API->>DB: Create/update RoomInvitation
  API-->>Web: invitation JSON
```

### Accept invitation

```mermaid
sequenceDiagram
  actor Invitee
  participant Web as Dashboard/PhotographerDashboard
  participant API as acceptRoomInvitation
  participant DB as MongoDB
  Invitee->>Web: Click accept
  Web->>API: POST /api/rooms/invitations/:id/accept
  API->>DB: Load invitation
  API->>API: Verify invitee owns invitation
  API->>DB: Set invitation accepted
  API->>DB: Add invitee to Room.members
  API-->>Web: roomId + invitation
```

### Upload photo

```mermaid
sequenceDiagram
  actor U as Room member
  participant Web as RoomDetailsPage
  participant API as multer/uploadPhoto
  participant FS as Local uploads
  participant DB as Room
  U->>Web: Select image
  Web->>API: POST multipart /api/rooms/:id/uploads
  API->>API: requireAuth + requireRoomAccess + file filter
  API->>FS: Save file
  API->>DB: Push upload metadata
  API-->>Web: updated uploads
```

### Download ZIP

```mermaid
sequenceDiagram
  actor U as Room member
  participant Web as RoomDetailsPage
  participant API as downloadRoomPhotos
  participant FS as Local files
  U->>Web: Download selected/all
  Web->>API: GET /api/rooms/:id/download?photoIds=
  API->>API: Check room access
  API->>FS: Read selected files
  API->>API: Stream ZIP with archiver
  API-->>Web: application/zip blob
  Web->>Web: Trigger browser download
```

### Send booking request

```mermaid
sequenceDiagram
  actor Client
  participant Web as MarketplacePage
  participant API as createBookingRequest
  participant DB as BookingRequest
  Client->>Web: Fill booking modal
  Web->>API: POST /api/marketplace/photographers/:id/booking-requests
  API->>API: Validate photographer and eventType
  API->>DB: Create BookingRequest
  API-->>Web: booking request JSON
```

### AI assistant create room

```mermaid
sequenceDiagram
  actor U as Premium/Photographer
  participant Web as AssistantPage
  participant API as askAssistant
  participant AI as assistant.service
  participant DB as Room
  U->>Web: "Create a private room called Wedding"
  Web->>API: POST /api/assistant/chat
  API->>AI: handleAssistantMessage
  AI-->>Web: Pending confirmation
  U->>Web: "yes"
  Web->>API: POST /api/assistant/chat with pendingAction
  AI->>DB: Create Room
  API-->>Web: executedAction + refresh rooms
```

### AI assistant invite friends

```mermaid
sequenceDiagram
  actor U as Room manager
  participant Web as AssistantPage
  participant AI as Assistant service
  participant DB as Friendship/RoomInvitation
  U->>Web: "Invite Sara to room Wedding"
  Web->>AI: POST /api/assistant/chat
  AI->>DB: Resolve room and accepted friend
  AI-->>Web: Confirmation question
  U->>Web: Confirm
  AI->>DB: Create RoomInvitation
  AI-->>Web: Invitation sent + refresh
```

### Admin dashboard flow

```mermaid
sequenceDiagram
  actor A as Admin
  participant Web as AdminPages
  participant API as /api/admin
  participant DB as MongoDB
  A->>Web: Login admin
  Web->>API: POST /api/admin/auth/login
  API-->>Web: Admin JWT
  Web->>API: GET /api/admin/stats
  API->>DB: Aggregate users/rooms/bookings/support
  API-->>Web: stats + recent data
  A->>Web: Approve request
  Web->>API: PATCH /api/admin/subscriptions/:id/approve
  API->>DB: Update User + AccountTypeRequest + AuditLog
```

## 9. Soutenance Oral Script

### Authentication

What I should say: "Authentication is based on JWT. The backend hashes passwords with bcrypt and never returns the password hash."

Technical explanation: `register` validates input and hashes passwords; `login` compares with bcrypt, supports 2FA, and signs a 7-day JWT. `requireAuth` validates the token and loads the user.

Files to show: `authController.js`, `authMiddleware.js`, `utils/auth.js`, `User.js`, `AuthContext.jsx`.

Possible jury question: "How do you protect routes?"

Best answer: "All sensitive routes use `requireAuth`. It checks the bearer token, verifies JWT signature and expiration, rejects blocked/deleted users, and attaches the database user to `req.user`."

### Rooms and photos

What I should say: "A room is an event space with owner, admins, members, uploads, comments, and a join code."

Technical explanation: `Room` embeds uploads and comments. Access is centralized in `ensureRoomAccess`. Uploads are stored locally with `multer`, while metadata is saved in MongoDB.

Files to show: `Room.js`, `roomRoutes.js`, `roomController.js`, `RoomDetailsPage.jsx`.

Possible jury question: "Why store files locally?"

Best answer: "For a PFE demo it is simple and reliable. In production I would move files to S3/Cloudinary and keep only URLs and metadata in MongoDB."

### Invitations

What I should say: "Room invitations are separate documents so I can track status and history."

Technical explanation: `RoomInvitation` links room, inviter, invitee, status, and response date. Accepting adds the invitee to `Room.members`.

Files to show: `RoomInvitation.js`, `inviteFriendToRoom`, `acceptRoomInvitation`.

Possible jury question: "Who can invite people?"

Best answer: "Room owners and admins can invite accepted friends. Only the owner can invite photographers."

### Friendships

What I should say: "Friendship is a workflow with pending, accepted, rejected, and cancelled states."

Technical explanation: search returns relationship state, sending prevents duplicates, and only the receiver can accept or reject.

Files to show: `Friendship.js`, `socialController.js`, `FriendsPage.jsx`.

Possible jury question: "Can a user accept someone else's request?"

Best answer: "No. The controller checks `friendship.receiver` against `req.user._id`."

### Marketplace and bookings

What I should say: "Photographers are normal users with `accountType: photographer` and a profile embedded in `User`."

Technical explanation: marketplace filters query photographer profile fields. User actions are stored in `PhotographerInterest`. Booking requests connect client and photographer.

Files to show: `marketplaceController.js`, `BookingRequest.js`, `PhotographerInterest.js`, `MarketplacePage.jsx`.

Possible jury question: "Who can accept a booking?"

Best answer: "Only the assigned photographer, and only if their account type allows photographer tools."

### Account type and premium logic

What I should say: "Premium and Photographer access is approved by admin, not self-granted."

Technical explanation: `requestAccountTypeChange` creates `AccountTypeRequest`; admin approval updates the user account type through `resolveAccountType`.

Files to show: `billingController.js`, `subscriptionService.js`, `adminController.js`.

Possible jury question: "Where is payment?"

Best answer: "This version implements account access and admin approval, not real payment processing. A real version would integrate Stripe or another provider and use webhook-confirmed payments."

### AI assistant

What I should say: "The AI assistant is not just chat. It detects platform actions, validates permissions, asks confirmation, and executes safe actions."

Technical explanation: `askAssistant` enforces premium access and limits, `assistant.service.js` plans actions and manages pending actions, and `assistantActions.js` executes model operations.

Files to show: `assistantController.js`, `assistant.service.js`, `assistantActions.js`, `AssistantPage.jsx`.

Possible jury question: "Can the AI bypass permissions?"

Best answer: "No. The assistant action has its own permission checks and still uses the same models and rules as normal API logic."

### Admin dashboard

What I should say: "The admin dashboard is implemented with a separate admin login and protected admin API."

Technical explanation: admin routes use `requireAuth` plus `requireAdmin`; admin operations create audit logs.

Files to show: `adminRoutes.js`, `adminController.js`, `AdminPages.jsx`, `AdminAuditLog.js`.

Possible jury question: "How do you prevent deleting the last admin?"

Best answer: "`ensureCanDemoteOrDeleteAdmin` blocks self-removal and checks admin count before demoting/deleting an admin."

## 10. 100 Possible Technical Questions and Answers

1. Q: What is the architecture? A: React/Vite frontend, Express API backend, MongoDB/Mongoose database.
2. Q: Where is the backend entry point? A: `apps/api/src/server.js`.
3. Q: Where is the Express app configured? A: `apps/api/src/app.js`.
4. Q: Where is the frontend router? A: `apps/web/src/routes/AppRouter.jsx`.
5. Q: How is MongoDB connected? A: Through `connectDatabase` in `apps/api/src/config/db.js`.
6. Q: How is configuration loaded? A: `apps/api/src/config/env.js` loads `.env` with `dotenv`.
7. Q: What is the API base URL on frontend? A: `VITE_API_URL` or `http://localhost:4000/api`.
8. Q: How are passwords stored? A: Hashed with bcrypt in `passwordHash`.
9. Q: Is the password returned to frontend? A: No, sanitized user objects exclude it.
10. Q: How does JWT work here? A: `signToken` signs `{ userId }` for 7 days.
11. Q: Where is route protection? A: `requireAuth` in `authMiddleware.js`.
12. Q: What happens if token is expired? A: `jwt.verify` fails and API returns 401.
13. Q: What happens if user is blocked? A: `requireAuth` returns 403.
14. Q: What is `requireAdmin`? A: Middleware that requires `req.user.role === "admin"`.
15. Q: Does login have brute-force protection? A: Yes, in-memory failed attempt tracking in `rateLimitMiddleware.js`.
16. Q: Is 2FA implemented? A: Yes, TOTP setup/verify/disable exists.
17. Q: Are sessions fully persisted? A: No, session list is current JWT-derived only.
18. Q: What is the main room model? A: `Room` with owner, admins, members, uploads, comments.
19. Q: How is room access checked? A: `ensureRoomAccess` checks public or owner/admin/member.
20. Q: Can standard users create private rooms? A: No.
21. Q: What is the standard user room limit? A: 8 per month from `getPlanFeatures`.
22. Q: Where is room code generated? A: `generateRoomCode` in `utils/room.js`.
23. Q: Is room code unique? A: Controller loops until no existing room has it.
24. Q: Who can invite friends to a room? A: Owner or room admin.
25. Q: Who can invite photographers? A: Room owner only.
26. Q: Are room admins manageable from UI? A: No route found to promote/demote admins.
27. Q: What is a room invitation? A: Separate `RoomInvitation` document.
28. Q: What happens on invitation accept? A: Invitation becomes accepted and user joins room members.
29. Q: Can anyone accept an invitation? A: No, only the invitee.
30. Q: How are uploads stored? A: File on local disk and metadata in `Room.uploads`.
31. Q: What upload formats are allowed? A: JPEG, PNG, WebP, GIF.
32. Q: What upload size is allowed? A: 10 MB in `roomRoutes.js`.
33. Q: Is cloud storage used? A: No.
34. Q: How is download protected? A: Photo lookup checks room access before sending file.
35. Q: How is ZIP download implemented? A: `archiver` streams files.
36. Q: Can user download selected photos? A: Yes with `photoIds` query.
37. Q: Are comments photo-specific? A: No, they are room-level comments.
38. Q: How are friendships modeled? A: `Friendship` with requester, receiver, status.
39. Q: Who can accept a friend request? A: Only receiver.
40. Q: Who can cancel a friend request? A: Only requester.
41. Q: Can duplicate friend requests exist? A: Controller checks existing relation; model has unique requester/receiver order.
42. Q: How does user search avoid regex injection? A: It escapes regex special characters.
43. Q: What is a photographer? A: A `User` with `accountType: "photographer"`.
44. Q: Where is photographer profile stored? A: Embedded in `User.photographerProfile`.
45. Q: What marketplace filters exist? A: location, eventType, budget, rating, availability, excludeAction.
46. Q: How are saved/skipped actions stored? A: `PhotographerInterest`.
47. Q: Can user undo a marketplace action? A: Yes, latest or selected action can be deleted.
48. Q: Can skipped photographers be reset? A: Yes, deletes skipped interests.
49. Q: What is a booking request? A: `BookingRequest` links client and photographer.
50. Q: Who can manage booking status? A: Assigned photographer with photographer tools.
51. Q: What booking statuses exist? A: pending, accepted, rejected, completed.
52. Q: How is account type controlled? A: `getPlanFeatures` and admin-approved `AccountTypeRequest`.
53. Q: Can user directly select premium? A: No, legacy select endpoints return 403.
54. Q: Who approves premium? A: Admin through admin subscription/account request routes.
55. Q: Is real payment implemented? A: No, approval/subscription logic only.
56. Q: How is assistant access controlled? A: `features.canUseAssistant`, only premium/photographer.
57. Q: Where is assistant endpoint? A: `POST /api/assistant/chat`.
58. Q: What if OpenAI key is missing? A: Local fallback planner still handles common platform intents.
59. Q: Where is AI model set? A: `env.aiModel`, default `gpt-4o-mini`.
60. Q: How is AI usage tracked? A: `AiUsageLog` stores message count and estimated tokens.
61. Q: Are AI limits implemented? A: Yes, monthly message/token limits from `PlatformSettings`.
62. Q: Can AI answer general questions? A: It is instructed and locally filtered to PixRoom+ scope.
63. Q: Can AI execute mutations without confirmation? A: Important mutations require confirmation.
64. Q: Where are assistant action schemas? A: `assistantSchemas.js`.
65. Q: Where are assistant executions? A: `assistantActions.js`.
66. Q: Are pending AI actions persisted? A: No, they are stored in an in-memory Map.
67. Q: What admin features exist? A: Users, rooms, uploads, photographers, bookings, subscriptions, support, AI, settings, audit.
68. Q: How are admin actions audited? A: `logAdminAction` creates `AdminAuditLog`.
69. Q: Can admin delete users permanently? A: User delete is soft delete.
70. Q: Can admin delete rooms? A: Yes, deletes room, invitations, and attempts to unlink local uploads.
71. Q: Can admin delete uploads? A: Yes, pulls embedded upload and deletes local file.
72. Q: Can admin change platform settings? A: Yes through `/api/admin/settings`.
73. Q: Does maintenance mode block requests? A: It is stored in settings, but no middleware enforces it.
74. Q: Does registration setting work? A: Yes, `register` checks `registrationEnabled`.
75. Q: Does assistant setting work? A: Yes, `askAssistant` checks `assistantEnabled`.
76. Q: Does marketplace setting work? A: It exists in settings, but marketplace controller does not enforce it.
77. Q: How are API errors formatted? A: `errorHandler` returns `{ message }`.
78. Q: What is `AppError`? A: Custom error with `statusCode`.
79. Q: How are async errors handled? A: `asyncHandler` wraps async controllers.
80. Q: How is CORS configured? A: Allowed origins from env plus localhost in development.
81. Q: Why use Helmet? A: Adds security-related HTTP headers.
82. Q: How does FormData upload work frontend? A: `api.rooms.upload` creates `FormData` and appends `photo`.
83. Q: Why not set content-type for FormData? A: Browser must set multipart boundary automatically.
84. Q: How does blob download work? A: Fetch blob, create object URL, click hidden anchor.
85. Q: Where is current user stored frontend? A: `AuthContext`.
86. Q: What happens if `/auth/me` fails? A: token is cleared and user becomes unauthenticated.
87. Q: How is admin auth separate? A: `AdminAuthContext` and admin token storage.
88. Q: What route protects photographer pages? A: `RoleRoute` with allowed role/account type.
89. Q: What is the most important model relation? A: `Room` references users and contains upload/comment subdocs.
90. Q: Why embed uploads/comments? A: They belong directly to one room and are simple to load with room details.
91. Q: What is a limitation of embedded uploads? A: Very large rooms could make documents heavy.
92. Q: How would you improve file storage? A: Use cloud object storage and signed URLs.
93. Q: How would you improve sessions? A: Store refresh tokens/sessions and support revocation.
94. Q: How would you improve payments? A: Integrate Stripe checkout and webhooks.
95. Q: How would you improve testing? A: Add unit tests for services/controllers and integration tests for API routes.
96. Q: How would you improve private room security? A: Require invitation or explicit membership, not just code join.
97. Q: How is admin protected from deleting himself? A: `ensureCanDemoteOrDeleteAdmin`.
98. Q: How does the app know user features? A: Backend returns `features` from `getPlanFeatures`.
99. Q: Is there email notification? A: No, not implemented.
100. Q: What is your strongest technical point? A: The project combines auth, access control, uploads, marketplace, admin, and AI action execution in one coherent full-stack app.

## 11. Demo Scenario

1. Register user A as standard.
2. Login user A and show dashboard.
3. Create a public room from `/app/create-room`.
4. Register/login user B.
5. User A searches user B in Friends and sends friend request.
6. User B accepts request.
7. User A opens room details and invites user B.
8. User B accepts room invitation from dashboard.
9. User A uploads an image in room details.
10. Show protected preview and download one photo.
11. Select photos and download ZIP.
12. Register/request photographer account, or use an admin-approved photographer.
13. Show Marketplace filters and save/skip/reset actions.
14. Send booking request to photographer.
15. Login as photographer and accept/reject/complete booking from Photographer Requests.
16. Use AI assistant as Premium/Photographer: "Create a room called Demo Event"; confirm.
17. Use AI assistant: "Invite Sara to room Demo Event"; confirm.
18. Login admin at `/admin/login`.
19. Show dashboard stats, users, subscriptions, support, AI management, and audit logs.

## 12. Weaknesses and How to Defend Them

### Payment not fully real

Professional answer: "The project focuses on account access workflow and admin approval. Payment integration is a future production step, ideally with Stripe Checkout and webhook-confirmed activation."

### Local upload storage

Professional answer: "Local storage is suitable for a controlled PFE demo. In production I would move files to S3 or Cloudinary, use signed URLs, and keep only metadata in MongoDB."

### No email notification

Professional answer: "Notifications are visible inside the app through pending invitations and requests. Email notification can be added with a queue and provider such as SendGrid."

### Private room join by code

Professional answer: "Private room creation is restricted to premium users, but the current join-by-code endpoint does not block private rooms. I would harden it by requiring invitation or membership approval for private rooms."

### Admin settings not all enforced

Professional answer: "`registrationEnabled` and `assistantEnabled` are enforced. Some settings like maintenance mode and marketplace enabled are stored but need middleware/controller checks in a production version."

### AI depends on API key

Professional answer: "If `OPENAI_API_KEY` is configured, the assistant uses OpenAI. Without it, local fallback intent detection still supports common actions, but full NLP quality needs the API key."

### AI pending actions are in memory

Professional answer: "For demo simplicity, pending actions are stored in memory. Production should store pending actions in Redis or MongoDB with expiration."

### Session revocation not full

Professional answer: "The current system uses stateless JWTs, so there is no persistent session store. Full revocation requires token versioning or refresh-token sessions."

### No automated tests found

Professional answer: "The current repo does not include an automated test suite. I would add controller integration tests, service unit tests, and frontend component tests for critical flows."

### Embedded uploads/comments scalability

Professional answer: "Embedding is simple and efficient for small/medium rooms. For very large albums, uploads and comments should become separate collections with pagination."

## 13. Final 2-Minute Conclusion

PixRoom+ is a full-stack photo-room platform built with React, Express, and MongoDB. The core idea is to create event rooms where users can invite friends or photographers, upload photos, comment, and download individual photos or ZIP archives. The backend protects routes using JWT authentication, validates user permissions, and stores the main business data in Mongoose models.

The project also includes a social layer with friend requests, a photographer marketplace with filters and saved/skipped actions, booking requests between clients and photographers, and an account type system where Premium and Photographer access is controlled through admin approval. Premium users can create private rooms and use the AI assistant, while photographers also get profile and booking management tools.

A strong part of the project is the AI assistant. It is not only a chatbot: it detects PixRoom+ actions, checks permissions, asks for missing information, asks for confirmation before important changes, and then executes actions through the same database models. There is also a real admin dashboard where admins can manage users, rooms, uploads, photographers, bookings, support, AI settings, platform settings, and audit logs.

The current limitations are clear and defendable: payment is simulated through admin approval, uploads are local, email notifications are not implemented, and session revocation is not fully persistent because JWTs are stateless. These are normal boundaries for a PFE version, and the architecture leaves a clean path for production improvements such as Stripe, cloud storage, Redis sessions, email queues, and automated tests.

My final message to the jury is: PixRoom+ demonstrates a complete full-stack product with authentication, authorization, room collaboration, media upload/download, marketplace workflows, admin governance, and AI-assisted actions. It is not just a UI prototype; it has real backend logic, database relations, and permission checks that connect the features end to end.
