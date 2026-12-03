# Trust boundaries

Local actor belongs to one workspace. Switching notebooks changes every query scope. Keep identity reuse within the same tenant. Use parameterized statements and whitelisted sort columns. Render user fields as text. Validate attachments by size/content, keep in private storage and share time-limited grants. Native keys and tokens belong in Android Keystore-backed storage. Biometric/PIN gate must cover resume, deep links, export and sensitive screens. A UI lock alone does not encrypt data.

Local app-private database, authenticated encrypted portable backups with a user-controlled recovery secret, vetted KDF and nonce handling. Verify before replacement and test interrupted restores. Do not promise tamper resistance against a compromised device. Posted/audit history is append-only through normal APIs; retain actor and reversal chain on sync.

HTTPS to versioned API. Scope access server-side using tenant membership and role; object-level checks on every nested resource and blob. Marketing receives eligible audiences and consented offer submissions only. Segmentation uses coarse voluntarily provided profile/activity; no accounting amounts, private notes or full phone lists. Audit privileged changes, minimize logs and redact tokens and phone numbers.

Rate-limit OTP, expire and single-use challenges. Store SMS credentials and purchase verification secrets server-side. Verify marketplace purchase ownership and replay protection before issuing signed entitlements. Preserve read/export access offline or after expiry. No cloud deployment, signing material or production credentials in bootstrap. Review dependency provenance, permissions and native backup inclusion before release.
