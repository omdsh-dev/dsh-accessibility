import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// A terminal interrupt can stop the Vitest worker before its finally block.
// Keep the parent responsible for all disposable state, including Chrome
// profiles, session persistence and workspace directories created downstream.
export async function createLabTemp() {
  const root = await mkdtemp(join(tmpdir(), 'dsh-at-'))
  return {
    env: { TMPDIR: root, TMP: root, TEMP: root },
    remove: () => rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }),
  }
}
