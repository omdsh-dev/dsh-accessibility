# Automated evidence archive

[简体中文](README.zh.md) | English

This directory archives reviewed, exact-revision machine evidence. It is intentionally separate from [`evidence/`](../evidence/README.md), which is reserved for consented, de-identified human records.

[DSH 0.3.0-rc.2 replay](authoring-agent/2026-12-14-dsh-0.3.0-rc.2-36d015e5a8-lab-722bf2423f.json) uses the [rc.2 schema](../AUTHORING-AGENT-LAB-0.3.0-rc.2.schema.json). The fixture gained a button name and an image alternative. Automated findings fell from two to zero. All eleven manual checks remain open.

The [DSH 0.3.0-rc.1 replay](authoring-agent/2026-12-14-dsh-0.3.0-rc.1-e8e70f16fa-lab-255e835f92.json) uses its [versioned schema](../AUTHORING-AGENT-LAB-0.3.0.schema.json). In a disposable page the repair addressed a missing button name and image alternative. The second automated audit reported zero failures. All 11 manual review items remain open.

`core-browser/` contains `dsh-core-browser-non-at` records validated by [`CORE-BROWSER-EVIDENCE.schema.json`](../CORE-BROWSER-EVIDENCE.schema.json) and the repository test suite. A `pass` proves only the recorded headless browser checks on the exact DSH revision and environment. It is not assistive-technology, real zoom, Windows High Contrast, WCAG conformance, or disabled-user evidence.

`authoring-agent/` contains `dsh-a11y-authoring-agent-lab` records. The historical DSH alpha.2 record uses [`AUTHORING-AGENT-LAB.schema.json`](../AUTHORING-AGENT-LAB.schema.json); the archived DSH `0.2.0-rc.2` record uses the separate [`AUTHORING-AGENT-LAB-0.2.0.schema.json`](../AUTHORING-AGENT-LAB-0.2.0.schema.json). Both retain the `0.1.2-draft` evidence protocol. Each binds a six-fresh-tarball real product replay to exact DSH, composition, and lab revisions and checks the eleven-row unresolved author-review plan in both persisted scans. Neither is model-reasoning, assistive-technology, disabled-author, or WCAG conformance evidence. The current record binds core `19ea4ee861`, lab `e0161fca0e`, and the unpublished alpha.1 composition; it does not imply that these packages are publicly released.

The separate core `1d321f2053` / lab `d2c2e2f753` authoring-loop record is also retained. That run uses byte-identical short-name tarball copies to avoid the pnpm long-cache-filename installation failure. It and the preceding run remain bound to their own sources, with the same unpublished and non-AT evidence boundaries.

The archive retains the first reviewed `33eb2d9e1e` record, the separately regenerated `5803bfcfdd` record for the exact primary-campaign candidate, the independent `21859d968c` report for the initial DSH `0.1.2-rc.1` accessibility port, and the `1e7f105934` report after the queue snapshot portability fix. The DSH `0.2.0-rc.2` candidate has independently generated `ecef752eb2`, `7042120c03`, `1001be8032`, `19ea4ee861`, `1d321f2053`, and `9efb400069` reports, each with 40 passed checks and two browser-capability skips. These do not change the first human campaign's version or evidence boundary. Later commits do not inherit any result automatically.

Do not edit a generated record to make it pass. Regenerate it from clean exact source commits, review its limitations, copy it byte-for-byte, and keep prior failures or partial records when they explain a barrier.
