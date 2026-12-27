import { useEffect, useRef, useState } from 'react'
import type { Editor } from '@tiptap/react'
import { changeChip, chipText } from './chip'

export interface ChipTarget {
  pos: number
  text: string
  x: number
  y: number
}

/** The chip at `pos` and where to anchor its popover (just below it). */
export function chipTargetAt(editor: Editor, pos: number): ChipTarget | null {
  const node = editor.state.doc.nodeAt(pos)
  if (node?.type.name !== 'chip') return null
  const dom = editor.view.nodeDOM(pos)
  const r = dom instanceof HTMLElement ? dom.getBoundingClientRect() : null
  const at = r ? { left: r.left, bottom: r.bottom } : editor.view.coordsAtPos(pos)
  return { pos, text: chipText(node.attrs), x: at.left, y: at.bottom + 6 }
}

/** Click-a-chip popover: one field, Enter saves by the typing rules, Escape or a click outside cancels. */
export function ChipEditor({ editor, target, onClose }: { editor: Editor; target: ChipTarget; onClose: () => void }) {
  const [text, setText] = useState(target.text)
  const [bad, setBad] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    input.current?.focus()
    input.current?.select()
    const outside = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) close.current()
    }
    document.addEventListener('mousedown', outside, true)
    return () => document.removeEventListener('mousedown', outside, true)
  }, [])

  const keys = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      if (changeChip(editor, target.pos, text) === 'refused') return setBad(true)
      onClose()
      editor.commands.focus()
    }
    if (e.key === 'Escape') (e.preventDefault(), onClose(), editor.commands.focus())
  }

  return (
    <div ref={box} className="chip-editor" style={{ left: Math.max(8, target.x), top: target.y }}>
      <input
        ref={input}
        value={text}
        onChange={e => (setText(e.target.value), setBad(false))}
        onKeyDown={keys}
        aria-label="Label or date"
        aria-invalid={bad}
        placeholder="label or date"
        className={bad ? 'bad' : ''}
      />
      {bad && <span className="chip-editor-hint">One word: a label like work, or a date like 2026-12-01</span>}
    </div>
  )
}
