# ResiTrack ERP 4.1 — Paket, Retur and PRD reference completion

Requested from the user's latest screenshots and phase 2–5 text. Supersedes the previously prepared but not approved v4.0 interface installation; includes its orange/red mobile layout, dashboard, warehouse and pickup workflow and on-device scanning enhancements.

## Newly completed
- Paket: case-insensitive tracking/notes/carrier/marketplace search, marketplace counts including explicitly unfilled legacy metadata, local-date filter based on first record creation, and real operational status filters. Filters combine, reset, group by first-record date, paginate and open the existing parcel detail/history. No existing data is rewritten by filtering.
- CSV: exports all matching rows, not only the current visible page, with UTF-8 BOM, RFC-style quoting, multiline handling, existing timestamps, metadata and manual source indication. Spreadsheet-formula prefixes are neutralized; numeric-only tracking numbers receive an apostrophe to preserve leading zeros and long numbers. CSV is a report, not a full history backup. JSON backup/restore and shipment-file imports remain accessible.
- Retur: Sinkronisasi Retur, scan by camera/hardware/typed/bulk entry, actual waiting/physically-received totals, separate searchable lists and actual physical receipt dates. Unmatched received parcels are explained without calling them lost. Existing marketplace/carrier is retained when another default market is selected during return scanning. Duplicate returns do not reset receipt time or enqueue extra data.
- PRD: actual requirements document matching the reference structure (background, users, current MVP, status lifecycle) plus phases 2–5 supplied by the user. All unavailable integrations are explicitly planned, not live. Account history remains available in an expandable section.

## Phase 2–5 are NOT activated by this release
Phase 2: tracking through a selected provider (Binderbyte / RajaOngkir / KiriminAja subject to capability/account approval), secure backend jobs, Supabase/Postgres and separately authenticated staff roles/workspaces. Existing account-scoped Supabase access is a foundation only; using one account on two phones is not team RBAC.
Phase 3: official Shopee Open Platform and TikTok Shop Partner API store authorization and order/SKU/value sync.
Phase 4: inventory-by-SKU, warehouse goods ledger, historical HPP and per-order P&L/settlement reconciliation. Current package warehouse scans are not goods-stock accounting.
Phase 5: configured WhatsApp/Telegram alerts and reviewed evidence-based claim templates. No notifications or claims are sent by this version. Idle status/unmatched returns are not proof of loss.

No provider API calls, API secrets, OAuth grants, stock/P&L fabrication, lost-package classifier, backend deployment, database schema/RLS changes, new staff access, or KasirKita changes were made. No API credentials are requested by the UI or embedded in browser code. Auth/email problems and old Playground data recovery remain unresolved and are not claimed fixed. Public read-only preview has no user data and cannot write.

## Validation and publication
Build passed. Existing simulated cloud/owner isolation/offline/idempotency/conflict/return/cancellation/import, password recovery, camera lifecycle and scanner audio suites passed. Dedicated v4 workflow tests passed. New reference-screen data tests passed under Asia/Jakarta and UTC for combined filters, stable original-date grouping, unknown legacy metadata, physical-return grouping/order, quoting/multiline/formula-safe/numeric-resi CSV, all-row export beyond pagination, browser Blob download cleanup, honest PRD status, and return metadata preservation.

No pixel/browser screenshot comparison, physical phone camera/audio test, live Supabase authentication/RLS write test, actual two-phone sync test, or real email-delivery test was performed. Installation checks the reviewed previous entry-page hash and all new file SHA-256 values before writing; old assets and data are preserved. The signed archive URL is temporary delivery only; installed assets do not depend on it. Pages publication must still succeed after installation.
