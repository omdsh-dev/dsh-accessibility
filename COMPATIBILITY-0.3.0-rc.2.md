# DSH 0.3.0-rc.2 accessibility checks

[简体中文](COMPATIBILITY-0.3.0-rc.2.zh.md)

The `0.1.4-alpha.3` companion stays private in npm metadata. Use omdsh-dev/dsh-accessibility-core at [36d015e5a8f6f18fbe5fcf29bbf2759ae0554c61](https://github.com/omdsh-dev/dsh-accessibility-core/commit/36d015e5a8f6f18fbe5fcf29bbf2759ae0554c61), based on the upstream `dsh-v0.3.0-rc.2` tag. The stock package has the same version. The labs check Git identity and reject modified sources.

## Reproduce

Use Node.js `^24.22.3 || >=26.13.1` and pnpm `11.28.5` with clean sibling checkouts. In the core checkout select the commit above, then run `pnpm install --frozen-lockfile`, `pnpm run build:official` and `pnpm --dir apps/web exec playwright install chromium firefox webkit`. In the companion checkout run these commands in order.

```sh
pnpm install --frozen-lockfile
pnpm run check:peers
pnpm run typecheck
pnpm test
pnpm run build
node scripts/verify-assembled-baseline.mjs ../dsh-accessibility-core .
pnpm run test:assembled ../dsh-accessibility-core . chromium,firefox,webkit
pnpm run lab:at ../dsh-accessibility-core . none 500
pnpm run lab:cli ../dsh-accessibility-core
```

## Verification scope

- Exercise session selection, explicit reading, focus restoration, narrow layouts and reduced motion across Chromium, Firefox and WebKit. Chromium also checks 17 diagnostics and redacted export. The reading view axe scan excludes color contrast.
- Check the CLI with a local mock service for success, failure, invalid arguments, text and JSON. Launch each of the six [live scenarios](AT-LIVE-LAB.md) separately. Timed runs check setup and cleanup only.
- [Authoring replay](AUTHORING-AGENT-LAB.md) and [edit approval](AUTHORING-AT-LAB.md) need six local packages. The five DSH-dependent packages target `0.1.0-alpha.3`. The independent testkit stays at `0.1.0-alpha.0`. The launchers reject stock builds with the same version. Test allow-once and rejection separately.
- Preserve [previous results](COMPATIBILITY-0.3.0-rc.1.md) on their original commits. Use the [rc.2 authoring schema](AUTHORING-AGENT-LAB-0.3.0-rc.2.schema.json) for this run.
- At 320 CSS pixels, traverse all reading buttons with Tab and Shift+Tab. Include Option on macOS WebKit. Check that the composer notice leaves the focused control visible. Interrupt an isolated Chrome lab with Control+C and check that its temporary profile is removed.
- [DSH 0.3.0-rc.2 replay](automated-evidence/authoring-agent/2026-12-14-dsh-0.3.0-rc.2-36d015e5a8-lab-722bf2423f.json). The fixture gained a button name and an image alternative. Automated findings fell from two to zero. All eleven manual checks remain open.

## Human verification

Use the [disposable AT lab](AT-LAB.md) and [core task list](AT-CORE-LAB.md) to record actual speech or braille, focus and task outcomes. VoiceOver, NVDA and disabled-developer results remain open. Exclude sign-in URLs, tokens, personal paths and real sessions.
