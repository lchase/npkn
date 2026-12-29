import { describe, expect, it } from 'vitest'
import { filterTodos } from './todoFilter'
import type { Todo } from './todos'

const todo = (text: string, o: Partial<Todo> = {}): Todo => ({
  pageId: 'p', pageTitle: 'Inbox', index: 0, text, checked: false, closed: false,
  categories: [], status: null, date: null, ...o,
})

const todos: Todo[] = [
  todo('Call the plumber', { pageTitle: 'House', categories: ['home'] }),
  todo('Write report', { pageTitle: 'Work log', categories: ['work'], status: { label: 'doing', group: 'active' } }),
  todo('Fix leak', { pageTitle: 'House', status: { label: 'doing', group: 'active' }, date: '2026-12-30' }),
  todo('Book flights', { pageTitle: 'Trip', closed: true, checked: true }),
]
const texts = (xs: Todo[]) => xs.map(t => t.text)
const none = { cat: null, status: null, showDone: false }

describe('filterTodos', () => {
  it('matches the todo text', () => {
    expect(texts(filterTodos(todos, { ...none, query: 'plumb' }))).toEqual(['Call the plumber'])
  })
  it('matches the page title', () => {
    expect(texts(filterTodos(todos, { ...none, query: 'house' }))).toEqual(['Call the plumber', 'Fix leak'])
  })
  it('ignores case and outer spaces', () => {
    expect(texts(filterTodos(todos, { ...none, query: '  WRITE Rep  ' }))).toEqual(['Write report'])
  })
  it('an empty or blank search keeps everything the other filters allow', () => {
    expect(texts(filterTodos(todos, { ...none, query: '' }))).toEqual(['Call the plumber', 'Write report', 'Fix leak'])
    expect(texts(filterTodos(todos, { ...none, query: '   ' }))).toEqual(['Call the plumber', 'Write report', 'Fix leak'])
  })
  it('returns nothing when nothing matches', () => {
    expect(filterTodos(todos, { ...none, query: 'zebra' })).toEqual([])
  })
  it('does not search label names or dates', () => {
    expect(filterTodos(todos, { ...none, query: 'work' }).map(t => t.pageTitle)).toEqual(['Work log'])
    expect(filterTodos(todos, { ...none, query: 'home' })).toEqual([])
    expect(filterTodos(todos, { ...none, query: 'doing' })).toEqual([])
    expect(filterTodos(todos, { ...none, query: '2026' })).toEqual([])
  })
  it('combines with the category filter', () => {
    expect(texts(filterTodos(todos, { ...none, query: 'house', cat: 'home' }))).toEqual(['Call the plumber'])
  })
  it('combines with the status filter', () => {
    expect(texts(filterTodos(todos, { ...none, query: 'house', status: 'doing' }))).toEqual(['Fix leak'])
  })
  it('combines with category and status together', () => {
    expect(texts(filterTodos(todos, { query: 'r', cat: 'work', status: 'doing', showDone: false }))).toEqual(['Write report'])
    expect(filterTodos(todos, { query: 'house', cat: 'home', status: 'doing', showDone: false })).toEqual([])
  })
  it('hides closed todos unless show done is on', () => {
    expect(filterTodos(todos, { ...none, query: 'flights' })).toEqual([])
    expect(texts(filterTodos(todos, { ...none, query: 'flights', showDone: true }))).toEqual(['Book flights'])
  })
})
