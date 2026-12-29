import type { Todo } from './todos'

export interface TodoFilter {
  /** Free text; matched against the todo text and its page title only, not labels or dates. */
  query: string
  cat: string | null
  /** Lower-cased status label. */
  status: string | null
  showDone: boolean
}

/** What the filter reads. Due pages (listed beside todos) have no text and match on their title. */
export type Filterable = Pick<Todo, 'pageTitle' | 'closed' | 'categories' | 'status'> & { text?: string }

/** The Todos view's list: a todo is shown only when it passes every filter. */
export function filterTodos<T extends Filterable>(todos: T[], f: TodoFilter): T[] {
  const q = f.query.trim().toLowerCase()
  return todos.filter(
    t =>
      (f.showDone || !t.closed) &&
      (!f.cat || t.categories.includes(f.cat)) &&
      (!f.status || t.status?.label.toLowerCase() === f.status) &&
      (!q || !!t.text?.toLowerCase().includes(q) || t.pageTitle.toLowerCase().includes(q)),
  )
}

export type Facet = readonly [name: string, count: number]

/**
 * The side panel's status and label lists with counts. An active filter stays listed (at 0) when nothing
 * listed carries it any more, e.g. a remembered filter whose label was removed, so it can always be
 * turned off. Statuses keep the registry's `order`; labels go most-used first.
 */
export function todoFacets(
  todos: Todo[],
  order: string[],
  f: Pick<TodoFilter, 'cat' | 'status' | 'showDone'>,
): { statuses: Facet[]; labels: Facet[] } {
  const open = todos.filter(t => f.showDone || !t.closed)
  const tally = (pick: (t: Todo) => string[]) => {
    const m = new Map<string, number>()
    for (const t of open) for (const k of pick(t)) m.set(k, (m.get(k) ?? 0) + 1)
    return m
  }
  const st = tally(t => (t.status ? [t.status.label.toLowerCase()] : []))
  const cats = tally(t => t.categories)
  if (f.status && !st.has(f.status)) st.set(f.status, 0)
  if (f.cat && !cats.has(f.cat)) cats.set(f.cat, 0)
  const statuses: Facet[] = order.filter(s => st.has(s)).map(s => [s, st.get(s)!] as const)
  if (f.status && !order.includes(f.status)) statuses.push([f.status, 0])
  return { statuses, labels: [...cats].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) }
}
