/** Fail before launching or building a mismatched or unverified companion. */
import { readFile } from 'node:fs/promises'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { exactGitRevision } from './lab-source-state.mjs'

export const PATCHED_DSH_REVISION = 'a753b2feadda7124ed44547d4167f85ecf32d578'

export function assertCompanionBaseline(dshManifest, pluginManifest, coreRevision) {
  if (pluginManifest.name !== '@oh-my-dsh/dsh-accessibility') {
    throw new Error('assembled baseline received the wrong companion package')
  }
  const expected = pluginManifest.devDependencies?.['@deepseek-ai/dsh']
  if (typeof expected !== 'string' || expected !== pluginManifest.peerDependencies?.['@deepseek-ai/dsh-client-ui-chat']) {
    throw new Error('assembled baseline requires matching exact DSH development and client targets')
  }
  if (pluginManifest.engines !== undefined) {
    const engines = pluginManifest.engines
    if (engines === null || typeof engines !== 'object' || Array.isArray(engines)
      || (Object.hasOwn(engines, 'dsh') && engines.dsh !== expected)) {
      throw new Error('assembled baseline requires readable engines with an exact matching engines.dsh target')
    }
  }
  if (dshManifest.version !== expected) {
    throw new Error(`assembled baseline requires DSH ${expected}, received ${String(dshManifest.version)}`)
  }
  // An alpha release still requires the exact reviewed fork for assembled checks.
  if (expected === '0.3.0-rc.4') {
    if (coreRevision !== PATCHED_DSH_REVISION) {
      throw new Error('Companion integration is blocked: use the exact patched DSH revision ' + PATCHED_DSH_REVISION)
    }
    if (pluginManifest.engines?.dsh !== expected
      || Object.entries(pluginManifest.peerDependencies).some(([name, version]) =>
        name.startsWith('@deepseek-ai/dsh-') && version !== expected)) {
      throw new Error('assembled baseline requires matching engines.dsh and DSH peers')
    }
    return
  }
  if (pluginManifest.private === true) {
    throw new Error('Companion integration is blocked: identify the exact upstream core source, migrate and pin the accessibility core, then review the publication hold. See the current compatibility migration record.')
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dshRoot, pluginRoot = '.'] = process.argv.slice(2)
  if (!dshRoot) throw new Error('usage: node scripts/verify-assembled-baseline.mjs <dsh-checkout> [plugin-checkout]')
  const readManifest = async root => JSON.parse(await readFile(join(resolve(root), 'package.json'), 'utf8'))
  assertCompanionBaseline(await readManifest(dshRoot), await readManifest(pluginRoot), exactGitRevision(dshRoot, 'DSH checkout'))
}
