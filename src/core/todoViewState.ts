/**
 * The Todos view's search and filters, remembered per device (localStorage, never a page or the notebook
 * folder). Pure over the storage it is given so it can be tested; anything unreadable means "no filters".
 */
export type TodoFilters = { query: string; cat: string | null; status: string | null }

export const TODO_FILTERS_KEY = 'npkn.todoFilters'

type Store = { getItem(key: string): string | null; setItem(key: string, value: string): void }

const empty = (): TodoFilters => ({ query: '', cat: null, status: null })
const str = (v: unknown) => (typeof v === 'string' ? v : '')

export function loadTodoFilters(store: Store | undefined): TodoFilters {
  try {
    const raw = store?.getItem(TODO_FILTERS_KEY)
    const v: unknown = raw ? JSON.parse(raw) : null
    if (!v || typeof v !== 'object' || Array.isArray(v)) return empty()
    const o = v as Record<string, unknown>
    return { query: str(o.query), cat: str(o.cat) || null, status: str(o.status) || null }
  } catch {
    return empty()
  }
}

export function saveTodoFilters(store: Store | undefined, f: TodoFilters) {
  try {
    store?.setItem(TODO_FILTERS_KEY, JSON.stringify(f))
  } catch {
    /* the filters just won't persist */
  }
}
