import { useMemo, useState } from 'react'
import type { Page } from '../../core/types'
import { updatePage } from '../../data/pages'
import { registryFromPages, statusList } from '../../core/labels'
import { extractTodos, setTodoClosed, type Todo } from '../../core/todos'
import { isOverdue, relativeLabel } from '../../core/dates'
import { hueFor } from '../../editor/chip'
<<<<<<< 1b0d00954b218a21dece563f909c28b991a525a2
import { PageIcon } from '../../ui/icons'
import { byDate, byStatus, duePages, filterRows, isDuePage } from './sections'
=======
import { filterTodos } from '../../core/todoFilter'
import { CloseIcon, SearchIcon } from '../../ui/icons'
>>>>>>> ab30a18169477a1fd4bcf71ef933b126bac1563d

type By = 'date' | 'status'

const BY_KEY = 'npkn.todoGroup'
const loadBy = (): By => {
  try {
    return localStorage.getItem(BY_KEY) === 'status' ? 'status' : 'date'
  } catch {
    return 'date'
  }
}

export function TodosView({ pages, onOpen }: { pages: Page[]; onOpen: (id: string) => void }) {
  const [cat, setCat] = useState<string | null>(null)
  const [status, setStatus] = useState<string | null>(null)
  const [showDone, setShowDone] = useState(false)
  const [query, setQuery] = useState('')
  const [by, setByState] = useState<By>(loadBy)

  const setBy = (b: By) => {
    setByState(b)
    try {
      localStorage.setItem(BY_KEY, b)
    } catch {
      /* ignore */
    }
  }

  const registry = useMemo(() => registryFromPages(pages), [pages])
  const all = useMemo(() => extractTodos(pages, registry), [pages, registry])
  const due = useMemo(() => duePages(pages), [pages])
  const order = useMemo(() => statusList(registry).map(s => s.label), [registry])

  const facets = useMemo(() => {
    const open = all.filter(t => showDone || !t.closed)
    const tally = (pick: (t: Todo) => string[]) => {
      const m = new Map<string, number>()
      for (const t of open) for (const k of pick(t)) m.set(k, (m.get(k) ?? 0) + 1)
      return m
    }
    const st = tally(t => (t.status ? [t.status.label.toLowerCase()] : []))
    const cats = tally(t => t.categories)
    return {
      // Statuses keep the registry's order (to do, doing, done...); labels go most-used first.
      statuses: order.filter(s => st.has(s)).map(s => [s, st.get(s)!] as const),
      labels: [...cats].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    }
  }, [all, order, showDone])

<<<<<<< 1b0d00954b218a21dece563f909c28b991a525a2
  const visible = filterRows([...all, ...due], { showDone, cat, status })
=======
  const visible = filterTodos(all, { query, cat, status, showDone })
  const searching = query.trim() !== ''
>>>>>>> ab30a18169477a1fd4bcf71ef933b126bac1563d
  const sections = by === 'date' ? byDate(visible) : byStatus(visible, order)

  const toggle = async (t: Todo) => {
    const page = pages.find(p => p.id === t.pageId)
    if (!page?.content) return
    await updatePage(page.id, { content: setTodoClosed(page, t.index, !t.closed, registry) })
  }

  const chip = (label: string) => (
    <span className="chip chip-category" data-label={label.toLowerCase()} style={{ ['--h' as any]: hueFor(label) }}>
      {label}
    </span>
  )

  return (
    <div className="todos">
      <h1>Todos</h1>

      <div className="todos-body">
        <div className="todos-rail">
          <div className="todos-search">
            <SearchIcon size={14} />
            <input
              type="search"
              placeholder="Search todos"
              aria-label="Search todos"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Escape' && setQuery('')}
            />
            {query && (
              <button className="todos-search-clear" aria-label="Clear search" title="Clear search" onClick={() => setQuery('')}>
                <CloseIcon size={12} />
              </button>
            )}
          </div>

          <div className="seg" role="group" aria-label="Group by">
            <button className={by === 'date' ? 'on' : ''} onClick={() => setBy('date')}>By date</button>
            <button className={by === 'status' ? 'on' : ''} onClick={() => setBy('status')}>By status</button>
          </div>

          {facets.statuses.length > 0 && (
            <div className="facet">
              <h4>Status</h4>
              {facets.statuses.map(([s, n]) => (
                <button key={s} className={status === s ? 'on' : ''} onClick={() => setStatus(status === s ? null : s)}>
                  {chip(s)}
                  <em>{n}</em>
                </button>
              ))}
            </div>
          )}

          {facets.labels.length > 0 && (
            <div className="facet">
              <h4>Labels</h4>
              {facets.labels.map(([c, n]) => (
                <button key={c} className={cat === c ? 'on' : ''} onClick={() => setCat(cat === c ? null : c)}>
                  {chip(c)}
                  <em>{n}</em>
                </button>
              ))}
            </div>
          )}

          <label className="done-toggle">
            <input type="checkbox" checked={showDone} onChange={e => setShowDone(e.target.checked)} /> show done
          </label>
        </div>

        <div className="todos-main">
          {sections.length === 0 &&
            (searching ? (
              <p className="empty">No todos match “{query.trim()}”.</p>
            ) : (
              <p className="empty">Nothing here. Add a todo in any page with <code>[]</code>.</p>
            ))}
          {sections.length > 0 && (
            <table className="todos-table">
              <thead>
                <tr>
                  <th className="chk" />
                  <th>Task</th>
                  <th>Labels</th>
                  <th>Due</th>
                  <th>Page</th>
                </tr>
              </thead>
              {sections.map(g => (
                <tbody key={g.key}>
                  <tr className={'sect' + (g.tone === 'overdue' ? ' overdue' : '')}>
                    <th colSpan={5}>
                      {g.label} <span>{g.items.length}</span>
                    </th>
                  </tr>
                  {g.items.map(t =>
                    isDuePage(t) ? (
                      <tr key={'page:' + t.pageId} className="due-page">
                        <td className="chk" />
                        <td className="todo-text">
                          <button className="due-page-title" onClick={() => onOpen(t.pageId)}>
                            <PageIcon size={13} /> {t.pageTitle}
                          </button>
                        </td>
                        <td />
                        <td>
                          <span className={'chip chip-date' + (isOverdue(t.date) ? ' overdue' : '')}>{relativeLabel(t.date)}</span>
                        </td>
                        <td />
                      </tr>
                    ) : (
                      <tr key={t.pageId + t.index} className={t.closed ? 'checked' : ''}>
                        <td className="chk"><input type="checkbox" checked={t.closed} onChange={() => toggle(t)} /></td>
                        <td className="todo-text">{t.text || <em>untitled</em>}</td>
                        <td>
                          {t.status && chip(t.status.label)}
                          {t.categories.map(c => <span key={c}>{chip(c)}</span>)}
                        </td>
                        <td>
                          {t.date && <span className={'chip chip-date' + (isOverdue(t.date) ? ' overdue' : '')}>{relativeLabel(t.date)}</span>}
                        </td>
                        <td><button className="src" onClick={() => onOpen(t.pageId)}>{t.pageTitle}</button></td>
                      </tr>
                    ),
                  )}
                </tbody>
              ))}
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
