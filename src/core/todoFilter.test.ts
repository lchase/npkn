import { describe, expect, it } from 'vitest'
import { filterTodos, todoFacets } from './todoFilter'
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

describe('todoFacets', () => {
  const order = ['todo', 'doing', 'done']
  const off = { cat: null, status: null, showDone: false }

  it('counts open todos, statuses in registry order and labels most-used first', () => {
    const f = todoFacets(todos, order, off)
    expect(f.statuses).toEqual([['doing', 2]])
    expect(f.labels).toEqual([['home', 1], ['work', 1]])
  })
  it('keeps an active label listed at 0 when no listed todo has it any more', () => {
    expect(todoFacets(todos, order, { ...off, cat: 'gone' }).labels).toEqual([['home', 1], ['work', 1], ['gone', 0]])
  })
  it('keeps an active status listed at 0, in registry order', () => {
    expect(todoFacets(todos, order, { ...off, status: 'todo' }).statuses).toEqual([['todo', 0], ['doing', 2]])
  })
  it('appends an active status that is missing from the registry', () => {
    expect(todoFacets(todos, order, { ...off, status: 'vanished' }).statuses).toEqual([['doing', 2], ['vanished', 0]])
  })
  it('keeps a filter only done todos carry listed when show done is off', () => {
    const done = [todo('Shipped', { closed: true, categories: ['ship'], status: { label: 'done', group: 'done' } })]
    const f = todoFacets(done, order, { ...off, cat: 'ship', status: 'done' })
    expect(f.labels).toEqual([['ship', 0]])
    expect(f.statuses).toEqual([['done', 0]])
    expect(todoFacets(done, order, { ...off, showDone: true })).toEqual({ statuses: [['done', 1]], labels: [['ship', 1]] })
  })
})
