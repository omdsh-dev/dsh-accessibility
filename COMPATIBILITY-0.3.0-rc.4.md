# DSH 0.3.0-rc.4 accessibility checks

[简体中文](COMPATIBILITY-0.3.0-rc.4.zh.md)

## Stock DSH with just the plugin

Use Node.js `^24.22.3 || >=26.13.1` and pnpm `11.28.5` in the plugin checkout. No core checkout is required.

```sh
pnpm install --frozen-lockfile
pnpm run build
pnpm exec playwright install chromium
pnpm run test:stock
```

The check compares the installed archive’s identity, DSH engine and client peers to the build and running host. After the keyboard checks it stops Web, removes the plugin with the CLI and checks both the dependency and enabled bundle list. This exercises the local archive. Verify the npm alpha separately using the exact version in the README.

The test packs the local build and uses the npm DSH CLI to install the archive in a temporary Web profile. A loopback model creates a synthetic conversation. Chromium checks diagnostic practice, keyboard session selection, Escape, opt-in reading, jump and clear. The test removes its temporary directory and uses no personal accounts, keys or sessions. Human screen-reader results remain pending.

For daily use follow [Install from a checkout](README.md#install-from-a-checkout). Tab to Choose a session in the sidebar and press Enter. Use the arrow keys, Tab to Open session, then press Enter. Escape cancels and restores focus. Titles may be sensitive when sharing a screen. The picker lists nonempty, unarchived main sessions on request, including those under Ungrouped. Refresh and select again if a session changes.

Tab to Accessible view and press Enter, then activate Load reading view. Browse record headings or use Jump to latest completed assistant response. Clear reading view and return restores focus to the load button and leaves the original session intact.

## Checks that require the core patch

Stay in Chat. Navigate by level-two headings for user messages and responses, or level-three headings for code cards. Tab to **Jump to latest completed assistant response** and press Enter to focus the final text of a completed turn in loaded history. Read an approval without answering it. Only activate a decision button after checking its scope and the remember option. The reading tab remains optional.

On either build the companion skips interrupted, superseded and tool-only responses. If older messages fail to load, it reports the failure. The stock build keeps its own approval and keyboard behavior.

DSH owns arrow navigation in its tree, keyboard and ARIA relationships in the tab strip, landmarks, splitters, announcements and CLI output. The plugin adds controls through public APIs and leaves host keyboard events alone. The following checks retain the patched baseline.

The `0.1.4-alpha.4` companion targets the experimental npm `alpha` channel. Use omdsh-dev/dsh-accessibility-core at [a753b2feadda7124ed44547d4167f85ecf32d578](https://github.com/omdsh-dev/dsh-accessibility-core/commit/a753b2feadda7124ed44547d4167f85ecf32d578), based on the upstream `dsh-v0.3.0-rc.4` tag. The stock package has the same version. The labs check Git identity and reject modified sources.

On the patched core, Enter and Escape in the Computer Use introduction leave it open. Tab to **Got it** and press Enter or Space to acknowledge. This grants no application access. Review the app, risks and remember option before choosing Allow or Reject separately. The notice and both application and system-input approvals wait for a response by default. The plugin cannot change the stock approval UI. To disable the stock countdown set `approvalTimeoutMs` to `false` on the native Computer Use provider. A positive millisecond value still enables a timeout.

### Reproduce the patched checks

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
- [Authoring replay](AUTHORING-AGENT-LAB.md) and [edit approval](AUTHORING-AT-LAB.md) need six local packages. The five DSH-dependent packages target `0.1.0-alpha.4`. The independent testkit stays at `0.1.0-alpha.0`. The launchers reject stock builds with the same version. Test allow-once and rejection separately.
- Preserve [previous results](COMPATIBILITY-0.3.0-rc.2.md) on their original commits. Use the [rc.4 authoring schema](AUTHORING-AGENT-LAB-0.3.0-rc.4.schema.json) for this run.
- At 320 CSS pixels, traverse all reading buttons with Tab and Shift+Tab. Include Option on macOS WebKit. Check that the composer notice leaves the focused control visible. Interrupt an isolated Chrome lab with Control+C and check that its temporary profile is removed.

## Human verification

Use the [disposable AT lab](AT-LAB.md) and [core task list](AT-CORE-LAB.md) to record actual speech or braille, focus and task outcomes. VoiceOver, NVDA and disabled-developer results remain open. Exclude sign-in URLs, tokens, personal paths and real sessions.
