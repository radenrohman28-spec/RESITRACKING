# ResiTrack v4.2 — camera reference and automatic shop prefix hints

## Camera
Wide 1.45:1 rounded camera view, static thin red center guide and accessible circular close button in the top-right, matching the supplied screenshot. Decoding uses the full camera frame, not a fake success animation. Rear-camera preference, device selection, permission/retry errors, close/background/navigation cleanup, intentional duplicate feedback and separate success/duplicate/error sounds remain. Images stay on-device. Physical camera/audio testing is still required.

## Automatic attribution
Auto isi marketplace & ekspedisi defaults on. Exact saved tracking-number metadata takes precedence. Only when matching metadata is absent are the owner's shop-specific rules used:
- SPXID / ID: estimated Shopee and Shopee Express. These are unverified shop heuristics, especially the broad ID prefix, not official marketplace/courier proof.
- JY / JX: estimated J&T Express only. J&T is a courier and does NOT establish Shopee, TikTok Shop or Lazada. Marketplace remains unknown unless matched saved data identifies it.
- Other prefixes: marketplace/courier unknown unless matched to saved data.

Results show whether the attribution is a prefix estimate; saved provenance is persisted in the existing event source. Marketplace cards update from actual accepted scans; no manual quantity entry is needed. Unknown sources have an explicit Marketplace belum diketahui count/list. Camera, typed/hardware and bulk-paste inputs use the same routing. In auto mode, market buttons select the list to inspect; disabling Auto makes the chosen market the manual default. Scanning in auto mode does not silently fall back to whichever marketplace button happens to be selected.

The prefix hint may say the owner commonly sees returns with that pattern, but does not set received-return status. Status follows the selected operational menu; only scanning in physical-return mode records a physical receipt. No different original/return tracking numbers are automatically linked.

## Corrections and safety
Paket > detail > Koreksi marketplace & ekspedisi permits a manual correction, including explicitly unknown. This appends history and preserves status, original receipt/warehouse/pickup timestamps and parcel count. A manual correction overrides later prefix guesses. Daily counts use unique scanned tracking numbers and current saved classification, so a correction moves attribution without creating another scan or adding a second marketplace count. Metadata-only corrections do not count as scans. Existing same-status duplicates remain no-ops with the separate duplicate tone.

No SQL/schema/RLS/Auth/email settings changed; no owner data was deleted and no KasirKita files were changed. JSON backup validation now allows up to 1,000 source characters so prefix provenance survives roundtrip. Old account data remains; this is not recovery of the old Playground database. Login/email issues are not claimed resolved. Binderbyte and official marketplace APIs remain inactive; there is no API call or secret in this change.

## Validation
Build and all existing simulated cloud/lifecycle/camera/recovery/scan/audio/v4/CSV suites passed. New prefix integration simulations passed for SPXID/ID estimates, JY/JX courier-only unknown marketplaces, normalization, no-op duplicates and stable counts, exact-match priority, mixed-prefix batch routing, manual corrections including unknown, preserved physical receipt time, second simulated device, metadata backup roundtrip, and camera configuration. No physical HP camera/audio check, live authenticated Supabase RLS/write check, true two-phone sync, screenshot/pixel comparison or Binderbyte call was performed.

Installer checks reviewed prior index and each file SHA-256 before changing the application, retains older assets, then requests Pages publication. A temporary signed archive is used only for delivery; the installed application does not depend on the archive URL.
