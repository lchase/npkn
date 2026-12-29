import { GROUP_LABEL, type Group } from '../../core/labels'
import { frontDue } from '../../core/frontmatter'
import type { Todo } from '../../core/todos'
import type { Page } from '../../core/types'
import { toISO } from '../../core/dates'

/**
 * A page with `due:` in its properties, listed beside the todos. It has the fields the grouping and
 * filters read, with no labels or status, so a label or status filter hides it.
 */
export interface DuePage {
  kind: 'page'
  pageId: string
  pageTitle: string
  date: string
  closed: false
  categories: string[]
  status: null
}

export type Row = Todo | DuePage

export const isDuePage = (r: Row): r is DuePage => 'kind' in r && r.kind === 'page'

export function duePages(pages: Page[]): DuePage[] {
  const out: DuePage[] = []
  for (const p of pages) {
    const date = frontDue(p.frontmatter)
    if (date) out.push({ kind: 'page', pageId: p.id, pageTitle: p.title || 'Untitled', date, closed: false, categories: [], status: null })
  }
  return out
}

export type Section = { key: string; label: string; items: Row[]; tone?: 'overdue' }

export function filterRows(rows: Row[], f: { showDone: boolean; cat: string | null; status: string | null }): Row[] {
  return rows.filter(
    t =>
      (f.showDone || !t.closed) &&
      (!f.cat || t.categories.includes(f.cat)) &&
      (!f.status || t.status?.label.toLowerCase() === f.status),
  )
}

export function byDate(rows: Row[], now = new Date()): Section[] {
  const today = toISO(now)
  const g: Record<string, Row[]> = { overdue: [], today: [], upcoming: [], none: [] }
  for (const t of rows) {
    if (!t.date) g.none.push(t)
    else if (t.date < today) g.overdue.push(t)
    else if (t.date === today) g.today.push(t)
    else g.upcoming.push(t)
  }
  const cmp = (a: Row, b: Row) => (a.date ?? '').localeCompare(b.date ?? '')
  g.overdue.sort(cmp)
  g.upcoming.sort(cmp)
  return [
    { key: 'overdue', label: 'Overdue', items: g.overdue, tone: 'overdue' as const },
    { key: 'today', label: 'Today', items: g.today },
    { key: 'upcoming', label: 'Upcoming', items: g.upcoming },
    { key: 'none', label: 'No date', items: g.none },
  ].filter(x => x.items.length)
}

export function byStatus(rows: Row[], order: string[]): Section[] {
  const rank = (t: Row) => (t.status ? Math.max(0, order.indexOf(t.status.label.toLowerCase())) : 0)
  const by = (a: Row, b: Row) => rank(a) - rank(b) || (a.date ?? '9999').localeCompare(b.date ?? '9999')
  const group = (g: Group) => rows.filter(t => !t.closed && t.status?.group === g).sort(by)
  return [
    { key: 'active', label: GROUP_LABEL.active, items: group('active') },
    // Open todos with no status are simply "to do", and so are due pages.
    {
      key: 'todo',
      label: GROUP_LABEL.todo,
      items: rows.filter(t => !t.closed && (!t.status || t.status.group === 'todo')).sort(by),
    },
    { key: 'done', label: GROUP_LABEL.done, items: rows.filter(t => t.closed) },
  ].filter(x => x.items.length)
}
