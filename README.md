# PixRoom+

PixRoom+ is a full-stack event photo-sharing platform where people create rooms for events, invite friends, collect photos and comments, discover photographers, and send booking requests. Premium User and Photographer accounts can also use a controlled PixRoom+ Assistant.

## Problem Solved

Event memories often become scattered across messages, drives, and photographer delivery links. PixRoom+ keeps participation, photos, invitations, and professional collaboration in one room-based workflow.

## Features

- Clean visitor landing page, authentication flow, and read-only demo
- Registration with standard access and administrator-reviewed Premium/Photographer requests
- JWT authentication, bcrypt password hashing, password change, and enforced TOTP login after 2FA activation
- Responsive dashboards, room gallery, mobile navigation, status/error/empty states
- Public/private rooms, join-by-code, photo upload, comments, individual downloads, and ZIP downloads
- Friends and room invitation workflows
- Photographer marketplace, saved/skipped profiles, and booking request management
- Photographer profile, portfolio, availability, and service/package fields
- Scoped PixRoom+ Assistant with server-validated actions and confirmation controls

## Account Types

| Account type | Included experience |
| --- | --- |
| Standard User | Public event rooms, photo sharing, comments, friends, invitations, marketplace, and booking requests |
| Premium User | Standard features plus private rooms and PixRoom+ Assistant access |
| Photographer | Professional marketplace profile, booking request management, and room collaboration features |

Users start with Standard access. They may request Premium User or Photographer access during registration or from `/app/account-type`; only an administrator can approve or reject the request. Approved requests change `accountType` and enable the associated features. There is currently no payment integration, price display, checkout, or billing charge.

`role` and `accountType` are distinct: `role` controls platform administration (`user` or `admin`), while `accountType` controls product access (`standard`, `premium`, or `photographer`).

## Workflows

### Visitor And Authentication

Visitors can review product features, open `/demo` as a clearly read-only preview, then create an account. Selecting Premium or Photographer creates a pending administrator-reviewed request while the new user begins with Standard access. Photographer requests may include optional city, specialty, bio, phone, and service/package information. Login normally requests only email and password. If a user has enabled 2FA, the authenticator-code step appears only after the password has been accepted. Login restores a session through `/api/auth/me`; logout clears the local JWT and returns the user to the public experience.

### Rooms And Photos

Standard users create public rooms; Premium users can also create private rooms. Members can join by code where permitted. Authorized room users upload images, comment, preview protected photos, download one image, or prepare a ZIP download. Owners/admins manage room invitations.

### Friends And Invitations

Users search for people, send requests, accept/refuse/cancel pending friend requests, and invite accepted friends to rooms. Invitation acceptance grants room membership.

### Photographer Marketplace And Bookings

Users browse and filter real photographer profiles, save/skip profiles, and send booking requests with event details. Photographer accounts edit professional information and accept, refuse, or complete received requests. Reviews and verified ratings are future work; photographers cannot manufacture rating values through profile editing.

### Settings And Account Type

Settings is responsive and account-type aware: approved Photographer accounts see professional profile sections, while other users see profile, security, and access controls. The Account Type view submits approval requests; it never grants access directly and is not a paid subscription or checkout flow.

### PixRoom+ Assistant

The dedicated `/app/assistant` workspace is limited to PixRoom+ platform questions: rooms, photos, invitations, friends, photographers, bookings, account settings, account types, security navigation, and platform usage. It refuses unrelated questions rather than answering as general ChatGPT.

It classifies intents before actions, extracts supplied details such as room name, event type, privacy, and invitees, asks one short question when required data is missing, and always confirms destructive operations such as deleting a room or changing security controls. Actions are checked again on the backend against account type and permissions.

Validation examples are documented in `apps/api/src/assistant/manualTestCases.md`, including:

- `what is the capital of France?` -> scope refusal
- `write me Python code` -> scope refusal
- `how can I upload photos?` -> PixRoom+ upload guidance
- `create a private birthday room` -> asks for the missing room name
- `find photographer in Tunis` -> searches platform photographers
- `delete this room` -> requires confirmation

