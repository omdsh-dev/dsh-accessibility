import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { assertCompanionBaseline, PATCHED_DSH_REVISION } from '../scripts/verify-assembled-baseline.mjs'

function companion(privateBuild = false) {
  return {
    name: '@oh-my-dsh/dsh-accessibility',
    private: privateBuild,
    devDependencies: { '@deepseek-ai/dsh': '0.2.0-rc.2' },
    peerDependencies: { '@deepseek-ai/dsh-client-ui-chat': '0.2.0-rc.2' },
  }
}

function expectPinnedCoreRevision(workflow) {
  const normalized = workflow.replaceAll('\r\n', '\n')
  const jobs = normalized.split('\n  assembled-browser:\n')[1]?.split('\n  core-windows-acl:\n')
  expect(jobs).toHaveLength(2)
  for (const job of jobs) {
    expect(job).toContain('repository: omdsh-dev/dsh-accessibility-core\n          ref: ' + PATCHED_DSH_REVISION)
  }
  expect(normalized).not.toContain('ref: feat/a11y-core-0.3.0-rc.4')
}

function expectNativeWindowsGate(workflow) {
  const normalized = workflow.replaceAll('\r\n', '\n')
  const nativeJob = normalized.split('\n  core-windows-acl:\n')[1]?.split('\n  ci:\n')[0]
  expect(nativeJob).toBeDefined()
  expect(nativeJob).toContain('runs-on: windows-latest')
  expect(nativeJob).toContain('repository: omdsh-dev/dsh-accessibility-core\n          ref: ' + PATCHED_DSH_REVISION)
  expect(nativeJob).toContain('pnpm exec vitest run packages/sandbox/sandbox-windows-acl/tests/diagnose-script.spec.ts --maxWorkers=2')
  expect(normalized).toContain('needs: [validate, assembled-browser, core-windows-acl]')
  expect(normalized).toContain('WINDOWS_ACL_RESULT: ${{ needs.core-windows-acl.result }}')
  expect(normalized).toContain('test "$WINDOWS_ACL_RESULT" = success')
}

function expectEarlyIntegrationPreflight(workflow) {
  const preflight = workflow.indexOf('run: node scripts/verify-assembled-baseline.mjs .assembled/dsh .')
  expect(preflight).toBeGreaterThanOrEqual(0)
  expect(preflight).toBeLessThan(workflow.indexOf('name: Install and build companion'))
  expect(preflight).toBeLessThan(workflow.indexOf('name: Install and build DSH baseline'))
}

