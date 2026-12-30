// @vitest-environment jsdom
import { flushSync, mount, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import type { BreakRule } from '$lib/editor/algorithmDefinition'
import StopRuleRow from './StopRuleRow.svelte'

// A stop rule's row on a loop's inner edge: what it reads, how it compares, the value, and ✕.

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
})

function render(rule: BreakRule, removed: number[] = []) {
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
      onremove: () => removed.push(1),
    },
  })
  flushSync()
  return target
}

function rule(id: string): BreakRule {
  const made = $state<BreakRule>({
    condition: 'AT_LEAST',
    inputId: {
      id,
    },
    value: 0,
  })
  return made
}

describe('stop rule row', () => {
  it('given a rule on a block, when shown, then it shows the pipe, the comparison and the value', () => {
    const row = render(rule('nextPaid'))

    expect(row.querySelector('.pipe')?.textContent).toBe('← nextPaid')
    expect(
      [
        ...row.querySelectorAll('.ui-select__value'),
      ].map((value) => value.textContent?.trim()),
    ).toEqual([
      '≥',
    ])
    expect(
      (row.querySelector('input[aria-label="savings stop rule 1: value"]') as HTMLInputElement)
        .value,
    ).toBe('0')
  })

  it("given a rule on the loop's variable, when shown, then it picks the variable from a dropdown", () => {
    const row = render(rule('savings.balance'))

    expect(row.querySelector('.pipe')).toBeNull()
    expect(row.querySelector('.ui-select.source .ui-select__value')?.textContent?.trim()).toBe(
      'balance',
    )
  })

  it('given a rule, when its value is changed, then the rule compares with the new value', () => {
    const value = rule('nextPaid')
    const row = render(value)
    const input = row.querySelector(
      'input[aria-label="savings stop rule 1: value"]',
    ) as HTMLInputElement

    input.value = '12.5'
    input.dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    )

    expect(value.value).toBe(12.5)
  })

  it('given a rule, when its ✕ is pressed, then it is removed', () => {
    const removed: number[] = []
    const row = render(rule('nextPaid'), removed)

    ;(
      row.querySelector('button[aria-label="Remove savings stop rule 1"]') as HTMLButtonElement
    ).click()

    expect(removed).toEqual([
      1,
    ])
  })
})
