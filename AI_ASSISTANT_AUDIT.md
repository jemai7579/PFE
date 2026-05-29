# PixRoom+ AI Assistant Audit

Audit date: 2026-05-29

Final AI readiness decision: READY for PFE demo and controlled deployment testing. NOT READY for public production until the remaining production items are completed.

## Executive Summary

The PixRoom+ AI assistant is now protected by authentication, plan checks, account status checks, admin approval state, platform settings, and monthly usage limits.

The assistant is focused on PixRoom+ help and can guide users through rooms, photos, friends, invitations, photographers, bookings, profile/settings, support, premium access, and admin-approved access. The backend also supports a limited set of real assistant actions, but it must confirm before performing actions and should not claim that work was done unless the backend action succeeds.

Important fixes applied during this audit:

- Blocked, inactive, pending, rejected, and expired users are denied AI access with clean messages.
- Premium and photographer AI access now requires active approved access.
- Monthly AI usage limits are configurable from admin settings.
- OpenAI/provider failures return a clean unavailable message.
- Admin AI settings include monthly token limits.
- The frontend assistant now shows better pending/rejected/access messages.
- The assistant parser no longer treats "Create a room for me" as a room named "for me".
- Unknown requests now ask for clarification instead of inventing a feature.

## AI Features Found

- Authenticated assistant endpoint: `POST /api/assistant/chat`.
- Assistant history endpoint: `GET /api/assistant/history`.
- Backend OpenAI integration through `apps/api/src/assistant/assistant.service.js`.
- AI usage logging through `AiUsageLog`.
- Platform-level assistant settings through admin AI settings.
- Admin AI management page.
- Account type requests for premium and photographer access.
- Admin approval/rejection of account type requests.
- Assistant action handling for supported PixRoom+ workflows.
- Frontend assistant chat page with loading, disabled send button, error handling, and mobile-friendly layout.

## AI Features Missing

- Automated AI integration tests.
- Live invalid OpenAI key test against the real OpenAI API was not executed to avoid external dependency/cost.
- Dedicated admin button to reset one user's AI usage counter.
- Dedicated admin view showing per-user monthly AI token/request usage.
- Strong token counting with an official tokenizer. Current implementation uses an estimate.
- Fine-grained per-action permissions for every assistant action.
- Production monitoring/alerting for AI failures and abuse spikes.

## OpenAI Configuration Status

Status: PARTIALLY READY

The backend reads the OpenAI API key from environment variables. If the key is missing, the assistant can still answer built-in platform guidance from local logic where possible. If the provider fails, the backend catches the error and returns:

`The AI assistant is currently unavailable. Please try again later.`

No API key is exposed to the frontend.

Remaining production requirements:

- Test a real invalid API key in a staging environment.
- Confirm the production hosting provider stores `OPENAI_API_KEY` securely.
- Add monitoring for OpenAI failures.

## Admin Approval Flow Status

Status: READY for PFE demo

Existing request statuses are:

- `pending`
- `approved`
- `rejected`

The user request mentioned `accepted`; the current project uses `approved`, which is functionally equivalent and already consistent with the codebase.

Verified behavior:

- Pending users receive a waiting-for-approval message.
- Rejected users receive a rejection message and can request again from Account Type.
- Approved premium/photographer users can use the assistant when their access is active.
- Duplicate pending requests are prevented by the account type request flow.
- Admin approval/rejection routes are protected by admin-only authorization.

## AI Permission Logic Status

Status: READY for PFE demo

Verified rules:

- Free/standard users cannot access premium AI assistant features.
- Premium users can access AI when approved and active.
- Photographer users can access AI when approved and active.
- Pending users cannot access AI.
- Rejected users cannot access AI.
- Blocked users cannot access AI.
- Inactive or expired premium users cannot access AI.
- Monthly AI limit blocks only the AI feature, not the whole website.

Important implementation detail:

`getPlanFeatures` now checks active access before granting premium/photographer AI features. Expired premium status no longer grants assistant access.

## AI Error Handling Result

Status: IMPROVED

| Case | Result |
| --- | --- |
| Missing API key | Built-in PixRoom+ guidance still works where local assistant logic can answer. |
| OpenAI provider error | Clean 503 message is returned by backend. |
| User reaches AI limit | Clean 429 message: `You have reached your AI usage limit for this month.` |
| Pending approval | Clean 403 waiting approval message. |
| Rejected request | Clean 403 rejected request message. |
| Blocked user | Auth middleware blocks access before assistant processing. |
| Empty frontend message | Frontend prevents sending empty messages. |

Sensitive details such as API keys and full raw provider errors are not returned to users.

## AI Prompt Quality Review

Status: IMPROVED

The assistant is expected to:

- Stay focused on PixRoom+.
- Give short and practical answers.
- Use PixRoom+ terms: rooms, photos, friends, invitations, photographer, booking request, premium, admin approval.
- Refuse unrelated questions politely.
- Ask for clarification when requests are unclear.
- Avoid claiming it performed an action unless a backend action actually succeeded.
- Explain when it can guide the user but cannot perform an unsupported action.

Known note:

Some backend actions are implemented. For example, room creation can be performed by the assistant after required details and confirmation. In those cases the assistant should ask for the missing room name/details and confirmation instead of saying it can never create rooms.

## AI Frontend UX Review

Status: READY for PFE demo

Found:

- Chat input has empty-message validation.
- Send button disables while sending.
- Loading state is displayed while waiting.
- Error messages are user-friendly.
- Assistant page works on mobile-sized layouts.
- Access-denied states now distinguish pending, rejected, and generic premium-required cases.

