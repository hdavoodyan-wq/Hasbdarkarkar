# Factory inventory

Read-only provenance: GitHub repository metadata returned template_repository.full_name = hdavoodyan-wq/app-factory. Local VERSION = 1.0.0; initial application repository revision 0646c18. Independent kit snapshot and generated app/factory.json pin the starting inputs.

27 discovered skills: ai-agent-architecture, android-development, api-integration, automated-qa, capacitor-integration, dashboard-design, database-architecture, debugging, design-system, education-design, game-design, github-management, iranian-app-monetization, mobile-interaction, offline-first, performance, persian-rtl, premium-ui, project-initialization, project-memory, release-management, security, software-architecture, token-optimization, visual-accessibility, web-development, website-design. Phase selection in PROJECT.md.

| Component                 | Reuse decision                                                                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| persian-locale            | Copied by bootstrap for Persian date/Tehran formatting. rial formatter uses IRR; implement separate exact toman presentation.                                                        |
| theme, mobile-navigation  | Candidates for theme choice and aria-current in Phase 1.                                                                                                                             |
| search                    | Normalization examples only. Use indexed queries instead of filtering every record in memory.                                                                                        |
| local-database            | Draft/notes IndexedDB example; production ledger requires native SQLite and full relational contracts.                                                                               |
| offline-queue, audit-log  | Factories for small event objects. Persistence, transaction atomicity, actor/tenant scoping and replay require product adapters.                                                     |
| backup-restore            | Envelope validator only. Add authenticated encryption, staged recovery and device-transfer proof.                                                                                    |
| reports-pdf, excel-export | HTML table and escaped CSV helpers respectively. Real shaped PDF and XLSX require separate implementations and round-trip tests.                                                     |
| Other available modules   | admin-dashboard, advertising, auth, campaigns, cloud-sync, errors, in-app-purchases, notifications, permissions, secure-api, settings, subscriptions. Assess only in relevant phase. |

No dedicated financial ledger component. No production service inferred from a module name.