The assistant uses platform knowledge and controlled backend actions. It is not RAG. Its OpenAI key is configured only on the backend.

## Tech Stack

| Area | Technology |
| --- | --- |
| Frontend | React, React Router, Vite, Tailwind CSS |
| API | Node.js, Express.js, Mongoose |
| Database | MongoDB / MongoDB Atlas |
| Authentication | JWT, bcryptjs, TOTP |
| Uploads | Multer local disk storage, Archiver ZIP generation |
| AI | OpenAI API from the backend only |
| Protection | Helmet, configured CORS, failed-password login protection, validated access routes |

## Folder Structure

```text
pixroom/
  apps/
    api/
      .env.example
      src/
        ai/             assistant product knowledge
        assistant/      intent/action orchestration and validation cases
        controllers/    API handlers
        middleware/     auth, rate limit, errors
        models/         Mongoose data models
        routes/         Express routes
        services/       account-type feature rules
    web/
      .env.example
      src/
        components/     shared UI
        layouts/        public/demo/app shells
        pages/          public and protected screens
        routes/         navigation guards
        lib/            API and presentation helpers
  package.json
```

## Environment Variables

Create `apps/api/.env` from `apps/api/.env.example`:

```dotenv
NODE_ENV=development
PORT=4000
CLIENT_URL=http://localhost:5173
MONGO_URI=mongodb://127.0.0.1:27017/pixroom-plus
JWT_SECRET=replace-with-a-long-random-secret
OPENAI_API_KEY=
AI_MODEL=gpt-4o-mini
UPLOAD_DIR=uploads
JSON_BODY_LIMIT=1mb
```

`DATABASE_URL` may be used instead of `MONGO_URI`. `CLIENT_URL` accepts comma-separated origins in production.

Create `apps/web/.env` from `apps/web/.env.example`:

```dotenv
VITE_API_URL=http://localhost:4000/api
```

Never commit real `.env` files, JWT secrets, OpenAI keys, database credentials, or uploaded photos.

## Installation And Commands

Requirements: Node.js 18+ and a reachable MongoDB database.

```powershell
npm install
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
npm run dev
```

```bash
npm run dev       # web and API together
npm run dev:web   # Vite only
npm run dev:api   # Express only
npm run lint      # validate both apps
npm run build     # production frontend build and API validation
npm start         # run API
```

Default URLs are `http://localhost:5173` for web and `http://localhost:4000/api/health` for API health.

### Create An Administrator For Review

Public registration always creates a `user` role and cannot grant administrator permission. For a local jury/demo installation, create a trusted account first, then set that user's `role` to `admin` directly in MongoDB or MongoDB Atlas. Keep `accountType` separate; approving requests changes product access only, not administrator permission.

## Screens And Routes

| Route | Purpose |
| --- | --- |
| `/` | Visitor landing with account-type explanation |
| `/login`, `/register` | Login and stepped account creation |
| `/demo/*` | Read-only product preview |
| `/app/dashboard` | Workspace overview and invitation activity |
| `/app/rooms`, `/app/rooms/new`, `/app/rooms/:roomId` | Room workflow and galleries |
| `/app/friends` | Friend requests |
| `/app/photographers` | Marketplace and booking requests |
| `/app/account-type` | Current account type and administrator-reviewed requests |
| `/app/assistant` | Dedicated PixRoom+-scoped assistant workspace |
| `/app/settings` | Responsive profile, security, professional, and account controls |
| `/app/admin/account-requests` | Admin-only account type approval queue |
| `/app/requests`, `/app/portfolio`, `/app/availability`, `/app/services` | Photographer workspace |

Legacy `/pricing` redirects to registration and `/app/billing` redirects to Account Type.

## API Overview

Protected endpoints require `Authorization: Bearer <jwt>`.

