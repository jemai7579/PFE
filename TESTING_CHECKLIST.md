# PixRoom+ Testing Checklist

Audit date: 2026-05-29

## Automated Checks Run

- `npm run lint` - PASS
- `npm run build` - PASS with non-blocking Vite chunk-size warning
- API health check - PASS
- Admin API login - PASS
- Production env import with `NODE_ENV=production` and `JWT_SECRET` - PASS

## User Flows Tested By Live API

- Register standard users - PASS
- Login admin through dedicated admin endpoint - PASS
- Normal user denied admin API access - PASS
- Create public room - PASS
- Standard user denied private room creation - PASS
- Join room by code - PASS
- Add room comment - PASS
- Upload image - PASS
- View protected photo - PASS
- Download room ZIP - PASS
- Search users - PASS
- Send friend request - PASS
- Accept friend request - PASS
- Invite accepted friend to room - PASS
- Accept room invitation - PASS
- Create support request - PASS
- Register photographer access request - PASS
- Admin sees pending subscription request - PASS
- Admin approves photographer request - PASS
- Photographer login has photographer tools - PASS
- Marketplace lists photographers - PASS
- Save photographer - PASS
- Send booking request - PASS

## Admin Flows Tested By Live API

- Admin dedicated login - PASS
- Admin current session - PASS
- Admin stats - PASS
- Admin user search/filter - PASS
- Block user - PASS
- Blocked user cannot login - PASS
- Blocked user token receives `403` - PASS
- Unblock user - PASS
- Grant access days - PASS
- AI settings load - PASS

## API Security Checks

- Missing/invalid admin role blocked from admin endpoints - PASS
- Blocked user cannot authenticate - PASS
- Blocked user cannot continue using existing token - PASS
- Upload accepts valid PNG - PASS
- Private room requires Premium/Photographer account type - PASS

## Frontend Checks

- `/admin/login` loads - PASS
- `/admin/*` routes are separated in router - PASS by code inspection
- Admin sidebar has only platform-management links - PASS by code inspection
- Normal sidebar has no admin links - PASS by code inspection
- Tables use horizontal overflow handling - PASS by code inspection
- Mobile sidebars lock body scroll while open - PASS by code inspection

## Deployment Checks

- `.env` ignored by Git - PASS
- `uploads` ignored by Git - PASS
- Production JWT secret required - PASS
- Production CORS configurable by `CLIENT_URL` - PASS
- Frontend API URL configurable by `VITE_API_URL` - PASS

## Manual Browser Checks Still Required

- Inspect all public pages on 375px, 768px, 1366px, and wide desktop.
- Register/login/logout through browser UI.
- Test photo upload from browser file picker.
- Test admin dashboard tables on mobile with real data.
- Test support, settings, and assistant error states.
- Test invalid room code and invalid login UI messages.
- Test OpenAI missing-key assistant fallback from UI.
- Test production deployed URLs after hosting is configured.
