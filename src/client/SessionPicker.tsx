import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-api-workspace-controller/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-workspace/client'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'

interface Choice {
  title: string
  open: () => boolean
}

export interface PickerActions {
  list: () => Choice[] | null
  subscribe: (onChange: () => void) => () => void
}

// Use the same public list membership as the default workspace view. Never open
// a binding, read messages or pass a session ID into a DOM attribute.
function mainSessions(ctx: Context) {
  const sessions = ctx.sessions.list.getSnapshot()
  const workspaces = ctx.workspaces.list.getSnapshot()
  if (sessions.phase !== 'ready' || workspaces.phase !== 'ready' || workspaces.state === 'error') return null
  // The host also presents catalog members without a workspace under Ungrouped.
  const archived = new Set(workspaces.archivedSessionIds)
  const rows = new Map<typeof sessions.ids[number], string>()
  for (const id of sessions.ids) {
    const row = sessions.byId[id]
    if (archived.has(id) || !row || row.blank || row.parentId || row.origin === 'side' || row.origin === 'subagent') continue
    rows.set(id, row.title?.trim() ?? '')
  }
  return rows
}

export function pickerActions(ctx: Context): PickerActions {
  return {
    subscribe(onChange) {
      const stopSessions = ctx.sessions.list.subscribe(onChange)
      const stopWorkspaces = ctx.workspaces.list.subscribe(onChange)
      return () => {
        stopSessions()
        stopWorkspaces()
      }
    },
    list() {
      const rows = mainSessions(ctx)
      if (!rows) return null
      return Array.from(rows, ([id, title]) => ({
        title,
        open() {
          // Recheck identity, archive state and title, even if the order changed.
          if (mainSessions(ctx)?.get(id) !== title) return false
          ctx.uiWorkspace.openSession(id)
          return true
        },
      }))
    },
  }
}

type Props = PropsRuntime<'sidebar.footer.action'> & PropsLocale<'accessibility'> & PickerActions

const control: CSSProperties = {
  minHeight: 36, padding: '6px 10px', borderRadius: 8, border: '1px solid currentColor',
  color: 'inherit', font: 'inherit', cursor: 'pointer', background: 'transparent',
}

export function SessionPicker({ wide, list, subscribe, t }: Props) {
  const [shown, setShown] = useState(false)
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label={t('picker.label')} title={t('picker.label')}
        style={{ ...control, display: 'flex', alignItems: 'center', gap: 8, border: 0 }}
        onClick={() => setShown(true)}>
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M2 4h2m3 0h11M2 10h2m3 0h11M2 16h2m3 0h11" />
        </svg>
        {wide && t('picker.label')}
      </button>
      {shown && <PickerDialog list={list} subscribe={subscribe} t={t} dismiss={() => setShown(false)} />}
    </>
  )
}

function PickerDialog({ list, subscribe, t, dismiss }: Pick<Props, 'list' | 'subscribe' | 't'> & { dismiss: () => void }) {
  const id = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const select = useRef<HTMLSelectElement>(null)
  const retry = useRef<HTMLButtonElement>(null)
  const [choices, setChoices] = useState(list)
  const [changed, setChanged] = useState(false)

  // The sidebar can mount before the session and workspace lists arrive.
  // Stop watching once there are choices so a background reorder cannot change
  // the user's selection while they navigate the native list.
  const waiting = !changed && !choices?.length
  useEffect(() => {
    if (!waiting) return
    const refresh = () => {
      const next = list()
      if (next?.length) setChoices(next)
    }
    const stop = subscribe(refresh)
    refresh()
    return stop
  }, [waiting, list, subscribe])

  useLayoutEffect(() => {
    const modal = dialog.current
    if (modal && !modal.open) modal.showModal()
    const target = select.current ?? retry.current
    target?.focus()
  }, [choices, changed])

  function open() {
    const selected = choices?.[select.current?.selectedIndex ?? -1]
    if (selected?.open()) dialog.current?.close()
    else {
      setChanged(true)
      setChoices(null)
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby={id} onClose={dismiss}
      style={{ margin: 'auto', width: 'min(30rem, 90vw)', maxHeight: '85dvh', overflow: 'auto',
        background: 'var(--dsw-alias-bg-layer-2, Canvas)', color: 'var(--dsw-alias-label-primary, CanvasText)',
        border: '1px solid currentColor', borderRadius: 12, padding: 20 }}>
      <h2 id={id} style={{ marginTop: 0 }}>{t('picker.label')}</h2>
      {choices?.length ? (
        <label>
          {t('picker.sessions')}
          <select ref={select} size={5} defaultValue="0" style={{ display: 'block', width: '100%', marginBlock: 12, font: 'inherit' }}>
            {choices.map(({ title }, i) => (
              <option key={i} value={i}>{i + 1}. {title || t('picker.untitled')}</option>
            ))}
          </select>
        </label>
      ) : (
        <p role="status">{t(changed ? 'picker.changed' : choices ? 'picker.empty' : 'picker.unavailable')}</p>
      )}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {choices?.length
          ? <button style={control} type="button" onClick={open}>{t('picker.open')}</button>
          : <button style={control} ref={retry} type="button" onClick={() => {
              setChanged(false)
              setChoices(list())
            }}>{t('picker.retry')}</button>}
        <button style={control} type="button" onClick={() => dialog.current?.close()}>{t('picker.cancel')}</button>
      </div>
    </dialog>
  )
}
