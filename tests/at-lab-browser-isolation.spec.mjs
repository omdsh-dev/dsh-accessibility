import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { createLabTemp } from '../scripts/lab-temp.mjs'
import { describe, expect, it } from 'vitest'

const templates = [
  'at-lab.template.ts',
  'core-at-lab.template.ts',
  'live-at-lab.template.ts',
  'authoring-at-lab.template.ts',
]
const evidenceRunners = [
  'run-at-lab.mjs',
  'run-core-at-lab.mjs',
  'run-live-at-lab.mjs',
  'run-authoring-at-lab.mjs',
  'run-cli-conformance.mjs',
]

describe('human AT lab browser isolation', () => {
  it('removes state left by a failed worker without touching another lab', async () => {
    const first = await createLabTemp()
    const other = await createLabTemp()
    try {
      const child = `
        const fs = require('node:fs')
        const base = require('node:os').tmpdir()
        const tmp = require('node:path').join(base, 'session')
        fs.mkdirSync(tmp)
        fs.writeFileSync(require('node:path').join(tmp, 'state'), 'synthetic')
        process.exit(1)
      `
      expect(() => execFileSync(process.execPath, ['-e', child], {
        env: { ...process.env, ...first.env },
      })).toThrow()
      expect(existsSync(join(first.env.TMPDIR, 'session', 'state'))).toBe(true)
      await first.remove()
      expect(existsSync(first.env.TMPDIR)).toBe(false)
      expect(existsSync(other.env.TMPDIR)).toBe(true)
    } finally {
      await Promise.all([first.remove(), other.remove()])
    }
  })

  it('removes late Chrome profile writes after an interrupted worker exits', async () => {
    const lab = await createLabTemp()
    const profile = join(lab.env.TMPDIR, 'session', 'chrome-profile')
    try {
      const lateFlush = async () => {
        await delay(150)
        await mkdir(profile, { recursive: true })
        await writeFile(join(profile, 'Local State'), 'synthetic')
      }
      await Promise.all([lab.remove({ interruptedChrome: true }), lateFlush()])
      expect(existsSync(lab.env.TMPDIR)).toBe(false)
    } finally {
      await lab.remove()
    }
  })

  it.each(templates)('%s has parent cleanup even when the worker is interrupted', (template) => {
    const runner = 'run-' + template.replace('.template.ts', '.mjs')
    const source = readFileSync(new URL(`../scripts/${runner}`, import.meta.url), 'utf8')
    expect(source).toContain('await createLabTemp()')
    expect(source).toContain('...labTemp.env,')
    const cleanup = source.slice(source.indexOf('} finally {'))
    expect(cleanup).toContain("labTemp?.remove({ interruptedChrome: browserArgument === 'chrome' && forwardedSignal !== undefined })")
    expect(cleanup).toContain('wroteTarget ? rm(target, { force: true }) : undefined')
  })

  it.each(templates)('%s launches Chrome with a disposable local-only profile', (template) => {
    const source = readFileSync(new URL(`../scripts/${template}`, import.meta.url), 'utf8')

    expect(source).toContain('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
    expect(source).toContain("process.env.PROGRAMFILES")
    expect(source).toContain("process.env.LOCALAPPDATA")
    expect(source).toContain("'chrome.exe'")
    expect(source).toContain("'google-chrome-stable'")
    expect(source).toContain("'chromium-browser'")
    expect(source).not.toContain('chrome selection is supported only on macOS')
    expect(source).toMatch(
      /`--user-data-dir=\$\{(?:join\(temporaryRoot, 'chrome-profile'\)|profilePath)\}`/,
    )
    expect(source).toContain("'--disable-background-networking'")
    expect(source).toContain("'--disable-sync'")
    expect(source).toContain(
      "'--host-resolver-rules=MAP * 0.0.0.0, EXCLUDE 127.0.0.1, EXCLUDE localhost'",
    )
    expect(source).toContain("context: 'temporary-isolated-chrome-profile'")
    expect(source).toContain('browserContext: launchedBrowser.context')
  })

  it.each(templates)('%s closes isolated Chrome before deleting the temporary root', (template) => {
    const source = readFileSync(new URL(`../scripts/${template}`, import.meta.url), 'utf8')
    const closeBrowser = source.lastIndexOf('await closeBrowser(launchedBrowser)')
    const removeRoot = source.lastIndexOf('await rm(temporaryRoot, { recursive: true, force: true })')

    expect(closeBrowser).toBeGreaterThan(-1)
    expect(removeRoot).toBeGreaterThan(closeBrowser)
    expect(source).toContain("process.kill('SIGTERM')")
    expect(source).toContain("process.kill('SIGKILL')")
    expect(source).toContain("rejectClose(new Error('isolated Chrome did not exit within 5000 ms'))")
  })

  it.each(evidenceRunners)('%s rejects source that has no exact clean commit', (runner) => {
    const source = readFileSync(new URL(`../scripts/${runner}`, import.meta.url), 'utf8')
    expect(source).toContain("from './lab-source-state.mjs'")
    expect(source).toContain('exactGitRevision(')
  })

  it.each([
    'core-at-lab.template.ts',
    'live-at-lab.template.ts',
    'authoring-at-lab.template.ts',
    'cli-conformance.template.ts',
  ])('%s reports the exact lab implementation revision separately', (template) => {
    const source = readFileSync(new URL(`../scripts/${template}`, import.meta.url), 'utf8')
    expect(source).toContain("package: '@oh-my-dsh/dsh-accessibility'")
    expect(source).toContain('DSH_ACCESSIBILITY_LAB_VERSION')
    expect(source).toContain('DSH_ACCESSIBILITY_LAB_REVISION')
  })
})
