# ClinicBook — Product Requirements (MVP)

A global clinic booking platform (similar to Booking.com but for clinics). Clients discover and book clinics; clinics manage their profile, services, scheduler and chat.

## Roles
- **Client (patient)** – free; browses clinics, books, chats.
- **Clinic** – pays $25/month after a 2-month free trial; lists services, manages appointments and chat.

## MVP Features
- JWT email/password auth with role selection at registration
- Clinic discovery: search + specialty filter, GPS-distance sorting when lat/lng provided
- Clinic detail: photos, info, services & prices
- Booking flow: pick service → date (next 14 days) → time slot
- Client: my appointments (cancel)
- Clinic dashboard: pending / upcoming / history with Accept / Decline / Complete actions
- Chat (polling 3s): client opens chat from clinic page; clinic replies from messages tab
- Clinic services CRUD (add/delete with price & duration)
- Clinic profile edit (name, specialty, location, phone, description)
- Subscription page: PayPal.me/orlko deep link + "I have paid" confirmation that extends paid_until by 30 days (admin verifies manually)
- Trial countdown: 60 days from registration, then status flips to expired

## Tech
- FastAPI + Motor (MongoDB), all routes prefixed `/api`
- Expo Router (file-based), react-native-safe-area-context, @expo/vector-icons
- SecureStore-backed token storage via `@/src/utils/storage`

## Subscription paywall (HARD ENFORCED)
- Backend: any clinic mutation endpoint (PATCH /clinic/me, POST/DELETE /clinic/services, POST /messages from clinic, PATCH /appointments from clinic) returns HTTP 402 when `subscription_status === 'expired'`.
- Frontend: `<PaywallGate />` is mounted at the root of the `(clinic)` tab layout. When status flips to expired, a non-dismissable Modal blocks every clinic screen with:
  - "Pay with PayPal" button → opens `EXPO_PUBLIC_PAYPAL_URL` (paypal.me/orlko/25)
  - "I have paid · Unlock now" button → calls POST /api/clinic/subscription/confirm which extends `paid_until` by 30 days and dismisses the modal.
- Status polls every 30s; client-role users are never blocked.
- Dev helper POST /api/dev/expire-trial flips a clinic to expired (gated by DEV_ENDPOINTS_ENABLED env flag; set to false in production).

## Production readiness
- app.json: bundle id `app.clinicbook.mobile`, iOS usage descriptions for location/photos/camera, Android permissions, adaptive icon background, splash screen.
- JWT secret in backend/.env (rotate on deploy).
- PayPal URL configurable via `EXPO_PUBLIC_PAYPAL_URL`.
- Batched MongoDB lookups in appointment enrichment (no N+1).
- Indexes on users.email (unique), clinics.user_id, services.clinic_id, appointments.client_id+clinic_id, messages.conversation_id.

## Known limitations (intentional for MVP)
- Real-time chat is implemented via 3s polling (not WebSockets) for Expo Go compatibility.
- Map UI is not rendered; GPS sorting works via lat/lng query params. A native build is needed for react-native-maps.
- PayPal flow is manual (paypal.me); subscription only auto-confirms locally and awaits admin verification.
- Clinic photo upload UI is not built; backend accepts base64 array on PATCH /api/clinic/me.
