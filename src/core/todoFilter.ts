import type { Todo } from './todos'

export interface TodoFilter {
  /** Free text; matched against the todo text and its page title only, not labels or dates. */
  query: string
  cat: string | null
  /** Lower-cased status label. */
  status: string | null
  showDone: boolean
}

/** The Todos view's list: a todo is shown only when it passes every filter. */
export function filterTodos(todos: Todo[], f: TodoFilter): Todo[] {
  const q = f.query.trim().toLowerCase()
  return todos.filter(
    t =>
      (f.showDone || !t.closed) &&
      (!f.cat || t.categories.includes(f.cat)) &&
      (!f.status || t.status?.label.toLowerCase() === f.status) &&
      (!q || t.text.toLowerCase().includes(q) || t.pageTitle.toLowerCase().includes(q)),
  )
}
