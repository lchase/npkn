/** GitHub's alert types. The markdown form is a quote whose first line is only `[!TYPE]`. */
export const CALLOUT_TYPES = ['note', 'tip', 'important', 'warning', 'caution'] as const
export type CalloutType = (typeof CALLOUT_TYPES)[number]

export const isCalloutType = (s: unknown): s is CalloutType =>
  typeof s === 'string' && (CALLOUT_TYPES as readonly string[]).includes(s)

/**
 * The type named by a marker line (`[!WARNING]`, any case), else null. The line must hold only the
 * marker: `[!NOTE] text` is an ordinary quote, as on GitHub.
 */
export function calloutMarker(line: string): CalloutType | null {
  const m = /^\s*\[!(\w+)\]\s*$/.exec(line)
  const type = m?.[1].toLowerCase()
  return isCalloutType(type) ? type : null
}
