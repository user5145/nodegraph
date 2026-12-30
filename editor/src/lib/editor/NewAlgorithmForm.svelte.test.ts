// @vitest-environment jsdom
import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import NewAlgorithmForm from './NewAlgorithmForm.svelte'

// Naming a new, empty algorithm: a well-formed name creates it, a malformed one says why, Cancel and Escape leave.

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
})

type Calls = {
  created: string[]
  cancelled: number
}

async function render(calls: Calls) {
  target = document.createElement('div')
  document.body.appendChild(target)
  component = mount(NewAlgorithmForm, {
    target,
    props: {
      oncreate: (name: string) => calls.created.push(name),
      oncancel: () => calls.cancelled++,
    },
  })
  flushSync()
  await tick()
  return target
}

function submit(form: HTMLElement, name: string) {
  const input = form.querySelector('input') as HTMLInputElement
  input.value = name
  input.dispatchEvent(
    new Event('input', {
      bubbles: true,
    }),
  )
  flushSync()
  ;(form.querySelector('form') as HTMLFormElement).requestSubmit()
  flushSync()
}

describe('new algorithm form', () => {
  it('given the form, when it opens, then the name field has focus', async () => {
    const form = await render({
      created: [],
      cancelled: 0,
    })

    expect(document.activeElement).toBe(form.querySelector('input'))
  })

  it('given a well-formed name, when created, then the algorithm is started under it', async () => {
    const calls: Calls = {
      created: [],
      cancelled: 0,
    }
    const form = await render(calls)

    submit(form, ' income-test ')

    expect(calls.created).toEqual([
      'income-test',
    ])
  })

  it('given a malformed name, when created, then nothing starts and the form says why', async () => {
    const calls: Calls = {
      created: [],
      cancelled: 0,
    }
    const form = await render(calls)

    submit(form, '-doubling')

    expect(calls.created).toEqual([])
    expect(form.querySelector('[role="alert"]')?.textContent).toMatch(/^A name is letters/)
    expect(form.querySelector('input')?.getAttribute('aria-invalid')).toBe('true')
  })

  it('given the form, when Cancel is pressed or Escape typed, then it is left', async () => {
    const calls: Calls = {
      created: [],
      cancelled: 0,
    }
    const form = await render(calls)

    ;(
      [
        ...form.querySelectorAll('button'),
      ].find((button) => button.textContent?.trim() === 'Cancel') as HTMLButtonElement
    ).click()
    ;(form.querySelector('input') as HTMLInputElement).dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
      }),
    )

    expect(calls.cancelled).toBe(2)
  })
})
