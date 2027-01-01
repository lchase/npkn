import { describe, expect, it } from 'vitest'
import { effectiveRegistry } from './labels'
import { extractTodos, setTodoClosed, toggleTodo } from './todos'
import type { Doc, Page } from './types'

const t = (text: string): Doc => ({ type: 'text', text })
const chip = (value: string, kind = 'category', iso: string | null = null): Doc => ({ type: 'chip', attrs: { kind, value, iso } })
const item = (checked: boolean, ...c: Doc[]): Doc => ({ type: 'taskItem', attrs: { checked }, content: [{ type: 'paragraph', content: c }] })
const page = (...items: Doc[]): Page => ({
  id: 'p', parentId: null, title: 'P', createdAt: 1, updatedAt: 1,
  content: { type: 'doc', content: [{ type: 'taskList', content: items }] },
})

const reg = effectiveRegistry({ waiting: { kind: 'status', group: 'active' } })

describe('extractTodos with statuses', () => {
  const todos = extractTodos(
    [
      page(
        item(false, t('plain '), chip('work')),
        item(false, t('in flight '), chip('doing'), chip('work')),
        item(false, t('stuck '), chip('blocked')),
        item(true, t('ticked '), chip('work')),
        item(false, t('labelled done '), chip('done'), chip('work')),
        item(false, t('custom '), chip('Waiting')),
      ),
    ],
    reg,
  )
  const by = (text: string) => todos.find(x => x.text === text)!

  it('separates status labels from categories', () => {
    expect(by('in flight').categories).toEqual(['work'])
    expect(by('in flight').status).toEqual({ label: 'doing', group: 'active' })
  })
  it('a todo with no status label has status null and stays open', () => {
    expect(by('plain').status).toBeNull()
    expect(by('plain').closed).toBe(false)
  })
  it('active statuses are still open', () => {
    expect(by('in flight').closed).toBe(false)
    expect(by('stuck').closed).toBe(false)
  })
  it('closed means ticked OR carrying a done status', () => {
    expect(by('ticked').closed).toBe(true)
    expect(by('labelled done').closed).toBe(true)
    expect(by('labelled done').checked).toBe(false)
  })
  it('honours user-defined statuses, case-insensitively', () => {
    expect(by('custom').status?.group).toBe('active')
    expect(by('custom').categories).toEqual([])
  })
})

describe('setTodoClosed', () => {
  it('ticks a todo', () => {
    const p = page(item(false, t('a ')))
    const next = setTodoClosed(p, 0, true, reg)
    expect(next.content![0].content![0].attrs!.checked).toBe(true)
  })

  it('reopening unticks it AND removes a done status, but keeps other labels and the date', () => {
    const p = page(item(true, t('a '), chip('done'), chip('work'), chip('x', 'date', '2026-10-20')))
    const next = setTodoClosed(p, 0, false, reg)
    const it0 = next.content![0].content![0]
    expect(it0.attrs!.checked).toBe(false)
    const kept = it0.content![0].content!.filter(n => n.type === 'chip').map(n => n.attrs!.value)
    expect(kept).toEqual(['work', 'x'])
  })

  it('reopening leaves an active status alone', () => {
    const p = page(item(true, t('a '), chip('doing')))
    const next = setTodoClosed(p, 0, false, reg)
    expect(next.content![0].content![0].content![0].content!.some(n => n.attrs?.value === 'doing')).toBe(true)
  })

  it('does not mutate the original page', () => {
    const p = page(item(true, t('a '), chip('done')))
    setTodoClosed(p, 0, false, reg)
    expect(p.content!.content![0].content![0].attrs!.checked).toBe(true)
    expect(JSON.stringify(p)).toContain('"done"')
  })
})

/** A task item with sub-items nested beneath it, as TipTap stores them. */
const nested = (checked: boolean, text: string, ...children: Doc[]): Doc => ({
  type: 'taskItem',
  attrs: { checked },
  content: [{ type: 'paragraph', content: [t(text)] }, { type: 'taskList', content: children }],
})
const list = (...items: Doc[]): Doc => ({ type: 'taskList', content: items })
const doc = (id: string, title: string, ...blocks: Doc[]): Page => ({
  id, parentId: null, title, createdAt: 1, updatedAt: 1, content: { type: 'doc', content: blocks },
})
const date = (iso: string) => chip(iso, 'date', iso)

/** Every taskItem in document order, with its own text and tick. */
function ticks(d: Doc): { text: string; checked: boolean }[] {
  const out: { text: string; checked: boolean }[] = []
  const go = (n: Doc) => {
    if (n.type === 'taskItem') {
      const para = n.content?.find(c => c.type === 'paragraph')
      const text = (para?.content ?? []).filter(c => c.type === 'text').map(c => c.text).join('').trim()
      out.push({ text, checked: !!n.attrs?.checked })
    }
    n.content?.forEach(go)
  }
  go(d)
  return out
}

