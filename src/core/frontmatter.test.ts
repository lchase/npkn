import { describe, expect, it } from 'vitest'
import { frontDue, isPinned } from './frontmatter'

describe('isPinned', () => {
  it.each(['pinned: true\n', 'pinned: "true"\n', 'type: note\npinned: TRUE\n'])('pins %j', fm => {
    expect(isPinned(fm)).toBe(true)
  })

  it.each([undefined, '', 'type: note\n', 'pinned: false\n', 'pinned: "yes"\n', 'pinned: "false"\n', 'pinned: [true]\n', 'pinned: true\n  bad: [\n'])(
    'does not pin %j',
    fm => expect(isPinned(fm)).toBe(false),
  )
})

describe('frontDue', () => {
  it.each([
    ['due: 2027-01-15\n', '2027-01-15'],
    ['due: "2027-01-15"\n', '2027-01-15'],
    ["type: note\ndue: '2024-02-29'\n", '2024-02-29'],
  ])('reads %j', (fm, iso) => expect(frontDue(fm)).toBe(iso))

  it.each([
    undefined,
    '',
    'type: note\n',
    'due:\n',
    'due: ""\n',
    'due: 2027-02-30\n',
    'due: 2027-13-01\n',
    'due: 2027-1-5\n',
    'due: next friday\n',
    'due: 20270115\n',
    'due: [2027-01-15]\n',
    'due: true\n',
    'due: 2027-01-15\n  bad: [\n',
  ])('ignores %j', fm => expect(frontDue(fm)).toBeNull())
})