describe('assembled baseline preflight', () => {
  it.each(['.md', '.zh.md'])('keeps the active lab instructions on the tested candidate (%s)', (suffix) => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    for (const name of ['AT-LAB', 'AT-CORE-LAB', 'AT-LIVE-LAB', 'CLI-ACCESSIBILITY', 'AUTHORING-AT-LAB', 'AUTHORING-AGENT-LAB']) {
      const guide = readFileSync(new URL('../' + name + suffix, import.meta.url), 'utf8')
      expect(guide, name).toContain(manifest.devDependencies['@deepseek-ai/dsh'])
      if (name === 'AT-LAB' || name === 'AT-CORE-LAB') {
        expect(guide, name).toContain('git checkout --detach ' + PATCHED_DSH_REVISION)
        expect(guide, name).toContain('pnpm run build:official')
      }
      if (name === 'AT-LAB' || name.startsWith('AUTHORING-')) {
        expect(guide, name).toContain(manifest.version)
      }
      for (const line of guide.split(/\r?\n/u).filter(line => line.startsWith('pnpm run lab:'))) {
        expect(line, name).toMatch(/ \.\.\/dsh-accessibility-core(?: |$)/u)
      }
    }
  })

  it('rejects a held or mismatched CI integration before installing and building the two graphs', () => {
    expectEarlyIntegrationPreflight(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'))
  })

  it('rejects removing the early integration preflight', () => {
    const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')
      .replace('run: node scripts/verify-assembled-baseline.mjs .assembled/dsh .', 'run: true')
    expect(() => expectEarlyIntegrationPreflight(workflow)).toThrow()
  })
  it.each(['\n', '\r\n'])('requires an independent native Windows fixture verdict with %j line endings', (lineEnding) => {
    const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')
    expectNativeWindowsGate(workflow.replaceAll('\r\n', '\n').replaceAll('\n', lineEnding))
  })
  it.each([
    ['runs-on: windows-latest', 'runs-on: ubuntu-latest'],
    ['needs: [validate, assembled-browser, core-windows-acl]', 'needs: [validate, assembled-browser]'],
    ['test "$WINDOWS_ACL_RESULT" = success', 'true'],
  ])('rejects a missing native Windows gate guarantee %s', (source, replacement) => {
    const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8').replaceAll(source, replacement)
    expect(() => expectNativeWindowsGate(workflow)).toThrow()
  })
  it.each(['\n', '\r\n'])('pins assembled CI to the exact patched 0.3.0-rc.4 core revision with %j line endings', (lineEnding) => {
    const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')
    expectPinnedCoreRevision(workflow.replaceAll('\r\n', '\n').replaceAll('\n', lineEnding))
  })
  it.each(['0'.repeat(40), 'feat/a11y-core-0.3.0-rc.4'])('still rejects a wrong or moving CI core ref %s', (ref) => {
    const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')
      .replaceAll(PATCHED_DSH_REVISION, ref)
    expect(() => expectPinnedCoreRevision(workflow)).toThrow()
  })
  it.each([0, 1])('rejects a single stale checkout in CI job %i', (job) => {
    const source = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')
    const parts = source.split('ref: ' + PATCHED_DSH_REVISION)
    expect(parts).toHaveLength(3)
    const oldCore = '8c65cadd0d6d2a4edb0e01a63284833e8d82bffa'
    const stale = parts[0] + 'ref: ' + (job === 0 ? oldCore : PATCHED_DSH_REVISION) +
      parts[1] + 'ref: ' + (job === 1 ? oldCore : PATCHED_DSH_REVISION) + parts[2]
    expect(() => expectPinnedCoreRevision(stale)).toThrow()
  })
  it.each(['run-at-lab.mjs', 'run-core-at-lab.mjs', 'run-live-at-lab.mjs', 'run-cli-conformance.mjs', 'run-assembled-browser.mjs'])('%s checks the exact companion target before creating state', (launcher) => {
    const source = readFileSync(new URL(`../scripts/${launcher}`, import.meta.url), 'utf8')
    expect(source).toContain('assertCompanionBaseline(dshManifest,')
    expect(source).toContain("const dshRevision = exactGitRevision(dshRoot, 'DSH checkout')")
    expect(source).toMatch(/assertCompanionBaseline\(dshManifest, \w+, dshRevision\)/u)
    expect(source.indexOf('assertCompanionBaseline(dshManifest,')).toBeLessThan(source.indexOf('await writeFile('))
  })
  it.each(['0.1.2-rc.1', '0.1.7-alpha.1', '0.1.7-rc.2', '0.2.0-rc.1', '0.2.1-alpha.1'])('rejects the unvalidated %s checkout', (version) => {
    expect(() => assertCompanionBaseline({ version }, companion()))
      .toThrow(`requires DSH 0.2.0-rc.2, received ${version}`)
  })

  it('keeps the source/publication hold even when the version string matches', () => {
    expect(() => assertCompanionBaseline({ version: '0.2.0-rc.2' }, companion(true)))
      .toThrow('Companion integration is blocked')
  })

  it('rejects another package or inconsistent targets', () => {
    expect(() => assertCompanionBaseline({}, { ...companion(), name: 'other' }))
      .toThrow('wrong companion package')
    expect(() => assertCompanionBaseline({}, { ...companion(), peerDependencies: {} }))
      .toThrow('exact DSH development target inside the declared client range')
  })

  it('admits a matching target after the explicit hold is removed', () => {
    expect(() => assertCompanionBaseline({ version: '0.2.0-rc.2' }, companion()))
      .not.toThrow()
  })

  it.each([null, '0.2.0-rc.2', [], { dsh: undefined }, { dsh: '*' }, { dsh: '0.3.0-rc.4' }])('rejects malformed or overriding engines %j before creating lab state', (engines) => {
    expect(() => assertCompanionBaseline({ version: '0.2.0-rc.2' }, { ...companion(), engines }))
      .toThrow('engines.dsh matching the declared DSH range')
  })

  it('admits the consistent primary compatibility declaration but retains the publication hold', () => {
    const candidate = { ...companion(), engines: { node: '^22.19.0 || >=24.0.0', dsh: '0.2.0-rc.2' } }
    expect(() => assertCompanionBaseline({ version: '0.2.0-rc.2' }, candidate)).not.toThrow()
    expect(() => assertCompanionBaseline({ version: '0.2.0-rc.2' }, { ...candidate, private: true }))
      .toThrow('Companion integration is blocked')
  })

  it('requires the exact patched core even for the public alpha', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    expect(manifest.devDependencies['@deepseek-ai/dsh']).toBe('0.3.0-rc.4')
    expect(manifest.engines.dsh).toBe('>=0.3.0-rc.4 <=0.3.0')
    expect(PATCHED_DSH_REVISION).toMatch(/^[a-f0-9]{40}$/u)
    expect(() => assertCompanionBaseline({ version: '0.3.0-rc.2' }, manifest, PATCHED_DSH_REVISION))
      .toThrow('requires DSH 0.3.0-rc.4')
    expect(manifest.private).toBe(false)
    expect(manifest.publishConfig.tag).toBe('alpha')
    const dsh = { version: manifest.devDependencies['@deepseek-ai/dsh'] }
    expect(() => assertCompanionBaseline(dsh, manifest, PATCHED_DSH_REVISION)).not.toThrow()
    for (const revision of ['22a53e17f6b4c38096bfa655da76c46f2f9887b3', 'c84b648ba7b4bc07f97d91227130d52d44aebfb4', '3c8592f5417a5cb74e52832ac656260f3a3b58ee', 'e8e70f16fad2bd37b8d1415030f178ef67ac5fc4', 'feat/a11y-core-0.3.0-rc.4']) {
      expect(() => assertCompanionBaseline(dsh, manifest, revision)).toThrow('exact patched DSH revision')
    }
    const mixed = { ...manifest.peerDependencies, '@deepseek-ai/dsh-client-store': '*' }
    expect(() => assertCompanionBaseline(dsh, { ...manifest, peerDependencies: mixed }, PATCHED_DSH_REVISION))
      .toThrow('matching engines.dsh and DSH peers')
    expect(() => assertCompanionBaseline({ version: '0.3.0-rc.4' }, manifest))
      .toThrow('Companion integration is blocked')
    expect(() => assertCompanionBaseline({ version: '0.2.0-rc.2' }, manifest))
      .toThrow('requires DSH 0.3.0-rc.4')
  })
})
