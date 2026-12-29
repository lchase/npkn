import { describe, expect, it } from 'vitest'
import { loadTodoFilters, saveTodoFilters, TODO_FILTERS_KEY, type TodoFilters } from './todoViewState'

const memory = (init: Record<string, string> = {}) => {
  const m = new Map(Object.entries(init))
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    raw: (k: string) => m.get(k),
  }
}
const throwing = {
  getItem: (): string | null => {
    throw new Error('denied')
  },
  setItem: () => {
    throw new Error('quota')
  },
}
const empty: TodoFilters = { query: '', cat: null, status: null }

describe('todo view filters', () => {
  it('round-trips search, label and status', () => {
    const s = memory()
    const f = { query: 'plumb', cat: 'home', status: 'doing' }
    saveTodoFilters(s, f)
    expect(loadTodoFilters(s)).toEqual(f)
  })
  it('remembers cleared values', () => {
    const s = memory()
    saveTodoFilters(s, { query: 'x', cat: 'home', status: 'doing' })
    saveTodoFilters(s, empty)
    expect(loadTodoFilters(s)).toEqual(empty)
  })
  it('saves under the npkn. prefix', () => {
    const s = memory()
    saveTodoFilters(s, { query: 'a', cat: null, status: null })
    expect(TODO_FILTERS_KEY.startsWith('npkn.')).toBe(true)
    expect(s.raw(TODO_FILTERS_KEY)).toBeDefined()
  })
  it('nothing saved gives no filters', () => {
    expect(loadTodoFilters(memory())).toEqual(empty)
  })
  it('no storage at all gives no filters', () => {
    expect(loadTodoFilters(undefined)).toEqual(empty)
    expect(() => saveTodoFilters(undefined, empty)).not.toThrow()
  })
  it('a corrupt value gives no filters', () => {
    for (const v of ['{', 'null', '42', '"text"', '[]']) {
      expect(loadTodoFilters(memory({ [TODO_FILTERS_KEY]: v }))).toEqual(empty)
    }
  })
  it('drops fields of the wrong type and keeps the valid ones', () => {
    const s = memory({ [TODO_FILTERS_KEY]: JSON.stringify({ query: 7, cat: 'work', status: ['doing'] }) })
    expect(loadTodoFilters(s)).toEqual({ query: '', cat: 'work', status: null })
    const t = memory({ [TODO_FILTERS_KEY]: JSON.stringify({ query: 'q', cat: '', status: {} }) })
    expect(loadTodoFilters(t)).toEqual({ query: 'q', cat: null, status: null })
  })
  it('storage that throws gives no filters and no error', () => {
    expect(loadTodoFilters(throwing)).toEqual(empty)
    expect(() => saveTodoFilters(throwing, { query: 'a', cat: 'b', status: 'c' })).not.toThrow()
  })
})
