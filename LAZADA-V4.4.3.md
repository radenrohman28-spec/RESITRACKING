# ResiTrack ERP 4.4.3 — Lazada default for other resi

Owner policy (not marketplace API verification): SPXID/ID → Shopee; JY/JX and the additionally listed JDCV/SX/X → TikTok Shop; remaining valid resi → Lazada. Exact saved/imported marketplace and manual corrections, including explicit unknown, win. Saved confirmed J&T still routes to TikTok when no marketplace has been assigned. No additional courier is inferred from Lazada, JDCV, SX or X. Invalid/empty values are rejected, not counted as Lazada.

The rule is applied through Auto isi for camera, typed/hardware entry, batch paste and CSV using the common recordAutoERP path. Manual mode is preserved. Accepted Scan Resi intake increments that marketplace's unique daily count. Same-status duplicate scans do not add another parcel or intake and retain the distinct duplicate sound. On an intentional re-scan only, legacy unclassified resi may receive a metadata-only update to the applicable marketplace; receipt time/status, prior history and parcel count are preserved. Opening the app does not run a bulk data migration.

The existing generic provenance value prefix is retained to mean an automatic shop rule, including this fallback, so no schema/parser/backend change is needed. UI explicitly labels the result as the owner's rule rather than verified marketplace data.

Only erp.js, App.jsx rule text/version, and CloudUI.jsx version changed. Camera/audio, workflow, pickup, returns, durable outbox, Auth/RLS, tracking backend, SQL and KasirKita are unchanged. Binderbyte was not activated or called. No account data was deleted or migrated.

Production build and all 13 simulated suites passed. New tests cover case/whitespace normalization, listed Shopee/TikTok exceptions, remaining valid resi → Lazada, invalid input rejection, no false courier, unique marketplace counts, duplicate no-op, unchanged warehouse transitions, precedence of saved/imported/manual/explicit-unknown classification, legacy metadata-only re-scan, physical receipt preservation, mixed CSV row handling, simulated server reload/second-device and backup. New suite passes under Asia/Jakarta and UTC. Existing mock cloud/camera/audio/recovery/workflow/Edge tests also passed.

Not verified: physical phone camera/speaker, actual login/email and authenticated two-phone live sync. Repository installer checks the reviewed old entry and a pinned manifest/all file checksums, preserves old assets, writes web/source files only and requests Pages publication. SQL is not executed and no backend secrets/configuration are changed.
