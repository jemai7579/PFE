# Fixes Applied During Audit

Audit date: 2026-05-29

## Files Changed

- `apps/api/src/middleware/authMiddleware.js`
- `apps/api/src/controllers/adminController.js`
- `apps/web/src/contexts/AdminAuthContext.jsx`
- `apps/web/src/pages/admin/AdminLoginPage.jsx`
- `apps/web/src/layouts/AppLayout.jsx`
- `apps/web/src/lib/assistantContext.js`
- `apps/web/src/pages/app/RoomsPage.jsx`
- `apps/web/src/pages/app/FriendsPage.jsx`
- `apps/web/src/pages/app/DashboardPage.jsx`
- `apps/api/src/models/PlatformSettings.js`
- `apps/api/src/services/subscriptionService.js`
- `apps/api/src/controllers/assistantController.js`
- `apps/api/src/controllers/adminController.js`
- `apps/api/src/assistant/assistant.service.js`
- `apps/api/src/assistant/assistantActions.js`
- `apps/web/src/pages/app/AssistantPage.jsx`
- `apps/web/src/pages/app/admin/AdminPages.jsx`
- `README.md`
- `DEPLOYMENT_AUDIT_REPORT.md`
- `ADMIN_DASHBOARD_AUDIT.md`
- `TESTING_CHECKLIST.md`
- `FIXES_APPLIED.md`
- `RESPONSIVE_UI_AUDIT.md`
- `AI_ASSISTANT_AUDIT.md`

## Bugs Fixed

### Blocked/deleted token response

Problem:

`requireAuth` wrapped JWT verification and user status checks in the same `try/catch`. This converted blocked/deleted account `403` errors into generic invalid-session `401` errors.

Fix:

JWT verification is now isolated. Blocked/deleted users receive the correct `403` message.

Why:

Blocked users should receive clear access-denied behavior and the frontend/admin audit should be able to distinguish expired sessions from blocked accounts.

### Admin login security parity

Problem:

Admin login did not use failed-password throttling and did not continue 2FA flows for admin accounts.

Fix:

Admin login now uses the same failed login attempt tracking as normal login and returns `requiresTwoFactor` when an admin account has 2FA enabled.

Why:

Admin authentication is higher risk than normal login and must not bypass security protections.

### Admin 2FA frontend handling

Problem:

The admin auth context expected every successful admin login response to contain a token.

Fix:

Admin auth now handles `requiresTwoFactor` responses, and `AdminLoginPage` shows an authenticator-code step.

Why:

Admin accounts with 2FA must be able to complete login without breaking the admin token storage.

### Room deletion orphan invitations

Problem:

Admin room deletion removed the room and local upload files, but left `RoomInvitation` documents pointing to the deleted room.

Fix:

Admin room deletion now removes related room invitations.

Why:

This improves database integrity after moderation actions.

### Legacy route links

Problem:

Some frontend links still pointed to old routes such as `/app/rooms/new` after the admin/user route separation.

Fix:

Updated links to `/app/create-room` and `/app/my-rooms` where appropriate. Redirects remain for backward compatibility.

Why:

Keeps navigation and documentation aligned with the new route architecture.

### README stale admin text

Problem:

Some README sections still referenced the old `/app/admin` dashboard.

Fix:

Updated the relevant text to `/admin` and `/admin/subscriptions`.

Why:

Documentation should match the current project structure before deployment.

### AI access rules and expired premium access

Problem:

Premium/photographer feature checks could treat users as premium even when their access was inactive or expired.

Fix:

Updated plan feature calculation so premium and photographer AI access require active approved access or a valid trial.

Why:

Blocked, inactive, pending, rejected, or expired users must not use premium AI features.

### AI assistant clean denial messages

Problem:

The assistant used generic access denial messages for pending and rejected account type requests.

Fix:

The assistant now checks the latest account type request and returns clear pending/rejected messages.

Why:

Users should understand whether they need admin approval, have been rejected, or need to request premium/photographer access.

### AI provider error handling

Problem:

OpenAI/provider errors could surface as technical backend failures.

Fix:

Provider failures are caught, logged safely, and returned as a clean unavailable message.

Why:

The UI should never expose raw provider errors or sensitive implementation details.

### AI monthly usage limits

Problem:

The assistant did not have configurable monthly usage limits by plan.

Fix:

Added platform settings for standard, premium, and photographer monthly token limits and enforced them before assistant processing.

Why:

AI abuse should block only the AI feature, not the whole website.

### Admin AI settings controls

Problem:

Admin settings did not expose plan-based AI monthly limits.

Fix:

Added admin inputs for standard, premium, and photographer assistant monthly token limits.

Why:

The platform owner should manage AI usage limits without editing code.

### AI assistant request interpretation

Problem:

The assistant could parse "Create a room for me" as a request to create a room named "for me".

Fix:

Added invalid candidate filtering for helper phrases and improved event type extraction.

Why:

The assistant must not invent user intent or silently create wrong data.

### AI unclear request handling

Problem:

Unknown assistant requests could fall through to a weak generic response.

Fix:

Updated fallback guidance to ask what the user wants to do in PixRoom+.

Why:

The assistant should ask for clarification instead of hallucinating unsupported features.

### AI frontend access states

Problem:

The frontend assistant page did not clearly distinguish pending approval, rejected requests, and generic premium-required access.

Fix:

The assistant page now loads the current account type request and displays the correct state-specific message.

Why:

Users should receive clear guidance before contacting support or requesting access again.

## Remaining TODO

- Add automated tests.
- Add deployment configuration.
- Move uploads to persistent/private object storage.
- Add admin table pagination controls.
- Add route-level code splitting.
- Add browser-based responsive QA screenshots.
- Add automated AI access and assistant behavior tests.
- Add per-minute AI rate limiting and admin per-user usage reset controls.
