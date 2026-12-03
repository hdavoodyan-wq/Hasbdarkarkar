---
name: database-architecture
description: Design local storage, migrations or optional sync.
---

Keep storage behind the repository interface. Version schema upgrades and perform writes transactionally. Test reopening a populated previous version. For cloud sync specify ownership, retry identity and conflict handling before adding a backend.

For the detailed checklist consult [the relevant standard](../../../standards/engineering.md).
