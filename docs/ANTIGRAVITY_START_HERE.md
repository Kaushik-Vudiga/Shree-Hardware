# Start here

The project has been developed in Codex and is now being transferred to Antigravity. The handoff document is the primary context source, but the repository and test results are the source of truth.

1. Read AGENTS.md and applicable nested instructions, then [ANTIGRAVITY_HANDOFF.md](ANTIGRAVITY_HANDOFF.md).
2. Read [PHASE_8_BRIEF.md](PHASE_8_BRIEF.md), the master specification, database specification, acceptance matrix, test report and relevant design references.
3. Inspect git status -sb, git log -10 --oneline and the remote feature branch. Verify source and tests before relying on historical claims.
4. Continue on feat/initial-fullstack-build. Preserve architecture, business rules, source materials and applied migrations.
5. Never reset databases, delete Docker volumes or discard user changes. Keep real payments, refunds, messaging and document collection disabled.
6. Test each change locally, record evidence and use incremental commits. Push only to the authorized branch. Keep PR 1 in draft. Do not merge or deploy without explicit authorization.
