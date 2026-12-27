import { InputRule, Node, mergeAttributes, type Editor } from '@tiptap/core'
import { parseDate, relativeLabel, isOverdue } from '../core/dates'

export function hueFor(s: string): number {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360
  return h
}

/** A chip's attributes for a typed word: a date if `parseDate` reads it, otherwise a category. */
function chipAttrs(word: string) {
  const iso = parseDate(word)
  return { kind: iso ? 'date' : 'category', value: word, iso }
}

/** What the edit field shows: the stored date for a date chip, so saving an old `@fri` unchanged keeps its day. */
export function chipText(attrs: Record<string, unknown>): string {
  return attrs.kind === 'date' && attrs.iso ? String(attrs.iso) : String(attrs.value ?? '')
}

/**
 * Change the chip at `pos` to `text` by the same rules as typing `@text `. A leading `@` and outer
 * spaces are ignored; empty text removes the chip. One transaction, so one undo restores it.
 */
export function changeChip(editor: Editor, pos: number, text: string): 'changed' | 'removed' | 'refused' {
  const { state, view } = editor
  const node = state.doc.nodeAt(pos)
  if (node?.type.name !== 'chip') return 'refused'
  const trimmed = text.trim()
  if (!trimmed) {
    view.dispatch(state.tr.delete(pos, pos + node.nodeSize))
    return 'removed'
  }
  const word = trimmed.replace(/^@/, '')
  if (!/^[\w-]+$/.test(word)) return 'refused'
  view.dispatch(state.tr.setNodeMarkup(pos, undefined, chipAttrs(word)))
  return 'changed'
}

/**
 * Inline chip. Typing `@word ` converts to a date chip if word parses as a date,
 * otherwise a category chip. Hyphens allowed: `@client-acme-q4 `.
 */
export const Chip = Node.create({
  name: 'chip',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: false,

  addAttributes() {
    return {
      kind: { default: 'category' }, // 'category' | 'date'
      value: { default: '' },
      iso: { default: null },
    }
  },

  parseHTML() {
    return [{ tag: 'span[data-chip]' }]
  },

  renderHTML({ node }) {
    const { kind, value, iso } = node.attrs
    const attrs: Record<string, string> = { 'data-chip': '', 'data-kind': kind }
    let label = value as string
    let cls = `chip chip-${kind}`
    if (kind === 'date' && iso) {
      label = relativeLabel(iso)
      if (isOverdue(iso)) cls += ' overdue'
    } else {
      attrs.style = `--h:${hueFor(value)}`
      // The label registry colors chips through this attribute (see core/labels labelCss).
      attrs['data-label'] = String(value).toLowerCase()
    }
    return ['span', mergeAttributes(attrs, { class: cls }), label]
  },

  // This is also the text the input rules see before the cursor. The trailing space matters: without it
  // a chip directly followed by a new `@doing ` reads as one glued word and never converts.
  renderText({ node }) {
    return '@' + node.attrs.value + ' '
  },

  addInputRules() {
    return [
      new InputRule({
        find: /(?:^|\s)@([\w-]+) $/,
        handler: ({ state, range, match }) => {
          const chip = this.type.create(chipAttrs(match[1]))
          // Keep the leading whitespace the regex swallowed.
          const from = match[0].startsWith('@') ? range.from : range.from + 1
          state.tr.replaceWith(from, range.to, [chip, state.schema.text(' ')])
        },
      }),
    ]
  },
})
