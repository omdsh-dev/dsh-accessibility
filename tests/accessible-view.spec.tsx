// @vitest-environment jsdom
import axe from 'axe-core'
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
import type { SessionSnapshot } from '@deepseek-ai/dsh-client-ui-session/client'
import type { ChatSnapshot, LegacyConversationSlice } from '@deepseek-ai/dsh-client-ui-chat/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AccessibleView } from '../src/client/AccessibleView.tsx'
import { en } from '../src/client/locales.ts'
import { completedReplyIndex } from '../src/client/accessible-conversation.ts'

const userNode = {
  kind: 'user',
  seq: 1,
  time: Date.UTC(2026, 7, 30, 1, 2, 3),
  content: [
    { type: 'text', text: '# Visible prompt\n\nRun `pnpm test`.' },
    { type: 'image', attachment: { id: 'private-image' } },
  ],
  source: { username: 'private-user', cwd: '/private/workspace' },
} as const

const contextNode = {
  kind: 'context',
  seq: 2,
  time: Date.UTC(2026, 7, 30, 1, 2, 4),
  content: [{ type: 'text', text: 'Private context content' }],
  source: { env: 'SECRET_ENV' },
  producer: { role: 'inject', label: 'fixture' },
  form: null,
} as const

const assistantNode = {
  kind: 'assistant',
  messageId: 'reply-3',
  seq: 3,
  time: Date.UTC(2026, 7, 30, 1, 2, 5),
  turn: 1,
  step: 1,
  blocks: [
    { kind: 'text', text: '## Visible answer\n\nDone.' },
    { kind: 'reasoning', text: 'Private reasoning content' },
    { kind: 'tool-call', callId: 'call-1', name: 'read', argsRaw: '{"path":"/private/path"}' },
  ],
} as const

const toolNode = {
  kind: 'tool-result',
  seq: 4,
  time: Date.UTC(2026, 7, 30, 1, 2, 6),
  callId: 'call-1',
  call: { name: 'read', argsRaw: '{"path":"/private/path"}' },
  callTime: Date.UTC(2026, 7, 30, 1, 2, 5),
  content: [{ type: 'text', text: 'Private tool output' }],
  isError: false,
  callView: null,
  resultView: null,
  subCalls: [],
} as const

function conversationSnapshot(overrides: Partial<LegacyConversationSlice> = {}): LegacyConversationSlice {
  return {
    nodes: [userNode, contextNode, assistantNode, toolNode],
    partial: null,
    runningCalls: [],
    turnTimings: new Map(),
    turnEnds: new Map(),
    ...overrides,
  } as unknown as LegacyConversationSlice
}

function sessionSnapshot(overrides: Partial<SessionSnapshot> = {}): SessionSnapshot {
  return {
    sessionId: 'session-1',
    pendingSubmissions: [],
    running: false,
    subagent: null,
    removed: false,
    openState: 'open',
    openError: null,
    hasMore: true,
    loadingOlder: false,
    promptError: null,
    blank: false,
    lastAgentError: null,
    promptAttempted: true,
    awaitingFirstTurn: false,
    ...overrides,
  } as unknown as SessionSnapshot
}

function translate(key: keyof typeof en, params?: Record<string, unknown>): string {
  let result: string = en[key]
  for (const [name, value] of Object.entries(params ?? {})) {
    result = result.replaceAll(`{${name}}`, String(value))
  }
  return result
}

function viewProps(
  conversation: LegacyConversationSlice,
  loadOlder = vi.fn(async () => {}),
  session = sessionSnapshot(),
  queueCount = 0,
) {
  const selectedSession: unknown[] = []
  const selectedChat: unknown[] = []
  const useSession = <S,>(selector: (current: SessionSnapshot) => S): S => {
    const selection = selector(session)
    selectedSession.push(selection)
    return selection
  }
  const chat = {
    legacy: conversation,
    timeline: { turns: new Map([[1, {
      status: 'closed', end: { data: { reason: { kind: 'completed' } } },
      data: { get: () => ({ branchUnavailable: false, closing: { finalNode: assistantNode, status: 'settled' } }) },
    }]]) },
  } as unknown as ChatSnapshot
  const useChat = <S,>(selector: (current: ChatSnapshot) => S): S => {
    const selection = selector(chat)
    selectedChat.push(selection)
    return selection
  }
  return {
    props: { useSession, useChat, useInput: (selector: (value: { queue: unknown[] }) => unknown) => selector({ queue: Array.from({ length: queueCount }, () => ({})) }), loadOlder, t: translate } as unknown as ComponentProps<typeof AccessibleView>,
    selectedSession,
    selectedChat,
    loadOlder,
  }
}

