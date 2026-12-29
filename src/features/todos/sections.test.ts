import { describe, expect, it } from 'vitest'
import { effectiveRegistry, statusList } from '../../core/labels'
import { extractTodos } from '../../core/todos'
import { filterTodos } from '../../core/todoFilter'
import type { Doc, Page } from '../../core/types'
import { byDate, byStatus, duePages, isDuePage, type Row, type Section } from './sections'

const chip = (value: string, kind = 'category', iso: string | null = null): Doc => ({ type: 'chip', attrs: { kind, value, iso } })
const item = (text: string, ...c: Doc[]): Doc => ({
  type: 'taskItem', attrs: { checked: false }, content: [{ type: 'paragraph', content: [{ type: 'text', text }, ...c] }],
})
const page = (id: string, frontmatter?: string, ...items: Doc[]): Page => ({
  id, parentId: null, title: id, createdAt: 1, updatedAt: 1, frontmatter,
  content: { type: 'doc', content: items.length ? [{ type: 'taskList', content: items }] : [] },
})

const reg = effectiveRegistry()
const now = new Date(2027, 0, 10, 15, 30)
const pages = [
  page('Notes', undefined,
    item('old ', chip('2027-01-02', 'date', '2027-01-02')),
    item('later ', chip('2027-01-20', 'date', '2027-01-20'), chip('work')),
    item('soon ', chip('doing'), chip('2027-01-12', 'date', '2027-01-12')),
    item('undated '),
  ),
  page('Launch', 'type: project\ndue: 2027-01-15\n'),
  page('Taxes', 'due: "2027-01-05"\n'),
  page('Standup', 'due: 2027-01-10\n'),
  page('Broken', 'due: 2027-02-30\n'),
  page('NoDue', 'type: note\n'),
]
const rows = (): Row[] => [...extractTodos(pages, reg), ...duePages(pages)]
const name = (r: Row) => (isDuePage(r) ? `page:${r.pageTitle}` : r.text)
const shape = (s: Section[]) => Object.fromEntries(s.map(x => [x.key, x.items.map(name)]))
const all = { query: '', showDone: false, cat: null, status: null }

describe('due pages in the Todos view', () => {
  it('only pages with a real due date become rows', () => {
    expect(duePages(pages).map(p => [p.pageTitle, p.date])).toEqual([
      ['Launch', '2027-01-15'],
      ['Taxes', '2027-01-05'],
      ['Standup', '2027-01-10'],
    ])
  })

  it('places them in Overdue, Today and Upcoming, sorted by date among the todos', () => {
    expect(shape(byDate(filterTodos(rows(), all), now))).toEqual({
      overdue: ['old', 'page:Taxes'],
      today: ['page:Standup'],
      upcoming: ['soon', 'page:Launch', 'later'],
      none: ['undated'],
    })
  })

  it('a past due date stays overdue', () => {
    expect(shape(byDate(duePages(pages), new Date(2027, 5, 1)))).toEqual({ overdue: ['page:Taxes', 'page:Standup', 'page:Launch'] })
  })

  it('shows due pages when there are no todos', () => {
    const only = [page('Launch', 'due: 2027-01-15\n')]
    expect(shape(byDate(filterTodos([...extractTodos(only, reg), ...duePages(only)], all), now))).toEqual({ upcoming: ['page:Launch'] })
  })

  it('lists due pages under "To do" by status', () => {
    const order = statusList(reg).map(s => s.label)
    expect(shape(byStatus(filterTodos(rows(), all), order))).toEqual({
      active: ['soon'],
      todo: ['old', 'page:Taxes', 'page:Standup', 'page:Launch', 'later', 'undated'],
    })
  })

  it('a label or status filter hides them', () => {
    expect(filterTodos(rows(), { ...all, cat: 'work' }).map(name)).toEqual(['later'])
    expect(filterTodos(rows(), { ...all, status: 'doing' }).map(name)).toEqual(['soon'])
  })

  it('search matches due page titles', () => {
    expect(filterTodos(rows(), { ...all, query: 'launch' }).map(name)).toEqual(['page:Launch'])
    expect(filterTodos(rows(), { ...all, query: 'notes' }).map(name)).toEqual(['old', 'later', 'soon', 'undated'])
  })

  it('they are never closed, so "show done" off keeps them', () => {
    expect(filterTodos(duePages(pages), all)).toHaveLength(3)
  })
})
