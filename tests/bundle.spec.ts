import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { en, zh } from '../src/client/locales.ts'
import configs from '../tsdown.config.ts'

describe('browser bundle registration', () => {
  it('shows the tested DSH version in both settings locales', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
    for (const locale of [en, zh]) expect(locale.compatibility).toContain(manifest.devDependencies['@deepseek-ai/dsh'])
  })

  it('resolves the entire DSH lockfile graph to the exact target', () => {
    const lockfile = readFileSync(new URL('../pnpm-lock.yaml', import.meta.url), 'utf8')
    const packages = lockfile.split('\nsnapshots:')[0]!
    const versions = [...packages.matchAll(/^  '@deepseek-ai\/dsh(?:-[^@']+)?@([^']+)':/gm)]
      .map(match => match[1])
    expect(versions.length).toBeGreaterThan(200)
    expect(new Set(versions)).toEqual(new Set(['0.3.0-rc.4']))
    const cordisVersions = [...packages.matchAll(/^  '@deepseek-ai\/cordis@([^']+)':/gm)]
      .map(match => match[1])
    expect(new Set(cordisVersions)).toEqual(new Set(['4.2.1']))
    const groupVersions = [...packages.matchAll(/^  '@deepseek-ai\/cordis-plugin-group@([^']+)':/gm)]
      .map(match => match[1])
    expect(new Set(groupVersions)).toEqual(new Set(['1.2.1']))
  })

  it('registers the scoped npm package id expected by the DSH module loader', () => {
    const outputOptions = configs[1]?.outputOptions as { banner?: string } | undefined

    expect(outputOptions?.banner).toContain('id: "@oh-my-dsh/dsh-accessibility"')
  })

  it('ships the versioned accessibility protocols and disposable CLI launchers', () => {
    const manifestPath = fileURLToPath(new URL('../package.json', import.meta.url))
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      files?: string[]
      scripts?: Record<string, string>
    }

    expect(manifest.files).toEqual(
      expect.arrayContaining([
        'CLI-ACCESSIBILITY.md',
        'CLI-ACCESSIBILITY.zh.md',
        'COMPATIBILITY-0.1.7-alpha.1.md',
        'COMPATIBILITY-0.1.7-alpha.1.zh.md',
        'COMPATIBILITY-0.1.7-rc.2.md',
        'COMPATIBILITY-0.1.7-rc.2.zh.md',
        'COMPATIBILITY-0.2.0-rc.2.md',
        'COMPATIBILITY-0.2.0-rc.2.zh.md',
        'RFC-A11Y-AUTHORING.md',
        'RFC-A11Y-AUTHORING.zh.md',
        'DIAGNOSTIC-REPORT.md',
        'DIAGNOSTIC-REPORT.zh.md',
        'DIAGNOSTIC-REPORT.schema.json',
        'scripts/run-cli-conformance.mjs',
        'scripts/cli-conformance.template.ts',
      ]),
    )
    expect(manifest.scripts?.['lab:cli']).toBe('node scripts/run-cli-conformance.mjs')
  })

  it('declares the DSH 0.3 client range tested on 0.3.0-rc.4 and excludes the retired runtime package', () => {
    const manifestPath = fileURLToPath(new URL('../package.json', import.meta.url))
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
      version?: string
      private?: boolean
      publishConfig?: { access?: string, tag?: string }
      engines?: Record<string, string>
      devDependencies?: Record<string, string>
      peerDependencies?: Record<string, string>
      dsh?: { client?: { inject?: string[] } }
    }

    expect(manifest.version).toBe('0.1.4-alpha.5')
    expect(manifest.private).toBe(false)
    expect(manifest.publishConfig).toEqual({ access: 'public', tag: 'alpha' })
    expect(manifest.devDependencies?.['@deepseek-ai/dsh']).toBe('0.3.0-rc.4')
    expect(manifest.engines?.dsh).toBe('>=0.3.0-rc.4 <=0.3.0')
    expect(manifest.peerDependencies?.['@deepseek-ai/cordis']).toBe('~4.2.1')
    expect(manifest.peerDependencies?.['@deepseek-ai/dsh-client-runtime']).toBeUndefined()
    expect(manifest.peerDependencies?.['@deepseek-ai/dsh-client-ui-chat']).toBe(manifest.engines?.dsh)
    expect(manifest.peerDependencies?.['@deepseek-ai/dsh-client-ui-session']).toBe(manifest.engines?.dsh)
    expect(Object.entries(manifest.peerDependencies ?? {})
      .filter(([name]) => name.startsWith('@deepseek-ai/dsh-client-'))
      .every(([, version]) => version === manifest.engines?.dsh)).toBe(true)
    expect(manifest.dsh?.client?.inject).not.toContain('@deepseek-ai/dsh-client-runtime')
    expect(manifest.dsh?.client?.inject).toEqual(expect.arrayContaining([
      '@deepseek-ai/dsh-client-ui-chat',
      '@deepseek-ai/dsh-client-ui-session',
    ]))
  })
})