describe('completed reply targets', () => {
  it.each(['interrupted', 'tool-only', 'error', 'incomplete', 'other-step', 'superseded', 'blank', 'no-id'])(
    'skips %s records and falls back only to a verified closing message', (scenario) => {
      const later = {
        ...assistantNode, turn: 2, seq: 8, messageId: scenario === 'no-id' ? undefined : 'reply-8',
        interrupted: scenario === 'interrupted',
        blocks: scenario === 'tool-only' ? [assistantNode.blocks[2]]
          : [{ kind: 'text', text: scenario === 'blank' ? '  ' : 'Later' }],
      }
      const turn = (node: typeof assistantNode | typeof later, last: boolean) => ({
        status: last && scenario === 'incomplete' ? 'open' : 'closed',
        end: { data: { reason: { kind: last && scenario === 'error' ? 'error' : 'completed' } } },
        data: { get: () => ({
          branchUnavailable: last && scenario === 'superseded',
          closing: { finalNode: last && scenario === 'other-step' ? assistantNode : node, status: 'settled' },
        }) },
      })
      const turns = new Map([[1, turn(assistantNode, false)], [2, turn(later, true)]])
      const chat = { legacy: { nodes: [assistantNode, later] }, timeline: { turns } } as unknown as ChatSnapshot
      expect(completedReplyIndex(chat)).toBe(0)
      turns.delete(1)
      expect(completedReplyIndex(chat)).toBe(-1)
    },
  )
})

beforeEach(() => {
  document.documentElement.lang = 'en'
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText: vi.fn(async () => {}) },
  })
})

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  document.documentElement.removeAttribute('lang')
  vi.restoreAllMocks()
})

