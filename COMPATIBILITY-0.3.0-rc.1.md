# DSH 0.3.0-rc.1 accessibility checks

[简体中文](COMPATIBILITY-0.3.0-rc.1.zh.md)

The `0.1.4-alpha.2` companion stays private in npm metadata. Use omdsh-dev/dsh-accessibility-core at [e8e70f16fad2bd37b8d1415030f178ef67ac5fc4](https://github.com/omdsh-dev/dsh-accessibility-core/commit/e8e70f16fad2bd37b8d1415030f178ef67ac5fc4), based on the upstream `dsh-v0.3.0-rc.1` tag. The stock package has the same version. The labs check Git identity and reject modified sources.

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

## Verified scope

- The official build passed 11 gates. Across 59 affected Web test files, 325 tests passed and 5 were skipped.
- Five assembled tests passed across Chromium, Firefox and WebKit. Chromium exercised 17 settings checks, redacted export and explicit reading-view loading and clearing. All three engines exercised 320 and 640 CSS pixel widths, focus visibility and reduced motion.
- The CLI ran success, failure, invalid argument, JSON and terminal output checks with a mock server. Completion, stop, failure, question, plan and approval labs passed startup and cleanup checks.
- The [authoring replay](automated-evidence/authoring-agent/2026-12-14-dsh-0.3.0-rc.1-e8e70f16fa-lab-255e835f92.json) used six locally packed modules. Separate keyboard-driven browser checks confirmed the exact edit on one-time approval and an unchanged file on rejection. The five DSH-dependent authoring packages are local candidates with no public installation target.

## Evidence limits

Browser checks use synthetic history for keyboard selection and the reading view. The lab smoke test covers startup and cleanup only. CLI tests use a local mock server. VoiceOver, NVDA and disabled-developer task results remain open. Keep sign-in URLs, tokens, personal paths and real sessions out of public reports. Authoring tools have a separate baseline and evidence record.
