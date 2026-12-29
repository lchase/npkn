import { afterEach, describe, expect, it, vi } from 'vitest'
import { Editor } from '@tiptap/core'
import { editorExtensions } from './extensions'
import { changeChip } from './chip'
import { markdownToPage } from '../core/markdown'

const chip = (value: string, kind = 'category', iso: string | null = null) => ({ type: 'chip', attrs: { kind, value, iso } })

let editor: Editor
afterEach(() => editor?.destroy())

/** "a @work b @home c" as one paragraph; returns the editor and each chip's position. */
function setup(first = chip('work'), second = chip('home')) {
  editor = new Editor({
    extensions: editorExtensions,
    content: {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a ' }, first, { type: 'text', text: ' b ' }, second, { type: 'text', text: ' c' }] }],
    },
  })
  const at: number[] = []
  editor.state.doc.descendants((n, pos) => {
    if (n.type.name === 'chip') at.push(pos)
  })
  return at
}

const chips = () => {
  const out: Record<string, unknown>[] = []
  editor.state.doc.descendants(n => {
    if (n.type.name === 'chip') out.push({ ...n.attrs })
  })
  return out
}

describe('changeChip', () => {
  it('replaces only the chip at that position', () => {
    const [pos] = setup()
    expect(changeChip(editor, pos, 'play')).toBe('changed')
    expect(chips()).toEqual([
      { kind: 'category', value: 'play', iso: null },
      { kind: 'category', value: 'home', iso: null },
    ])
    expect(editor.state.doc.textContent).toBe('a  b  c')
  })

  it('turns a category into a date and a date into a category', () => {
    const [pos, datePos] = setup(chip('work'), chip('fri', 'date', '2026-10-16'))
    changeChip(editor, pos, '2026-12-01')
    expect(chips()[0]).toEqual({ kind: 'date', value: '2026-12-01', iso: '2026-12-01' })
    changeChip(editor, datePos, 'work')
    expect(chips()[1]).toEqual({ kind: 'category', value: 'work', iso: null })
  })

  it('ignores a leading @ and surrounding spaces', () => {
    const [pos] = setup()
    changeChip(editor, pos, '@play')
    expect(chips()[0]).toMatchObject({ value: 'play' })
    changeChip(editor, pos, '  later ')
    expect(chips()[0]).toMatchObject({ value: 'later' })
  })

  it('refuses text that cannot be a chip and leaves the document alone', () => {
    const [pos] = setup()
    const before = editor.state.doc
    expect(changeChip(editor, pos, 'two words')).toBe('refused')
    expect(changeChip(editor, pos, '@')).toBe('refused')
    expect(editor.state.doc.eq(before)).toBe(true)
  })

  it('removes the chip when the text is empty', () => {
    const [pos] = setup()
    expect(changeChip(editor, pos, '  ')).toBe('removed')
    expect(editor.state.doc.nodeAt(pos)?.type.name).not.toBe('chip')
    expect(chips()).toEqual([{ kind: 'category', value: 'home', iso: null }])
  })

  it('is undone in one step', () => {
    const [pos] = setup()
    changeChip(editor, pos, '2026-12-01')
    editor.commands.undo()
    expect(chips()[0]).toEqual({ kind: 'category', value: 'work', iso: null })
  })

  it('refuses a position that is not a chip', () => {
    setup()
    expect(changeChip(editor, 1, 'x')).toBe('refused')
  })
})

describe('new date words in every way a chip is made', () => {
  // Wednesday 14 October 2026.
  const at = () => vi.useFakeTimers({ toFake: ['Date'] }).setSystemTime(new Date(2026, 9, 14, 15, 30))
  afterEach(() => vi.useRealTimers())

  /** Type one character at a time, so input rules fire as they do for a person. */
  function type(text: string) {
    for (const ch of text) {
      const { view } = editor
      const { from, to } = view.state.selection
      const handled = view.someProp('handleTextInput', f => f(view, from, to, ch, () => view.state.tr.insertText(ch, from, to)))
      if (!handled) view.dispatch(view.state.tr.insertText(ch, from, to))
    }
  }

  it('makes date chips when typed', () => {
    at()
    editor = new Editor({ extensions: editorExtensions, content: '<p></p>' })
    type('a @next-week @End-of-Month @in-3-days @in-3000000-days @in-1-day ')
    expect(chips()).toEqual([
      { kind: 'date', value: 'next-week', iso: '2026-10-19' },
      { kind: 'date', value: 'End-of-Month', iso: '2026-10-31' },
      { kind: 'date', value: 'in-3-days', iso: '2026-10-17' },
      { kind: 'category', value: 'in-3000000-days', iso: null },
      { kind: 'category', value: 'in-1-day', iso: null },
    ])
  })

  it('makes a date chip when a chip is edited', () => {
    at()
    const [pos] = setup()
    changeChip(editor, pos, 'in-0-days')
    expect(chips()[0]).toEqual({ kind: 'date', value: 'in-0-days', iso: '2026-10-14' })
  })

  it('makes date chips when markdown is imported', () => {
    at()
    const para = markdownToPage('Due @next-week, @end-of-month and @in-18-days.', 'x.md').content.content![0]
    expect(para.content!.filter(n => n.type === 'chip').map(n => n.attrs)).toEqual([
      { kind: 'date', value: 'next-week', iso: '2026-10-19' },
      { kind: 'date', value: 'end-of-month', iso: '2026-10-31' },
      { kind: 'date', value: 'in-18-days', iso: '2026-11-01' },
    ])
  })
})
