# ResiTracking 3.3: scan recording and distinct scanner tones

## Requested fix
Camera decoding is no longer presented as a successful save by itself. Camera, USB/Bluetooth keyboard scanners, and typed Enter share one recordScan path. A result is successful only after the chosen status is present in the account's projected record set and the local outbox was persisted. Storage failures produce a warning, not a saved-success tone. Authentication, RLS or first-load failures remain visible and retryable; none bypass account access.

A scan of an existing tracking number with a different explicitly selected status now appends the operational fact immediately, instead of silently stopping at a separate confirmation modal. Same tracking number and same status is a duplicate and never creates another record/event. Entering shipment information later still preserves cancellation, received-return timestamps, notes and prior history. Detail edits remain separate and use existing conflict checks.

## Visible results and synchronization
- Inline result next to camera or manual entry: tracking number, selected status, saved/error/duplicate, and a button to find that tracking number in Data.
- Data navigation resets stale filters; recent records show up to eight items.
- Acknowledged writes stay in the durable outbox until a successful server pull contains both the record and each expected event UUID. This removes the old empty/stale display gap between dequeuing and pulling; a failed pull retains visible scans across reload and retries without duplicate server writes.
- The UI explicitly distinguishes saved on this phone from confirmed in the latest cloud load. A success tone is NOT a promise that synchronization to another phone has finished. Wait for Tersinkron ke cloud.

## Scanner sounds
Generated on-device using Web Audio, no external audio file or video upload:
- Success: two rising high notes after the store accepts the record.
- Duplicate: two falling low notes; data is unchanged.
- Error: one low note; no success claim.
- Storage warning: three low notes; keep the page open and back up/sync.

Tes bunyi unlocks browser audio; the camera button and manual submit also initialize it in a user gesture. Bunyi can be muted, remembered in local preferences. If unsupported/blocked, visual feedback remains, with advice to tap Tes bunyi and check media volume/silent mode. Phone audio policies and speakers can still affect audibility.

Continuous decoded frames are suppressed, not every occurrence of a code forever. Moving the same code out of view for about 1.1 seconds and presenting it again triggers the duplicate response. Scanning another code and returning also works. Failed attempts rearm automatically instead of being permanently excluded by the previous seen set. Invalid decoded strings produce visible errors rather than success.

## Scope and checks
No SQL, auth configuration, table policies, parcel deletion, KasirKita modifications or login bypass. Includes the improved on-device camera controls prepared previously, with permission handling, rear-camera preference, device picker and safe stream shutdown.

Build passed. Existing cloud/cancellation/return/Excel, password-recovery, and camera-control simulations passed. New integration checks passed for camera-to-store immediate visibility, duplicate no-op, new status on existing records, first-load retry, write rejection, storage warnings, failed post-write pull with persistent visible data and reload recovery, continuous-frame gate vs intentional duplicate, and distinct audio frequencies/mute/unlock/unsupported-audio handling. Real Android/iPhone barcode focus, speaker output, authenticated live Supabase access and physical two-phone sync still require owner verification.

Install runs on the workflow-file push or manual dispatch, verifies SHA-256 for each build file, checks the reviewed previous index.html, preserves old assets, then requests Pages publication. The archive link is one-time expiring delivery only; installed files do not depend on it.
