# ResiTracking v3

## Requested workflows
- Scan Batal sebelum pickup: a cancellation before carrier collection, separate from returns.
- Scan Retur barang diterima: accept a physically received return even when no shipment entry exists.
- Data > Impor Excel pengiriman: .xlsx, .xls, .csv, sheet and tracking-column selection, validation preview, duplicate report and explicit confirmation. A matching normalized tracking number adds shipment evidence without overwriting receipt, cancellation, notes or history. Different return and original tracking numbers are not automatically linked.
- Retur diterima, pengiriman belum diinput: dashboard count and filter for received returns still missing shipment data.

## Storage compatibility and safety
No SQL, permissions, KasirKita tables, or existing records are deleted or migrated. v3 uses append-only canonical facts in the existing account-scoped resitracking_events table. The constrained v2 resitracking_records.status and event.status values are legacy compatibility fields only: do NOT use them alone for v3 reporting. Derive business status from ordered activity history. Canonical actions: Data pengiriman diinput; Paket berhasil sampai; Retur dalam perjalanan; Dibatalkan sebelum pickup ekspedisi; Retur barang diterima. Shipment-input events never replace operational status. Source preserves original scan time, including offline receipt scans. Old clients should reload to v3 to see the expanded statuses correctly.

Shipment import appends shipment facts, never replaces a whole row. Concurrent initial shipment creation and return receipt safely attach to the same owner+tracking key. The durable per-user outbox, event UUID idempotency and optimistic conflict checking for note edits remain active. Rows with pending changes are reported as skipped by import; retry those after synchronization.

Use the same application account on all phones. Only claim cloud synchronization after the indicator confirms it. Physical two-phone authentication, RLS access, camera scanning and the final live Pages build must still be verified with the owner; passing tests used a simulated server.

## Verification performed
Regression tests: authentication, user isolation, pagination beyond 1000 rows, persistent offline outbox, write/event retries, conflict protection and additive legacy imports.
New integration tests: return-before-shipment, Excel-before-return, cancellation-before-Excel, simultaneous initial creation on two simulated phones, unchanged receipt timestamps and history, note preservation, backup round trip, v2 check-constraint-compatible payloads, CSV leading zeros/quoting/header detection/duplicates/invalid values and receipt retry idempotency.

The install workflow is a one-time checksum-verified delivery. Its signed archive link expires; after installation the committed application files are permanent and no longer need that archive. It does not modify Supabase configuration.
