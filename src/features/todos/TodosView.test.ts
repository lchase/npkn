import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Doc, Page } from '../../core/types'
import { TodosView } from './TodosView'

// Renders the real view (not just the grouping), so the row markup, the click and a live props change
// are covered: the parts a unit test of sections.ts can't see.
;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const task = (text: string, iso: string): Doc => ({
  type: 'taskList',
  content: [{
    type: 'taskItem', attrs: { checked: false },
    content: [{ type: 'paragraph', content: [{ type: 'text', text }, { type: 'chip', attrs: { kind: 'date', value: iso, iso } }] }],
  }],
})
const page = (id: string, title: string, frontmatter?: string, content: Doc[] = []): Page => ({
  id, parentId: null, title, createdAt: 1, updatedAt: 1, frontmatter, content: { type: 'doc', content },
})

let host: HTMLElement
let root: Root
const render = (pages: Page[], onOpen = vi.fn()) => {
  act(() => root.render(createElement(TodosView, { pages, onOpen })))
  return onOpen
}
// Section heading text ("Overdue 2" -> "Overdue") for the tbody holding the row with this text.
const sectionOf = (text: string) => {
  const row = [...host.querySelectorAll('tbody tr')].find(r => r.textContent?.includes(text))
  return row?.closest('tbody')?.querySelector('tr.sect th')?.firstChild?.textContent?.trim() ?? null
}
const dueRow = (title: string) =>
  [...host.querySelectorAll<HTMLTableRowElement>('tr.due-page')].find(r => r.textContent?.includes(title)) ?? null

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2027, 0, 10, 15, 30))
  localStorage.clear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

describe('TodosView due pages', () => {
  it('renders a due page as a page row: title, date, page icon, no checkbox', () => {
    render([page('n', 'Notes', undefined, [task('ship it ', '2027-01-20')]), page('l', 'Launch', 'due: 2027-01-15\n')])
    const row = dueRow('Launch')!
    expect(row).not.toBeNull()
    expect(row.querySelector('input[type=checkbox]')).toBeNull()
    expect(row.querySelector('.due-page-title svg')).not.toBeNull()
    expect(row.querySelector('.chip-date')?.textContent).toBeTruthy()
    // The todo beside it still has its checkbox, so the two are told apart.
    const todo = [...host.querySelectorAll('tbody tr')].find(r => r.textContent?.includes('ship it'))!
    expect(todo.querySelector('input[type=checkbox]')).not.toBeNull()
  })

  it('clicking the title opens the page', () => {
    const onOpen = render([page('launch-id', 'Launch', 'due: 2027-01-15\n')])
    const btn = dueRow('Launch')!.querySelector<HTMLButtonElement>('.due-page-title')!
    act(() => btn.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(onOpen).toHaveBeenCalledWith('launch-id')
  })

  it('shows due pages when there are no todos, with no empty-state text', () => {
    render([page('l', 'Launch', 'due: 2027-01-15\n')])
    expect(dueRow('Launch')).not.toBeNull()
    expect(host.querySelector('.empty')).toBeNull()
  })

  it('follows edits to due: moves, stays overdue, and goes when removed or invalid', () => {
    const at = (fm?: string) => [page('l', 'Launch', fm)]
    render(at('due: 2027-01-15\n'))
    expect(sectionOf('Launch')).toBe('Upcoming')
    render(at('due: 2027-01-10\n'))
    expect(sectionOf('Launch')).toBe('Today')
    render(at('due: 2027-01-03\n'))
    expect(sectionOf('Launch')).toBe('Overdue')
    // Time passing doesn't clear it: a past date stays overdue until the property changes.
    act(() => vi.setSystemTime(new Date(2027, 5, 1)))
    render(at('due: 2027-01-03\n'))
    expect(sectionOf('Launch')).toBe('Overdue')
    render(at('due: 2027-02-30\n'))
    expect(dueRow('Launch')).toBeNull()
    render(at('type: note\n'))
    expect(dueRow('Launch')).toBeNull()
  })

  it('lists due pages under "To do" by status', () => {
    render([page('l', 'Launch', 'due: 2027-01-15\n')])
    const byStatus = [...host.querySelectorAll('button')].find(b => b.textContent === 'By status')!
    act(() => byStatus.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(sectionOf('Launch')).toBe('To do')
  })
})
