import { describe, expect, it } from 'vitest'
import { frontDue, isPinned, resolveDueWord } from './frontmatter'
import { parseDate } from './dates'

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

describe('resolveDueWord', () => {
  // Wednesday 14 October 2026, as in dates.test.ts.
  const now = new Date(2026, 9, 14, 15, 30)
  const run = (fm: string, before?: string) => resolveDueWord(fm, before, now)

  it.each(['today', 'tomorrow', 'tmrw', 'fri', 'Friday', 'wed', 'next-week', 'end-of-month', 'in-3-days', 'in-0-days', '10-15', '10-13', 'oct-15', '2026-2-3'])(
    'turns %j into the date a chip would get',
    word => {
      const iso = parseDate(word, now)
      expect(iso).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      expect(run(`type: note\ndue: ${word}\n`)).toBe(`type: note\ndue: ${iso}\n`)
    },
  )

  it('gives the expected dates for the named words', () => {
    expect(run('due: next-week\n')).toBe('due: 2026-10-19\n')
    expect(run('due: end-of-month\n')).toBe('due: 2026-10-31\n')
    expect(run('due: in-3-days\n')).toBe('due: 2026-10-17\n')
    expect(run('due: fri\n')).toBe('due: 2026-10-16\n')
  })

  it('leaves an ISO date as written', () => {
    expect(run('due: 2027-01-15\n')).toBe('due: 2027-01-15\n')
    expect(run("due: '2027-01-15'\n")).toBe("due: '2027-01-15'\n")
  })

  it.each(['due: soon\n', 'due: next friday\n', 'due: 2027-02-30\n', 'due:\n', 'due: ""\n', 'due: 5\n', 'due: [fri]\n', 'type: note\n', '', 'due: fri\n  bad: [\n'])(
    'leaves %j as written',
    fm => {
      expect(run(fm)).toBe(fm)
      expect(frontDue(run(fm))).toBeNull()
    },
  )

  it('keeps quoting, a trailing comment, other keys and order', () => {
    const fm = '# head\ntype: note  # kind\ndue: "fri"  # when\ntags: [a, "b"]\nowner: \'me\'\n'
    expect(run(fm)).toBe('# head\ntype: note  # kind\ndue: "2026-10-16"  # when\ntags: [a, "b"]\nowner: \'me\'\n')
    expect(run("due: 'in-3-days' # x\n")).toBe("due: '2026-10-17' # x\n")
    expect(run('due: fri # x')).toBe('due: 2026-10-16 # x')
  })

  it('changes nothing on a second pass, even days later', () => {
    const once = run('type: note\ndue: fri\n')
    expect(resolveDueWord(once, undefined, new Date(2026, 11, 1))).toBe(once)
  })

  it('does not convert a due that the edit left untouched', () => {
    const before = 'type: note\ndue: fri\n'
    expect(run('type: meeting\ndue: fri\n', before)).toBe('type: meeting\ndue: fri\n')
    expect(run('type: note\ndue: fri  # added a comment\n', before)).toBe('type: note\ndue: fri  # added a comment\n')
  })

  it('converts once due itself is changed', () => {
    expect(run('type: note\ndue: mon\n', 'type: note\ndue: fri\n')).toBe('type: note\ndue: 2026-10-19\n')
    expect(run('type: note\ndue: fri\n', 'type: note\n')).toBe('type: note\ndue: 2026-10-16\n')
    expect(run('type: note\ndue: fri\n', 'type: note\ndue:\n')).toBe('type: note\ndue: 2026-10-16\n')
  })
})
