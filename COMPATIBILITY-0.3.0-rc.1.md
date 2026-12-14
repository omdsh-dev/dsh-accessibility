# DSH 0.3.0-rc.1 accessibility checks

[简体中文](COMPATIBILITY-0.3.0-rc.1.zh.md)

The `0.1.4-alpha.2` companion stays private in npm metadata. Use omdsh-dev/deepseek-harness at [e88b38155d13df569d3e53894271c35234c1ed67](https://github.com/omdsh-dev/deepseek-harness/commit/e88b38155d13df569d3e53894271c35234c1ed67), based on the upstream `dsh-v0.3.0-rc.1` tag. The stock package has the same version. The labs check Git identity and reject modified sources.

## Reproduce

Use Node.js `^24.22.3 || >=26.13.1` and pnpm `11.28.5` with clean sibling checkouts. In the core checkout select the commit above, then run `pnpm install --frozen-lockfile`, `pnpm run build:official` and `pnpm --dir apps/web exec playwright install chromium firefox webkit`. In the companion checkout run these commands in order.

```sh
pnpm install --frozen-lockfile
pnpm run check:peers
pnpm run typecheck
pnpm test
pnpm run build
node scripts/verify-assembled-baseline.mjs ../deepseek-harness .
pnpm run test:assembled ../deepseek-harness . chromium,firefox,webkit
pnpm run lab:at ../deepseek-harness . none 500
pnpm run lab:cli ../deepseek-harness
```

## Evidence limits

Browser checks use synthetic history for keyboard selection and the reading view. The lab smoke test covers startup and cleanup only. CLI tests use a local mock server. VoiceOver, NVDA and disabled-developer task results remain open. Keep sign-in URLs, tokens, personal paths and real sessions out of public reports. Authoring tools have a separate baseline and evidence record.
