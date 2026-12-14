// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SessionPicker, pickerActions } from '../src/client/SessionPicker.tsx'
import { en } from '../src/client/locales.ts'

function fixture() {
  const rows = {
    main: { title: 'Primary', cwd: '/private/folder' },
    archived: { title: 'Archived' },
    blank: { blank: true },
    child: { parentId: 'main' },
    side: { origin: 'side' },
    agent: { origin: 'subagent' },
    other: { title: 'Ungrouped' },
    retained: { title: 'Retained fallback' },
    'sensitive-id': { displayTitle: 'sensitive-id' },
  }
  const sessions = { phase: 'ready', ids: Object.keys(rows).filter(id => id !== 'retained'), byId: rows }
  const workspaces = {
    phase: 'ready', state: 'idle', archivedSessionIds: ['archived'],
    items: [{ sessionIds: sessions.ids.filter(id => id !== 'other') }],
  }
  const openSession = vi.fn()
  const read = vi.fn(() => sessions)
  const subscribe = vi.fn(() => () => {})
  const actions = pickerActions({
    sessions: { list: { subscribe, getSnapshot: read } },
    workspaces: { list: { subscribe, getSnapshot: () => workspaces } },
    uiWorkspace: { openSession },
  } as never)
  return { actions, read, openSession, sessions, workspaces }
}

const nativeShowModal = HTMLDialogElement.prototype.showModal

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  if (!nativeShowModal) Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal')
})

describe('session picker', () => {
  it('does not open a different session on reorder, archive, deletion or rename', () => {
    const { actions, sessions, workspaces, openSession } = fixture()
    const choices = actions.list()!
    expect(choices.map(choice => choice.title)).toEqual(['Primary', 'Ungrouped', ''])
    sessions.ids.reverse()
    expect(choices[0].open()).toBe(true)
    expect(openSession).toHaveBeenCalledWith('main')
    workspaces.archivedSessionIds.push('main')
    expect(choices[0].open()).toBe(false)
    workspaces.archivedSessionIds.pop()
    sessions.byId.main.title = 'Renamed'
    expect(choices[0].open()).toBe(false)
    sessions.ids = []
    expect(choices[1].open()).toBe(false)
    expect(openSession).toHaveBeenCalledOnce()
    expect(actions.list()).toEqual([])
    workspaces.phase = 'pending'
    expect(actions.list()).toBeNull()
    workspaces.phase = 'ready'
    workspaces.state = 'error'
    expect(actions.list()).toBeNull()
  })

  it('loads only on demand, omits private fallbacks and requires reselection after a change', () => {
    const { actions, read, openSession, workspaces } = fixture()
    // jsdom lacks the modal top layer. The stock browser test covers real Esc and focus return.
    if (!nativeShowModal) HTMLDialogElement.prototype.showModal = function () { this.open = true }
    const { container } = render(<SessionPicker {...actions} t={key => en[key]} wide={false} />)
    expect(read).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Choose a session' }))
    const list = screen.getByRole('listbox', { name: 'Unarchived main sessions' })
    expect(document.activeElement).toBe(list)
    expect(list.textContent).toContain('Untitled session')
    expect(container.innerHTML).not.toMatch(/sensitive-id|private|Retained fallback|Archived/u)
    workspaces.archivedSessionIds.push('main')
    fireEvent.click(screen.getByRole('button', { name: 'Open session' }))
    expect(openSession).not.toHaveBeenCalled()
    expect(screen.getByRole('status').textContent).toBe(en['picker.changed'])
    const retry = screen.getByRole('button', { name: 'Refresh list' })
    expect(document.activeElement).toBe(retry)
    fireEvent.click(retry)
    expect(screen.getAllByRole('option')).toHaveLength(2)
    expect(document.activeElement).toBe(screen.getByRole('listbox'))
    expect(openSession).not.toHaveBeenCalled()
  })
})
