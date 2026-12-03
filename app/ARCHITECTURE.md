# معماری حساب‌یار کارگر

## مالکیت ماژول‌ها

The bootstrap output in www is the factory smoke fixture. Phase 1 introduces Vite source in src and targets dist as Capacitor webDir only after verifying the build. Proposed layout under app:

    src/ui/{navigation,components,screens}   Persian interaction, validation feedback
    src/features/{people,notebooks,work,payments,transport,receipts,reports}
    src/application                        commands, authorization, confirmation, unit of work
    src/domain/{money,rates,ledger}         pure calculation and posting rules
    src/ports                              repository, device and synchronization contracts
    src/adapters/{sqlite,indexeddb,native,http}
    migrations/sqlite                      append-only numbered native migrations
    tests/{unit,contracts,e2e,android}      common vectors and separate platform checks
    android                                Capacitor-generated in Phase 1
    server                                 Phase 7 REST, PostgreSQL and migrations
    admin                                  Phase 8 separately built Persian web frontend
    docs                                   product baseline, model and financial decisions

Dependencies point inward. UI → command handler → domain + injected ports. Queries expose projections. Domain imports no DOM, Capacitor, DB or HTTP APIs. Device capabilities report unavailable/denied/failed/succeeded distinctly. Browser preview explicitly identifies its platform. Native SQLite open failure gives a recoverable error and recovery/export actions.

RegisterWork(bookId, expectedVersions, commandId, input) obtains applicable rules, previews exact amounts, requires user confirmation, rechecks versions and commits work, rate snapshot, balanced journal, audit and outbox atomically. Duplicate command with identical content returns original result. Reuse with different content fails. UI success follows durable commit. ListBalances(bookId, filters, cursor, limit) keyset-paginates by normalized name and UUID. GetReceipt returns immutable issue data. No unscoped financial query.

Native candidate @capacitor-community/sqlite requires evidence of active maintenance and compatibility with the locked Capacitor 8 line, Android SDK and 64-bit-safe binding before selection. Use string transport for amounts and checked integer casts where the bridge uses JS Number. Browser IndexedDB multi-store transactions enforce the same checks. Alternative SQLite WASM on OPFS reduces duplicated constraints but introduces WebView/browser support and migration costs. Switching browser engines requires versioned export/restore and contract parity.

Sync claims a durable outbox entry with a bounded lease. Retry retains operation UUID, base version and payload hash, with capped exponential backoff and jitter; preserve failed items. Server transaction checks authenticated tenant, operation key + hash, expected version and exact ledger posting, persists business change and replayable response together. On lost acknowledgement replay returns original result. Advance pull cursor only in same local transaction as applied changes. Concurrent edits retain both versions for review. Financial conflicts require correction postings. No pending queue starts uploading until explicit account linking and confirmation of notebook ownership.

Backup snapshots bind schema version, app identity, attachment hashes, export time and counts to authenticated encrypted contents. Verify recovery credentials independently of device Keystore for device transfer. Before restore decrypt and import into a separate database, validate foreign keys, balanced journals, sequence integrity, attachments and totals, show summary and request confirmation. Keep verified current backup; switch database only after checks with crash-recoverable marker. Pending/replayed sync keys survive restore; fork a new device identity. Financial use requires a tested export/restore round-trip first.

See docs/DATA_MODEL.md and docs/FINANCE.md. Schema definitions are design contracts; phase-specific migrations follow their own acceptance gates.
