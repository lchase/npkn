import { useEffect, useMemo, useState } from 'react'
import type { Page } from '../../core/types'
import { updatePage } from '../../data/pages'
import { registryFromPages, statusList } from '../../core/labels'
import { extractTodos, setTodoClosed, type Todo } from '../../core/todos'
import { isOverdue, relativeLabel } from '../../core/dates'
import { hueFor } from '../../editor/chip'
<<<<<<< 5c74a9f42bb19483c06b15a8b688d871eb4c53b5
import { filterTodos, todoFacets } from '../../core/todoFilter'
import { CloseIcon, SearchIcon } from '../../ui/icons'
import { loadTodoFilters, saveTodoFilters } from '../../core/todoViewState'
=======
import { filterTodos } from '../../core/todoFilter'
import { CloseIcon, PageIcon, SearchIcon } from '../../ui/icons'
import { byDate, byStatus, duePages, isDuePage } from './sections'
>>>>>>> 339ab22f207d832a928e515cfb17943b215d8e9e

type By = 'date' | 'status'

// Touching `localStorage` itself can throw when storage is blocked.
const storage = () => {
  try {
    return localStorage
  } catch {
    return undefined
  }
}

const BY_KEY = 'npkn.todoGroup'
const loadBy = (): By => {
  try {
    return localStorage.getItem(BY_KEY) === 'status' ? 'status' : 'date'
  } catch {
    return 'date'
  }
}

export function TodosView({ pages, onOpen }: { pages: Page[]; onOpen: (id: string) => void }) {
  const [saved] = useState(() => loadTodoFilters(storage()))
  const [cat, setCat] = useState<string | null>(saved.cat)
  const [status, setStatus] = useState<string | null>(saved.status)
  const [showDone, setShowDone] = useState(false)
  const [query, setQuery] = useState(saved.query)
  const [by, setByState] = useState<By>(loadBy)

  useEffect(() => saveTodoFilters(storage(), { query, cat, status }), [query, cat, status])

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

  const facets = useMemo(() => todoFacets(all, order, { cat, status, showDone }), [all, order, showDone, cat, status])

  const visible = filterTodos([...all, ...due], { query, cat, status, showDone })
  const searching = query.trim() !== ''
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
            ) : cat || status ? (
              <p className="empty">No todos match this filter.</p>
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
