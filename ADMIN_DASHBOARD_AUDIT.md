# Admin Dashboard Audit

Audit date: 2026-05-29

## Admin Features Found

- Dedicated admin login: `/admin/login`
- Dedicated admin layout: `apps/web/src/layouts/AdminLayout.jsx`
- Dedicated admin sidebar: `apps/web/src/components/admin/AdminSidebar.jsx`
- Dedicated admin auth context/token: `pixroom_admin_token`
- Admin route guard: `ProtectedAdminRoute`
- Admin-only backend middleware: `requireAuth` + `requireAdmin`
- Admin statistics dashboard
- User listing, search, filter, block, unblock, soft delete, plan update, grant access days
- Room moderation and deletion
- Upload moderation and deletion
- Photographer listing and profile moderation hooks
- Booking request listing/status management
- Subscription/account-type approval and rejection
- Support ticket listing/status management
- AI settings and usage logs
- Platform settings
- Audit logs

## Admin Features Missing Or Partial

- OpenAI API key cannot be edited from the dashboard. This is safer for production, but it does not satisfy the requested "simple input" requirement.
- Admin table pagination controls are not fully exposed in all UI screens, even though backend pagination exists.
- User activate/deactivate is implemented through block/unblock and plan/status changes, not a single activate/deactivate toggle.
- Restore deleted user UI is not implemented.
- Advanced audit-log filters are backend-supported only partially.

## Admin Security Issues

Fixed during audit:

- Admin login now has failed-login throttling.
- Admin login now respects 2FA-enabled admin accounts.
- Blocked/deleted users now receive correct `403` API responses.
- Room deletion now removes related room invitations.

Remaining:

- Add automated tests for admin RBAC and route denial.
- Consider persistent admin sessions/revocation for production.
- Keep API keys in environment variables rather than editable database fields.

## Admin Routes

Frontend:

- `/admin/login`
- `/admin/dashboard`
- `/admin/users`
- `/admin/rooms`
- `/admin/uploads`
- `/admin/photographers`
- `/admin/bookings`
- `/admin/subscriptions`
- `/admin/support`
- `/admin/ai-management`
- `/admin/settings`
- `/admin/audit-logs`

Backend:

- `POST /api/admin/auth/login`
- `GET /api/admin/auth/me`
- `GET /api/admin/stats`
- `GET /api/admin/users`
- `PATCH /api/admin/users/:userId/block`
- `PATCH /api/admin/users/:userId/unblock`
- `PATCH /api/admin/users/:userId/plan`
- `PATCH /api/admin/users/:userId/grant-days`
- `DELETE /api/admin/users/:userId`
- `GET /api/admin/rooms`
- `DELETE /api/admin/rooms/:roomId`
- `GET /api/admin/uploads`
- `DELETE /api/admin/uploads/:photoId`
- `GET /api/admin/photographers`
- `GET /api/admin/bookings`
- `GET /api/admin/subscriptions`
- `GET /api/admin/support-tickets`
- `GET /api/admin/ai/settings`
- `PATCH /api/admin/ai/settings`
- `GET /api/admin/ai/logs`
- `GET /api/admin/settings`
- `PATCH /api/admin/settings`
- `GET /api/admin/audit-logs`

## Admin Files

- `apps/web/src/pages/admin/AdminLoginPage.jsx`
- `apps/web/src/layouts/AdminLayout.jsx`
- `apps/web/src/components/admin/AdminSidebar.jsx`
- `apps/web/src/pages/app/admin/AdminPages.jsx`
- `apps/web/src/contexts/AdminAuthContext.jsx`
- `apps/web/src/lib/adminAuth.js`
- `apps/web/src/routes/ProtectedAdminRoute.jsx`
- `apps/api/src/routes/adminRoutes.js`
- `apps/api/src/controllers/adminController.js`
- `apps/api/src/middleware/authMiddleware.js`

## Recommended Improvements

- Add admin table pagination UI.
- Add route-level lazy loading for admin pages.
- Add restore flow for soft-deleted users.
- Add export/report actions for admin data.
- Add end-to-end tests for admin login, RBAC, block/unblock, and subscription approval.

## Result

Admin dashboard separation: PASS.

Production readiness: PARTIAL. Good for PFE demo; needs tests and deployment hardening for public production.