describe('AccessibleView', () => {
  it('shows only available checkpoint metadata after explicit loading', () => {
    const checkpoint = { kind: 'compaction', seq: 5, time: 1, summaryEventSeq: 4, shadowedItemCount: 0, shadowedTokenCount: 23 } as const
    const fixture = viewProps(conversationSnapshot({ nodes: [
      checkpoint,
      { ...checkpoint, seq: 6, summaryEventSeq: null },
      { ...checkpoint, seq: 7, shadowedItemCount: null },
    ] }))
    render(<AccessibleView {...fixture.props} />)
    expect(screen.queryByText(/checkpoint in Chat/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Load reading view' }))
    expect(screen.getByText(/Compacted 0 items, about 23 tokens/)).toBeTruthy()
    expect(screen.getByText(/Context compacted\./)).toBeTruthy()
    expect(screen.getByText(/outside the currently loaded history window/)).toBeTruthy()
  })

  it('reads queued activity from the current input projection only after explicit loading', () => {
    const fixture = viewProps(conversationSnapshot(), undefined, sessionSnapshot(), 2)
    render(<AccessibleView {...fixture.props} />)
    expect(screen.queryByText(/2 queued messages/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Load reading view' }))
    expect(screen.getByText('Current activity: 2 queued messages, 0 pending interactions, and 0 running tools.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Clear reading view and return' }))
    expect(screen.queryByText(/2 queued messages/)).toBeNull()
  })

  it('isolates disclosure, content, identifiers, and focus across simultaneous occurrences', () => {
    const first = viewProps(conversationSnapshot())
    const second = viewProps(conversationSnapshot({ nodes: [] }))
    render(<><div data-testid="first"><AccessibleView {...first.props} /></div><div data-testid="second"><AccessibleView {...second.props} /></div></>)
    const left = within(screen.getByTestId('first'))
    const right = within(screen.getByTestId('second'))
    fireEvent.click(left.getByRole('button', { name: 'Load reading view' }))
    expect(left.getByText('Visible prompt')).toBeTruthy()
    expect(right.queryByText('Visible prompt')).toBeNull()
    expect(right.getByRole('button', { name: 'Load reading view' })).toBeTruthy()
    fireEvent.click(right.getByRole('button', { name: 'Load reading view' }))
    expect(document.activeElement).toBe(right.getByRole('heading', { name: 'Accessible reading view' }))
    const ids = [...document.querySelectorAll('[id]')].map(node => node.id)
    expect(new Set(ids).size).toBe(ids.length)
    fireEvent.click(left.getByRole('button', { name: 'Clear reading view and return' }))
    expect(document.activeElement).toBe(left.getByRole('button', { name: 'Load reading view' }))
    expect(right.getByRole('button', { name: 'Clear reading view and return' })).toBeTruthy()
  })

  it('requires explicit loading, preserves semantic content, and restores focus when cleared', async () => {
    const fixture = viewProps(conversationSnapshot())
    render(<AccessibleView {...fixture.props} />)

    expect(screen.queryByText('Visible prompt')).toBeNull()
    expect(screen.queryByText('Private context content')).toBeNull()
    expect(fixture.selectedSession.at(-1)).toBeNull()
    expect(fixture.selectedChat.at(-1)).toBeNull()

    const load = screen.getByRole('button', { name: 'Load reading view' })
    fireEvent.click(load)

    const heading = await screen.findByRole('heading', { level: 2, name: 'Accessible reading view' })
    await waitFor(() => { expect(document.activeElement).toBe(heading) })
    expect(screen.getByRole('heading', { name: 'Visible prompt' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Jump to latest completed assistant response' }))
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Record 3: Assistant response' }))
    expect(screen.getByText('pnpm test')).toBeTruthy()
    expect(screen.getByText('Image attachment: this projection has no text alternative available to read.')).toBeTruthy()
    expect(screen.queryByText('Private context content')).toBeNull()
    expect(screen.queryByText('Private reasoning content')).toBeNull()
    expect(screen.queryByText('{"path":"/private/path"}')).toBeNull()
    expect(screen.queryByText('Private tool output')).toBeNull()
    const copy = screen.getByRole('button', {
      name: 'Copy visible message text from record 1, Your message',
    }) as HTMLButtonElement
    expect(copy.style.scrollMarginBlock).toContain('--dsh-composer-height')

    fireEvent.click(screen.getByRole('button', { name: 'Clear reading view and return' }))
    const restored = await screen.findByRole('button', { name: 'Load reading view' })
    await waitFor(() => { expect(document.activeElement).toBe(restored) })
    expect(screen.queryByText('Visible prompt')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Jump to latest completed assistant response' })).toBeNull()
    expect(fixture.selectedSession.at(-1)).toBeNull()
    expect(fixture.selectedChat.at(-1)).toBeNull()
  })

  it('reveals keyboard focus behind the sticky composer without moving a visible control', () => {
    render(<AccessibleView {...viewProps(conversationSnapshot()).props} />)
    const load = screen.getByRole('button', { name: 'Load reading view' })
    const scrollIntoView = vi.fn()
    const hit = vi.fn().mockReturnValueOnce(load).mockReturnValueOnce(document.body)
    const previous = Object.getOwnPropertyDescriptor(document, 'elementFromPoint')
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit })
    try {
      vi.spyOn(load, 'matches').mockImplementation(selector => selector === ':focus-visible')
      load.scrollIntoView = scrollIntoView
      vi.spyOn(load, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 30, 90, 36))
      load.focus()
      expect(scrollIntoView).not.toHaveBeenCalled()
      load.blur()
      load.focus()
      expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', inline: 'nearest', behavior: 'instant' })
    } finally {
      if (previous) Object.defineProperty(document, 'elementFromPoint', previous)
      else Reflect.deleteProperty(document, 'elementFromPoint')
    }
  })

  it('rechecks late scroll anchoring only while the control retains focus', () => {
    render(<AccessibleView {...viewProps(conversationSnapshot()).props} />)
    const load = screen.getByRole('button', { name: 'Load reading view' })
    const frames: FrameRequestCallback[] = []
    const frame = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(callback => frames.push(callback))
    const previous = Object.getOwnPropertyDescriptor(document, 'elementFromPoint')
    const hit = vi.fn().mockReturnValueOnce(load).mockReturnValueOnce(document.body).mockReturnValue(load)
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit })
    try {
      vi.spyOn(load, 'matches').mockImplementation(selector => selector === ':focus-visible')
      vi.spyOn(load, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 30, 90, 36))
      load.scrollIntoView = vi.fn()
      load.focus()
      expect(load.scrollIntoView).not.toHaveBeenCalled()
      frames.splice(0).forEach(callback => callback(16))
      expect(load.scrollIntoView).toHaveBeenCalledTimes(1)
      frames.splice(0).forEach(callback => callback(32))
      expect(hit).toHaveBeenCalledTimes(3)
      expect(load.scrollIntoView).toHaveBeenCalledTimes(1)
      expect(frames).toHaveLength(0)
      load.blur()
      load.focus()
      load.blur()
      frames.splice(0).forEach(callback => callback(48))
      expect(hit).toHaveBeenCalledTimes(4)
      expect(load.scrollIntoView).toHaveBeenCalledTimes(1)
    } finally {
      frame.mockRestore()
      if (previous) Object.defineProperty(document, 'elementFromPoint', previous)
      else Reflect.deleteProperty(document, 'elementFromPoint')
    }
  })

  it('mounts context, reasoning, tool arguments, and tool output only after separate disclosures', async () => {
    const fixture = viewProps(conversationSnapshot())
    render(<AccessibleView {...fixture.props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Load reading view' }))

    fireEvent.click(await screen.findByRole('button', { name: 'Show context content' }))
    expect(screen.getByText('Private context content')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Show reasoning content' }))
    expect(screen.getByText('Private reasoning content')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Show tool arguments' }))
    expect(screen.getByText('{"path":"/private/path"}')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Show tool output' }))
    expect(screen.getByText('Private tool output')).toBeTruthy()
  })

  it('copies only the addressed visible message and announces clipboard outcomes', async () => {
    const fixture = viewProps(conversationSnapshot())
    render(<AccessibleView {...fixture.props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Load reading view' }))

    const copy = await screen.findByRole('button', {
      name: 'Copy visible message text from record 1, Your message',
    })
    fireEvent.click(copy)

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith('# Visible prompt\n\nRun `pnpm test`.')
    })
    expect((await screen.findByText('Message 1 was copied to the system clipboard.')).getAttribute('aria-live')).toBe('polite')
    expect(screen.getByRole('status').textContent).toContain('conversation records loaded')
  })

  it('renders the in-progress assistant record at the end without turning the transcript into a live region', async () => {
    const fixture = viewProps(conversationSnapshot({
      partial: {
        turn: 2,
        step: 1,
        blocks: [{ kind: 'text', text: 'Streaming answer in progress' }],
      },
    }), undefined, sessionSnapshot({ running: true }))
    render(<AccessibleView {...fixture.props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Load reading view' }))

    const list = await screen.findByRole('list', { name: 'Conversation records in source order' })
    expect(list.getAttribute('aria-live')).toBe('off')
    expect(screen.getByText('Assistant response in progress').closest('article')?.getAttribute('aria-busy')).toBe('true')
    expect(screen.getByText('Streaming answer in progress')).toBeTruthy()
    expect(screen.getByText(/the assistant is responding/).getAttribute('role')).toBe('status')
  })

  it('supports history pagination and reports recoverable failures without raw error data', async () => {
    const loadOlder = vi.fn()
      .mockRejectedValueOnce(new Error('/private/path should not render'))
      .mockResolvedValueOnce(undefined)
    const fixture = viewProps(conversationSnapshot(), loadOlder)
    render(<AccessibleView {...fixture.props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Load reading view' }))

    const older = await screen.findByRole('button', { name: 'Load older records' })
    fireEvent.click(older)
    expect(await screen.findByText('Older records could not be loaded. Retry or return to Chat.')).toBeTruthy()
    expect(screen.queryByText('/private/path should not render')).toBeNull()

    fireEvent.click(older)
    expect(await screen.findByText('The older-records request completed.')).toBeTruthy()
    expect(loadOlder).toHaveBeenCalledTimes(2)
  })

  it('ignores an older-history result after the reading view is cleared', async () => {
    let finishOlder: (() => void) | undefined
    const loadOlder = vi.fn(() => new Promise<void>((resolve) => { finishOlder = resolve }))
    const fixture = viewProps(conversationSnapshot(), loadOlder)
    render(<AccessibleView {...fixture.props} />)
    fireEvent.click(screen.getByRole('button', { name: 'Load reading view' }))

    const older = await screen.findByRole('button', { name: 'Load older records' })
    fireEvent.click(older)
    expect((screen.getByRole('button', { name: 'Loading older records…' }) as HTMLButtonElement).disabled).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Clear reading view and return' }))
    await act(async () => { finishOlder?.() })

    expect((await screen.findByRole('status')).textContent).toBe('Conversation content has not been loaded.')
    expect(screen.queryByText('The older-records request completed.')).toBeNull()
  })

  it('has no automatically detectable axe violations before or after loading', async () => {
    const fixture = viewProps(conversationSnapshot(), undefined, sessionSnapshot({ hasMore: false }))
    const { container } = render(<AccessibleView {...fixture.props} />)
    const initial = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(initial.violations, JSON.stringify(initial.violations, null, 2)).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: 'Load reading view' }))
    await screen.findByRole('list', { name: 'Conversation records in source order' })
    const loaded = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(loaded.violations, JSON.stringify(loaded.violations, null, 2)).toHaveLength(0)
  })
})
