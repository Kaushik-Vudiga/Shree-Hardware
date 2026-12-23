# Shree Hardware

Single-seller hardware store for online retail and approved wholesale. One stock location, local delivery, quotation requests. **Local development and synthetic demonstration only.** Keep external payment, messaging, media and proof collection disabled. No production deployment.

Start with [AGENTS.md](AGENTS.md), [Antigravity handoff](docs/ANTIGRAVITY_HANDOFF.md), [Phase 8 brief](docs/PHASE_8_BRIEF.md) and [Windows setup](docs/SETUP.md). Continue on `feat/initial-fullstack-build` and [draft PR 1](https://github.com/Kaushik-Vudiga/Shree-Hardware/pull/1). The original prompt sequence is historical.

## Local checkout

Use Node 24.19.0, npm 11.17.0, Docker Desktop with Linux containers and PowerShell. On a fresh checkout run from the root, checking each result.

```powershell
npm ci
npm run db:up
npm run generate
npm run db:migrate
npm run check
npm run integration
npm run e2e
npm run dev
```

Visit http://127.0.0.1:3000 and http://127.0.0.1:4000/api/v1/ready. Stop servers before tests or another build. See [isolated demo](docs/SETUP.md#isolated-manual-demonstration) for ports 3100 and 4100. Never use real credentials or customer documents. Keep generated local environment files, backups and test outputs private.

- [Status](docs/IMPLEMENTATION_STATUS.md), [test report](docs/TEST_REPORT.md), [coverage](docs/REQUIREMENTS_TRACEABILITY.md) and [audit](docs/ENGINEERING_AUDIT.md)
- [Backend readiness](docs/BACKEND_READINESS_REPORT.md), [component and API inventory](docs/COMPONENT_AND_ROUTE_INVENTORY.md), [UI plan](docs/UI_REFINEMENT_PLAN.md) and [Antigravity brief](docs/ANTIGRAVITY_CONTINUATION_BRIEF.md)
- [Recovery and performance](docs/RECOVERY_AND_PERFORMANCE.md), [owner decisions](docs/OWNER_CONFIGURATION_CHECKLIST.md) and [release gates](docs/FINAL_HARDENING_PLAN.md)

## Source package

- AGENTS.md: execution contract and priority rules.
- specifications/: full source transcription plus focused chapter extracts and DB01/DB02 addendum. Full master includes original Antigravity prompts; revised Codex execution policy takes precedence only for the authorized initial build.
- source-material/: original DOCX and unchanged reviewed database ZIP plus extracted source. Copy schema into implementation paths, never edit originals.
- design-references/: 53 original PNGs organized by subject, including older alternatives; manifest maps each filename. No mockup is a source of real product facts.
- prompts/: initial build, optional review and continuation.
