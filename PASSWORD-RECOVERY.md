# ResiTracking 3.1: password recovery

## User flow
1. On Masuk choose Lupa kata sandi?. Enter the existing app email and choose Kirim tautan pemulihan.
2. Open the newest recovery email link. The application recognizes the Supabase type=recovery fragment before showing either the ordinary login or existing signed-in workspace.
3. Enter and confirm the new password (minimum eight characters and any stronger server policy), save, and return to Masuk. Use the new password on other devices when login is requested.

No account recreation or parcel-data migration is needed. No tables, policies, SQL, Supabase settings, or KasirKita application files are modified. Supabase Auth is shared at the project level: if the same email account is used for KasirKita in this project, that account's password also changes. Data and existing per-account outboxes are preserved.

## Email/redirect prerequisite
The browser calls the project's public POST /auth/v1/recover with redirect_to=https://radenrohman28-spec.github.io/RESITRACKING/. If this exact URL is not already allowed, the project owner must ADD it in Supabase Authentication > URL Configuration > Redirect URLs. Do not replace KasirKita's shared Site URL. No dashboard credentials or admin secrets are required by the app.

This menu cannot bypass Supabase email limits or fix an unconfigured mail provider. The UI distinguishes email quota errors from generic request throttling, does not claim delivery based only on HTTP acceptance, and blocks rapid resend for at least 60 seconds (or longer if Retry-After is supplied). Check Auth Logs/SMTP if mail remains absent. Do not repeatedly register the account, disable confirmation globally, or share recovery URLs/tokens.

## Safety
- Only the bearer token obtained from the email recovery link authorizes PUT /auth/v1/user; no service_role or admin keys.
- Recovery tokens are removed from the address bar and kept only in memory and this tab's sessionStorage until completion/expiry/cancel; they never replace the ordinary login session or enter parcel data.
- The recovery screen overrides an already signed-in workspace; polling is paused during recovery. A new regular sign-in is required afterwards. Existing outbox/legacy data is not deleted.
- Expired/invalid links, mismatching confirmation, weak/same passwords, and server throttling have user-facing errors. Passwords are never stored in browser storage or logged by the app.

## Verification
Passed the prior simulated-server regression suite (two-phone sync, cache isolation, offline queue, conflicts, cancellation/physical return receipt, and safe Excel matching), plus dedicated password recovery simulations: exact endpoint/redirect, neutral send response, cross-reload cooldown, Retry-After, existing-session isolation, URL sanitization, tab-local recovery, paused sync, confirmation and backend policy failures, authenticated password PUT, token cleanup, outbox preservation, and invalid/expired/no-token rejection. Build passed. No real user's password was changed and no real recovery email was requested during tests. Live email delivery, Supabase redirect allowlist, and the owner's end-to-end recovery must still be verified.

The install workflow downloads a one-time signed build archive and checks each file's SHA-256 before committing. The archive URL expires; installed application files do not depend on it.
