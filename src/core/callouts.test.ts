import { describe, expect, it } from 'vitest'
import { buildContext } from '../features/ask/retrieve'
import { CALLOUT_TYPES } from './callouts'
import { docToMarkdown, markdownToPage } from './markdown'
import { extractTodos, toggleTodo } from './todos'
import type { Doc, Page } from './types'

const read = (md: string) => markdownToPage(md, 'x.md').content
const first = (md: string) => read(md).content![0]
const roundTrip = (md: string) => docToMarkdown(read(md))
const page = (md: string): Page => ({ id: 'p', parentId: null, title: 'P', content: read(md), createdAt: 1, updatedAt: 1 })

describe('reading callouts', () => {
  it.each(CALLOUT_TYPES.flatMap(t => [t.toUpperCase(), t]))('reads [!%s] as a callout', marker => {
    const n = first(`> [!${marker}]\n> Back up the folder first.`)
    expect(n.type).toBe('callout')
    expect(n.attrs?.type).toBe(marker.toLowerCase())
    expect(n.content).toEqual([{ type: 'paragraph', content: [{ type: 'text', text: 'Back up the folder first.' }] }])
  })

  it.each([
    ['an ordinary quote', '> Just a quote.'],
    ['an unknown type', '> [!FOO]\n> Text.'],
    ['text on the marker line', '> [!NOTE] Text.'],
  ])('keeps %s as a quote', (_, md) => {
    const n = first(md)
    expect(n.type).toBe('blockquote')
    expect(docToMarkdown(read(md))).toContain(md.split('\n').pop()!.slice(2))
  })
})

describe('writing callouts', () => {
  it.each(CALLOUT_TYPES)('round-trips a %s callout with the type in capitals', type => {
    const md = `> [!${type.toUpperCase()}]\n> Back up the folder first.`
    expect(roundTrip(md)).toBe(md)
    expect(roundTrip(`> [!${type}]\n> Back up the folder first.`)).toBe(md)
  })

  it.each([
    ['two paragraphs', '> [!TIP]\n> One.\n>\n> Two.'],
    ['a list', '> [!NOTE]\n> Steps:\n>\n> - one\n> - two'],
    ['todos', '> [!IMPORTANT]\n> - [ ] open\n> - [x] done'],
    ['a code block', '> [!CAUTION]\n> ```ts\n> const a = 1\n>\n> const b = 2\n> ```'],
  ])('round-trips %s', (_, md) => {
    expect(roundTrip(md)).toBe(md)
  })

  it('keeps the text around a callout', () => {
    const md = 'Before.\n\n> [!WARNING]\n> Careful.\n\nAfter.'
    expect(roundTrip(md)).toBe(md)
  })
})

describe('todos in callouts', () => {
  it('finds and ticks a todo inside a callout', () => {
    const p = page('> [!NOTE]\n> - [ ] Back up the folder')
    const [todo] = extractTodos([p])
    expect(todo.text).toContain('Back up the folder')
    expect(todo.checked).toBe(false)
    const ticked = toggleTodo(p, todo.index)
    expect(extractTodos([{ ...p, content: ticked }])[0].checked).toBe(true)
    expect(docToMarkdown(ticked as Doc)).toBe('> [!NOTE]\n> - [x] Back up the folder')
  })
})

describe('Ask context', () => {
  it('includes callout text', () => {
    const { system } = buildContext([page('> [!WARNING]\n> The vault code is 4711.')], 'vault code')
    expect(system).toContain('The vault code is 4711.')
  })
})
