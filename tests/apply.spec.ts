// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { apply, inject } from '../src/client/index.tsx'
import { AccessibilitySection } from '../src/client/AccessibilitySection.tsx'

describe('client registration', () => {
  it('waits for the owned slots and registers additive settings and conversation entries', async () => {
    const register = vi.fn(() => () => {})
    const localeRegister = vi.fn(() => () => {})
    const loadOlder = vi.fn(async () => {})
    const snapshot = { openState: 'open', removed: false, historyLoadStatus: 'idle' }
    const binding = { session: { loadOlder, getSnapshot: () => snapshot } }
    const ctx = {
      inject: vi.fn((services, setup) => {
        expect(services).toEqual(['uiWorkspace', 'workspaces'])
        setup(ctx)
      }),
      effect: vi.fn((setup: () => unknown) => setup()),
      locale: {
        register: localeRegister,
        bind: () => (key: string) => key,
      },
      slots: {
        inject: vi.fn((name: string, setup: () => unknown) => {
          expect(['settings.section', 'conversation.view', 'sidebar.footer.action']).toContain(name)
          return setup()
        }),
        register,
      },
      sessions: {
        binding: vi.fn(() => binding),
      },
    }

    apply(ctx as never)

    expect(inject).toEqual(['slots', 'locale', 'sessions'])
    expect(localeRegister).toHaveBeenCalledWith('accessibility', expect.objectContaining({ zh: expect.any(Object), en: expect.any(Object) }))
    expect(register).toHaveBeenCalledWith({
      name: 'settings.section',
      id: 'accessibility',
      order: 40,
      label: expect.any(Function),
      locale: 'accessibility',
    }, AccessibilitySection)
    expect(register).toHaveBeenCalledWith(expect.objectContaining({
      name: 'conversation.view',
      id: 'accessible',
      order: 40,
      label: expect.any(Function),
      locale: 'accessibility',
      inject: expect.any(Function),
    }), expect.any(Function))

    expect(register).toHaveBeenCalledWith(expect.objectContaining({
      name: 'sidebar.footer.action',
      id: 'accessibility.sessions',
      inject: expect.any(Function),
    }), expect.any(Function))

    const viewOptions = register.mock.calls.find(([options]) => options.name === 'conversation.view')?.[0] as any
    const injected = viewOptions.inject('session-1')
    await injected.loadOlder()
    expect(ctx.sessions.binding).toHaveBeenCalledWith('session-1')
    expect(loadOlder).toHaveBeenCalledOnce()
    for (const status of ['error', 'loading', 'pendingConsumption']) {
      snapshot.historyLoadStatus = status
      await expect(injected.loadOlder()).rejects.toThrow('older history unavailable')
    }
    snapshot.historyLoadStatus = 'idle'
    snapshot.removed = true
    await expect(injected.loadOlder()).rejects.toThrow('older history unavailable')
    snapshot.removed = false
    ctx.sessions.binding.mockReturnValueOnce(binding).mockReturnValueOnce({ ...binding })
    await expect(injected.loadOlder()).rejects.toThrow('session changed')
  })
})