describe('extractTodos dates', () => {
  it('returns the ISO date of a date chip, and null without one', () => {
    const [dated, plain] = extractTodos([page(item(false, t('dated '), date('2026-10-20')), item(false, t('plain ')))], reg)
    expect(dated.date).toBe('2026-10-20')
    expect(plain.date).toBeNull()
  })
  it('with two date chips, the last one counts', () => {
    const [x] = extractTodos([page(item(false, t('two '), date('2026-10-20'), date('2026-11-03')))], reg)
    expect(x.date).toBe('2026-11-03')
  })
  it('a later date chip without an iso keeps the earlier date', () => {
    const [x] = extractTodos([page(item(false, t('two '), date('2026-10-20'), chip('someday', 'date', null)))], reg)
    expect(x.date).toBe('2026-10-20')
  })
})

describe('extractTodos structure and indexes', () => {
  it('a nested todo is its own entry, directly after its parent, and not part of its text', () => {
    const todos = extractTodos([page(nested(false, 'parent', item(false, t('child'))), item(false, t('after')))], reg)
    expect(todos.map(x => x.text)).toEqual(['parent', 'child', 'after'])
  })

  it('counts every todo in reading order across lists and nesting, restarting per page', () => {
    const todos = extractTodos(
      [
        doc('p1', 'One',
          list(item(false, t('a')), nested(false, 'b', item(false, t('b1')), nested(false, 'b2', item(false, t('b2x'))))),
          { type: 'paragraph', content: [t('between')] },
          list(item(false, t('c'))),
        ),
        doc('p2', 'Two', list(item(false, t('d')), item(false, t('e')))),
      ],
      reg,
    )
    expect(todos.map(x => [x.pageId, x.text, x.index])).toEqual([
      ['p1', 'a', 0], ['p1', 'b', 1], ['p1', 'b1', 2], ['p1', 'b2', 3], ['p1', 'b2x', 4], ['p1', 'c', 5],
      ['p2', 'd', 0], ['p2', 'e', 1],
    ])
  })

  it('leaves out an empty todo but it still takes an index', () => {
    const todos = extractTodos([page(item(false, t('a')), item(false), item(false, t('b')))], reg)
    expect(todos.map(x => [x.text, x.index])).toEqual([['a', 0], ['b', 2]])
  })

  it('treats whitespace-only text as empty', () => {
    expect(extractTodos([page(item(false, t('   ')))], reg)).toEqual([])
  })

  it('keeps a todo that has only a chip', () => {
    const todos = extractTodos([page(item(false, chip('work')), item(false, date('2026-10-20')))], reg)
    expect(todos.map(x => [x.text, x.categories, x.date, x.index])).toEqual([
      ['', ['work'], null, 0],
      ['', [], '2026-10-20', 1],
    ])
  })

  it('a page without content gives no todos and no error', () => {
    const empty: Page = { id: 'e', parentId: null, title: 'E', content: null, updatedAt: 1 }
    expect(extractTodos([empty], reg)).toEqual([])
  })

  it('reports a page without a title as Untitled', () => {
    const [x] = extractTodos([doc('u', '', list(item(false, t('a'))))], reg)
    expect(x.pageTitle).toBe('Untitled')
  })
})

describe('toggleTodo', () => {
  it('ticks an unticked todo and unticks a ticked one', () => {
    const p = page(item(false, t('a')), item(true, t('b')))
    expect(ticks(toggleTodo(p, 0))).toEqual([{ text: 'a', checked: true }, { text: 'b', checked: true }])
    expect(ticks(toggleTodo(p, 1))).toEqual([{ text: 'a', checked: false }, { text: 'b', checked: false }])
  })

  it('changes only the nested todo at that index', () => {
    const p = page(nested(false, 'parent', item(false, t('child')), item(true, t('sibling'))), item(false, t('after')))
    expect(ticks(toggleTodo(p, 1))).toEqual([
      { text: 'parent', checked: false },
      { text: 'child', checked: true },
      { text: 'sibling', checked: true },
      { text: 'after', checked: false },
    ])
  })

  it('each index from extractTodos toggles the todo with that text', () => {
    const p = doc('p', 'P',
      list(item(false, t('a')), item(false), nested(false, 'b', item(false), item(false, t('b1')))),
      list(item(true, t('c')), nested(false, '', item(false, t('d')))),
    )
    const todos = extractTodos([p], reg)
    expect(todos.map(x => x.text)).toEqual(['a', 'b', 'b1', 'c', 'd'])
    const before = ticks(p.content!)
    for (const todo of todos) {
      const after = ticks(toggleTodo(p, todo.index))
      const changed = after.filter((x, i) => x.checked !== before[i].checked)
      expect(changed.map(x => x.text)).toEqual([todo.text])
      expect(changed[0].checked).toBe(!todo.checked)
    }
  })

  it('returns the document unchanged for an index that does not exist', () => {
    const p = page(item(false, t('a')), item(true, t('b')))
    expect(toggleTodo(p, 2)).toEqual(p.content)
    expect(toggleTodo(p, -1)).toEqual(p.content)
  })

  it('never changes the page it was given', () => {
    const p = page(nested(false, 'parent', item(true, t('child'))))
    const snapshot = structuredClone(p)
    const next = toggleTodo(p, 1)
    expect(p).toEqual(snapshot)
    expect(next).not.toBe(p.content)
  })
})
