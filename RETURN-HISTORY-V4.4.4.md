# ResiTrack ERP 4.4.4 — return scan history by date and WhatsApp sharing

## Requested feature
Retur now has Hasil scan retur per tanggal above the existing reconciliation overview. Pick a local scan date, Hari ini, or Semua tanggal, and select Retur diterima fisik or Laporan retur/gagal kirim. Default type follows the operational scan mode but the history selector does not change that scan mode. The operational reconciliation lists below retain their all-date totals.

Read-only history uses the existing append-only return facts and their original scan/source timestamp, never record.updated or a provider event. It counts a waybill once per local date and type, retains real historical receipts even after later status/link/archive changes, and can use an existing receivedAt as a legacy fallback only when a receipt event is unavailable. It does not invent a physical receipt from a return report, courier DELIVERED, metadata edit, or original/new-waybill link. Marketplace labels use the currently saved classification; the UI/export says so. History cannot recover data absent from the owner's stored events/receipt facts.

## Share behavior
- Bagikan ke WhatsApp opens an inline message preview; Buka WhatsApp then opens a pre-filled wa.me message with no hard-coded recipient. The user selects a recipient and presses send in WhatsApp. No background message, external API key, WhatsApp Business integration or automatic send is used.
- Large lists are split into explicit numbered parts of up to 25 rows with a conservative encoded-size budget. All parts together contain every selected row, never only the first visible page or a silently truncated list.
- Bagikan file lengkap uses the phone's native share sheet with a complete TXT file where the browser supports file sharing. The user can choose WhatsApp there. If unsupported/blocked, use Unduh TXT and manually attach it. Cancelling sharing does not trigger a fallback send or download.
- Only report kind/date/count, tracking numbers, marketplace and scan timestamps are included. Customer name/address/phone, freeform notes, Auth tokens and backend keys are excluded. Unacknowledged local changes are explicitly flagged in the UI and export. Opening a date does not upload any report. Preview/empty/not-ready data cannot be shared.
- New history component resets by owner account and uses standard responsive controls, 16px inputs and 44px touch targets.

## Scope and verification
Only new returnHistory.js/ReturnScanHistory.jsx plus App integration/version and login-version text changed. Existing camera/audio/prefix routing/daily intake/Pending/pickup/return-link workflow, backend, database, SQL, Auth/RLS, Binderbyte and KasirKita remain unchanged. No data was deleted/migrated and no actual WhatsApp message was sent.

Production build and all 14 mocked suites passed. New tests run in Asia/Jakarta and UTC and cover midnight/original restored dates, duplicates, type separation, retained historical archive receipts, legacy fallback, latest-edit/tracking exclusions, no state mutations, privacy-safe output, complete 307-waybill numbered WhatsApp parts, encoded message URLs, complete TXT payload/filename, native-share cancellation and unsupported/error handling, owner/read-only/empty guards and unchanged hidden audio controls. Existing 13 regression suites passed.

Not verified on physical devices: WhatsApp installed-app/deep-link behavior, native share/file chooser, actual message/file delivery, camera/audio, real login/email/two-phone cloud sync. No provider calls were made. Installer preserves old assets, checks the reviewed previous entry and every manifest hash, installs web/source files only and requests Pages publication; it does not execute SQL or activate backend services.
