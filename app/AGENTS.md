Read STATUS.md for a handoff, TASKS.md for open work and ARCHITECTURE.md for storage or platform changes. Apply only the relevant skill in .agents/skills.
Web sources live in www. Use npm ci, npm run lint, npm run format:check, npm test and npm run test:e2e. Set CHROMIUM_PATH to an installed Chromium or install the Playwright browser. Use python3 for the local test server.
After native changes run npm run android:sync and ./gradlew assembleDebug from the android directory. Keep generated native code specific to this app. Publish only after explicit authorization.
For a visual change inspect the Playwright screenshot for the affected viewport. Check DESIGN_SYSTEM.md, SECURITY.md or TESTING.md only when relevant. Treat factory.json as the version record for explicitly copied modules.

Read the current phase in STATUS.md. Each next phase requires owner approval. For money changes read docs/FINANCE.md and the affected DATA_MODEL section. Never use starter notes storage for real accounting records.
