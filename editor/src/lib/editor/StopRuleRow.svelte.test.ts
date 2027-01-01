// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import type { BreakRule } from '$lib/editor/algorithmDefinition'
import StopRuleRow from './StopRuleRow.svelte'

// A stop rule's row on a loop's inner edge: what it reads, how it compares, the number it compares
// with, and ✕.

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
})

function render(
  rule: BreakRule,
  {
    compared = 0,
    removed = [],
    typed = [],
  }: {
    compared?: number | null
    removed?: number[]
    typed?: number[]
  } = {},
) {
  target = document.createElement('div')
  document.body.appendChild(target)
  component = mount(StopRuleRow, {
    target,
    props: {
      rule,
      blocks: [
        'nextPaid',
      ],
      variables: [
        'savings.balance',
      ],
      label: 'savings stop rule 1',
      compared,
      oncompare: (value: number) => typed.push(value),
      onremove: () => removed.push(1),
    },
  })
  flushSync()
  return target
}

function rule(id: string, comparedTo = 'limit'): BreakRule {
  const made = $state<BreakRule>({
    condition: 'AtLeast',
    inputId: id,
    comparedTo,
  })
  return made
}

const numberField = (row: HTMLElement) =>
  row.querySelector('input[aria-label="savings stop rule 1: compared with"]') as HTMLInputElement

describe('stop rule row', () => {
  it("given a rule on a block, compared with a constant, when shown, then it shows the pipe, the comparison and the constant's number", () => {
    const row = render(rule('nextPaid'))

    expect(row.querySelector('.pipe')?.textContent).toBe('← nextPaid')
    expect(
      [
        ...row.querySelectorAll('.ui-select__value'),
      ].map((value) => value.textContent?.trim()),
    ).toEqual([
      '≥',
    ])
    expect(numberField(row).value).toBe('0')
  })

  it("given a rule compared with a block, when shown, then the number field is empty and shows that block's name", () => {
    const row = render(rule('nextPaid', 'nextMonth'), {
      compared: null,
    })

    expect(numberField(row).value).toBe('')
    expect(numberField(row).placeholder).toBe('nextMonth')
  })

  it("given a rule on the loop's variable, when shown, then it picks the variable from a dropdown", () => {
    const row = render(rule('savings.balance'))

    expect(row.querySelector('.pipe')).toBeNull()
    expect(row.querySelector('.ui-select.source .ui-select__value')?.textContent?.trim()).toBe(
      'balance',
    )
  })

  it('given a rule, when a number is typed, then it is handed back for the rule to compare with', () => {
    const typed: number[] = []
    const input = numberField(
      render(rule('nextPaid'), {
        typed,
      }),
    )

    input.value = '12.5'
    input.dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    )

    expect(typed).toEqual([
      12.5,
    ])
  })

  it('given a rule, when its ✕ is pressed, then it is removed', () => {
    const removed: number[] = []
    const row = render(rule('nextPaid'), {
      removed,
    })

    ;(
      row.querySelector('button[aria-label="Remove savings stop rule 1"]') as HTMLButtonElement
    ).click()

    expect(removed).toEqual([
      1,
    ])
  })
})
