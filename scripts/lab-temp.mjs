import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'

// A terminal interrupt can stop the Vitest worker before its finally block.
// Keep the parent responsible for all disposable state, including Chrome
// profiles, session persistence and workspace directories created downstream.
export async function createLabTemp() {
  const root = await mkdtemp(join(tmpdir(), 'dsh-at-'))
  return {
    env: { TMPDIR: root, TMP: root, TEMP: root },
    async remove({ interruptedChrome = false } = {}) {
      // A terminal signal reaches Chrome and the runner together. Chrome may
      // still flush preferences after the worker exits. Let those writes finish
      // before deleting the profile, then sweep again for late helper writes.
      if (interruptedChrome) await delay(750)
      const cleanup = () => rm(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
      await cleanup()
      if (interruptedChrome) {
        await delay(500)
        await cleanup()
      }
    },
  }
}