| Prefix | Purpose |
| --- | --- |
| `/api/auth` | Register with `accountType`, login, current user |
| `/api/security` | Password and TOTP controls |
| `/api/users` | Profile update |
| `/api/rooms` | Rooms, invitations, protected image transfer, comments |
| `/api/social` | Friend lifecycle |
| `/api/marketplace` | Photographer discovery and bookings |
| `/api/account-type` | Current account type and user access requests |
| `/api/admin/account-type-requests` | Admin-only approve/reject workflow |
| `/api/assistant` | Scoped assistant chat/actions |

`/api/billing` remains a compatibility alias for earlier clients; new UI uses `/api/account-type`.

## Security Notes

- Password hashes use bcrypt; TOTP login verification is enforced when enabled.
- Login protection pauses only repeated incorrect-password attempts: after five failures, that login path waits five minutes; a successful password clears the failed-attempt state.
- Ordinary registration, navigation, and normal photo uploads are not blocked by a global rate limiter.
- Assistant chat has a generous rapid-spam guard; it does not restrict rooms, photos, friends, marketplace, or settings.
- Helmet, configured CORS, request size limits, and centralized production-safe errors are enabled.
- Photo uploads accept image MIME/extension pairs only, cap file size, and use randomized filenames.
- Private-room photos and ZIP downloads are served through authorized API checks, not a public uploads directory.
- Public user/marketplace responses avoid unnecessary email exposure.
- Assistant actions enforce permissions server-side and never accept passwords or OTP values through chat.

## Deployment

1. Create a MongoDB Atlas database/user and set `MONGO_URI` on the backend host.
2. Deploy the API to a Node.js host with all API environment variables, `NODE_ENV=production`, HTTPS, and a persistent `UPLOAD_DIR` or future private object storage.
3. Build the frontend with `VITE_API_URL=https://your-api-host.example/api` and publish `apps/web/dist` on a static host with SPA fallback to `index.html`.
4. Set API `CLIENT_URL` to the frontend production origin or allowed comma-separated origins.
5. Route `/api` to the backend through a reverse proxy if frontend and API share a domain; do not publicly expose local uploads.

Exclude `.env`, `node_modules`, `dist`, `uploads`, logs, coverage, and `.git` from deployable artifacts.

## Current Limitations

- Account type changes require admin review; no payment provider exists.
- Room photos are stored on local backend disk, not cloud/object storage.
- The assistant is PixRoom+-only, not a general-purpose chatbot, and pending confirmations are kept in process memory.
- Monthly assistant quota persistence is not implemented; the current assistant guard addresses only unusually rapid request bursts.
- Reviews, verified ratings, email password recovery, and durable multi-device session management are not implemented.

## Future Improvements

- Private object storage, thumbnails, image optimization, and CDN delivery
- Verified review/moderation workflow
- Password recovery and persistent session revocation
- Durable assistant pending-action/audit storage
- Automated integration/e2e tests and deployment CI

## PFE Presentation Notes

1. Demonstrate an account type request during registration without any checkout screen.
2. Create/join a public room as Standard, then share/download a photo.
3. Approve the Premium request as an admin, then create a private room and show assistant scope refusal and confirmed room action.
4. Use a Photographer account to edit its profile and respond to a booking request.
5. Close with optional two-step 2FA login, authorized upload delivery, CORS, user-friendly failed-login protection, and environment-variable handling.

## Troubleshooting

| Problem | Check |
| --- | --- |
| MongoDB connection fails | `MONGO_URI`, Atlas credentials, and network allowlist |
| CORS blocks the web app | Exact frontend origin in `CLIENT_URL` |
| AI is unavailable | Premium/Photographer account type and backend `OPENAI_API_KEY` |
| AI refuses a general question | Expected behavior: it handles PixRoom+ only |
| Private room creation is denied | Request Premium User access and have an administrator approve it |
| Photos cannot display/download | Room membership and persistent readable `UPLOAD_DIR` |
| Frontend calls wrong API | Set `VITE_API_URL` before `npm run build` |
