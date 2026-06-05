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

## App Store readiness
- Clients are never charged in-app, so Apple/Google in-app purchase rules do not apply to the $25/mo clinic fee (external B2B payment is allowed).
- Production deployment will require: privacy policy URL, support URL, app icon set, store screenshots, age rating, and (recommended) push notifications (Emergent-managed) for appointment status — to be added on user request.

## Known limitations (intentional for MVP)
- Real-time chat is implemented via 3s polling (not WebSockets) for Expo Go compatibility.
- Map UI is not rendered; GPS sorting works via lat/lng query params. A native build is needed for react-native-maps.
- PayPal flow is manual (paypal.me); subscription only auto-confirms locally and awaits admin verification.
- Clinic photo upload UI is not built; backend accepts base64 array on PATCH /api/clinic/me.