Remaining improvements:

- Add richer skeleton loading for chat history.
- Add a visible monthly usage indicator for premium users.
- Add clearer CTA buttons from the assistant access message to Account Type.
- Add browser screenshot-based responsive tests.

## AI Backend Security Review

Status: IMPROVED

Security controls found or added:

- AI routes require authentication.
- AI access depends on plan/account status.
- Admin AI settings require admin authorization.
- Admin request approvals require admin authorization.
- Provider errors are sanitized.
- Usage is logged without exposing API keys.
- Monthly usage limits are enforced.

Remaining improvements:

- Add stricter request body validation with a schema validator.
- Add IP/user rate limiting specifically for assistant chat.
- Add automated tests for permission bypass attempts.
- Add audit log entries for AI setting changes and usage resets.

## AI Abuse And Rate Limit Review

Status: PARTIALLY READY

Implemented:

- Monthly token limit per plan.
- Monthly request counting through `AiUsageLog`.
- Configurable limits:
  - Standard default: `0`
  - Premium default: `250000`
  - Photographer default: `250000`
- Limit reached returns a clean AI-only block.

Remaining production work:

- Add short-window rate limiting, for example 10 requests per minute per user.
- Add admin per-user reset.
- Add admin usage dashboard by user.
- Replace estimated token counting with exact token counting if accurate billing is required.

## Admin Dashboard AI Section

Status: IMPROVED

Admin can manage:

- Assistant enabled/disabled state.
- Assistant model.
- Temperature.
- Monthly token limits by account type.
- Pending premium/photographer access requests through the subscriptions/admin request sections.

Recommended next improvements:

- Add a dedicated AI access requests table with user name, email, requested feature, message, date, status, approve/reject buttons, and usage.
- Add reset-user-limit action.
- Add activate/deactivate-AI-access action per user.
- Add admin audit log entries for every AI setting change.

## Database Audit For AI

Status: SUFFICIENT for PFE demo

Fields/models found or used:

- `User.accountType`
- `User.subscriptionStatus`
- `User.trialEndsAt`
- `User.blocked`
- `User.deletedAt`
- `AccountTypeRequest.status`
- `AiUsageLog.promptTokens`
- `AiUsageLog.completionTokens`
- `PlatformSettings.assistantEnabled`
- `PlatformSettings.assistantModel`
- `PlatformSettings.assistantTemperature`
- `PlatformSettings.assistantMonthlyTokenLimitStandard`
- `PlatformSettings.assistantMonthlyTokenLimitPremium`
- `PlatformSettings.assistantMonthlyTokenLimitPhotographer`

Recommended fields for future production polish:

- `User.aiAccessOverride`
- `User.aiLimitResetDate`
- `User.temporaryAiAccessUntil`
- `User.aiAccessStatus`

These were not added because the current plan/account request system already supports the PFE workflow without overcomplicating the project.

## Manual Test Cases And Results

| Test case | Result |
| --- | --- |
| Free/standard user asks AI | PASS - denied with premium/photographer required message. |
| Premium user asks AI | PASS - assistant answers PixRoom+ question. |
| Pending user asks AI | PASS - waiting admin approval message. |
| Rejected user asks AI | PASS - rejected access message. |
| Blocked user asks AI | PASS - blocked by auth middleware. |
| Inactive/expired premium user asks AI | PASS - denied because active access is required. |
| User reaches AI limit | PASS - AI returns 429 limit message. |
| Website after AI limit | PASS - non-AI routes still work. |
| Missing OpenAI API key | PASS - local capability responses still work when applicable. |
| Wrong OpenAI API key | NOT LIVE TESTED - provider error path is now sanitized and should return clean 503. |
| OpenAI API error | INSPECTED/PARTIALLY TESTED - non-AppError provider errors are caught and sanitized. |
| Clear PixRoom+ question | PASS - assistant answers with platform guidance. |
| Unclear question | PASS - assistant asks/redirects to PixRoom+ help areas. |
| Unsupported unrelated question | PASS - assistant refuses and redirects to PixRoom+ support scope. |
| User asks to create a room for me | PASS - assistant asks for room details instead of inventing a room name. |
| Admin disables assistant | PASS - users receive temporary disabled message. |
| Admin accepts access request | PASS by existing admin request flow. |
| Admin rejects access request | PASS by existing admin request flow. |
| Admin adds temporary access days | PASS by existing admin grant-days route. |

## Bugs Fixed

- Expired or inactive premium users could still be treated as premium by feature checks.
- AI access denial was too generic for pending/rejected users.
- Provider errors could surface as technical backend failures.
- Monthly AI token limits were not configurable by plan from admin settings.
- `"Create a room for me"` could be parsed as a room named `"for me"`.
- Unknown assistant requests could fall through to a weak generic answer instead of asking for clarification.
- Frontend assistant access screen did not clearly show pending or rejected request status.

## Remaining TODOs

- Add automated backend tests for AI access rules.
- Add automated frontend tests for assistant access states.
- Add staging test for invalid OpenAI API key.
- Add exact token counting if production billing depends on token accuracy.
- Add per-minute assistant rate limiting.
- Add admin per-user AI usage table and reset action.
- Add audit logs for AI settings changes.
- Add screenshots/responsive QA evidence for the assistant page.

## Final Recommendation

AI assistant status: READY for PFE demo.

Production deployment status: NOT READY for public production until invalid-key staging tests, automated permission tests, short-window rate limiting, and production monitoring are added.
