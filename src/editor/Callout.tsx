import { Node, mergeAttributes } from '@tiptap/core'
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react'
import { CALLOUT_TYPES, isCalloutType, type CalloutType } from '../core/callouts'
import { CautionIcon, ImportantIcon, NoteIcon, TipIcon, WarningIcon } from '../ui/icons'

const ICONS: Record<CalloutType, (p: { size?: number }) => JSX.Element> = {
  note: NoteIcon,
  tip: TipIcon,
  important: ImportantIcon,
  warning: WarningIcon,
  caution: CautionIcon,
}

const label = (t: string) => t[0].toUpperCase() + t.slice(1)

function CalloutView({ node, updateAttributes }: NodeViewProps) {
  const type: CalloutType = isCalloutType(node.attrs.type) ? node.attrs.type : 'note'
  const Icon = ICONS[type]
  return (
    <NodeViewWrapper className="callout" data-callout={type}>
      <div className="callout-head" contentEditable={false}>
        <Icon size={15} />
        {/* The select shows the type's name and changes it. */}
        <select value={type} onChange={e => updateAttributes({ type: e.target.value })} aria-label="Callout type">
          {CALLOUT_TYPES.map(t => (
            <option key={t} value={t}>
              {label(t)}
            </option>
          ))}
        </select>
      </div>
      <NodeViewContent className="callout-body" />
    </NodeViewWrapper>
  )
}

/**
 * A note/tip/important/warning/caution box. In files it is GitHub's `> [!TYPE]` quote (core/markdown.ts);
 * markdown import hands it over as `<div data-callout="type">`. Enter on an empty last line leaves it
 * through the default `liftEmptyBlock`, as in a quote.
 */
export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      type: {
        default: 'note',
        parseHTML: el => {
          const t = el.getAttribute('data-callout')?.toLowerCase()
          return isCalloutType(t) ? t : 'note'
        },
        renderHTML: attrs => ({ 'data-callout': attrs.type }),
      },
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-callout]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { class: 'callout' }), 0]
  },

  addNodeView() {
    return ReactNodeViewRenderer(CalloutView)
  },
})
