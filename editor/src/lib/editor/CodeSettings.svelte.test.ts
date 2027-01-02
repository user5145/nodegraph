// @vitest-environment jsdom
import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FakeCompileWorker } from '$lib/lambda/__fixtures__/FakeCompileWorker'
import { holdsCode, storeWasmCode, wasmCodeOf } from '$lib/lambda/blockWasmCode'
import { DEFAULT_LAMBDA_BUILD } from '$lib/lambda/defaultLambdaBuild'
import { sha256Hex } from '$lib/lambda/sha256Hex'
import defaultLambda from '../../../lambda/assemblyscript/lambda.ts?raw'
import { codeBlock, lambda } from './__fixtures__/savingsDefinition'
import type { AlgorithmBlock } from './algorithmDefinition'
import CodeSettings from './CodeSettings.svelte'

// A block's code in its dialog, a lambda's mock or a code block's own: it opens on the block's code
// and says whether it's built; Save builds it with the real compiler behind compileLambda (only the
// browser's Worker is stood in for) and changes the block only when the build works; Cancel changes
// nothing.

vi.mock('./CodeEditor.svelte', async () => ({
  default: (await import('./__fixtures__/CodeEditorStub.svelte')).default,
}))

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined

beforeEach(() => {
  FakeCompileWorker.started = []
  FakeCompileWorker.compilesOnPost = true
  vi.stubGlobal('Worker', FakeCompileWorker)
  vi.spyOn(console, 'debug').mockImplementation(() => {})
  vi.spyOn(console, 'info').mockImplementation(() => {})
})

afterEach(() => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

/** `block` holding the default code, built. */
const built = (block: AlgorithmBlock, source = defaultLambda): AlgorithmBlock => {
  if (!holdsCode(block.type)) throw new Error('not a block with code')
  storeWasmCode(block.type, {
    source,
    sourceSha256: DEFAULT_LAMBDA_BUILD.sourceSha256,
    wasm: DEFAULT_LAMBDA_BUILD.wasm,
  })
  return block
}

const builtLambda = () => built(lambda('interest', []))

const codeOf = (block: AlgorithmBlock) => {
  if (!holdsCode(block.type)) throw new Error('not a block with code')
  return wasmCodeOf(block.type)
}

/** Renders the settings of `block` and opens them, as pressing Settings does. */
async function open(block: AlgorithmBlock) {
  target = document.createElement('div')
  document.body.appendChild(target)
  component = mount(CodeSettings, {
    target,
    props: {
      block,
    },
  })
  flushSync()
  ;(target.querySelector('.ui-btn') as HTMLElement).click()
  await settled()
}

/** Lets bits-ui place the dialog, hashes finish and a build come back. */
async function settled() {
  for (let i = 0; i < 5; i++) {
    await tick()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

/**
 * Waits for the build Save started: seen starting first, so a status read before the page redraws
 * can't pass for a finished build. Loading the compiler takes a moment the first time.
 */
async function buildDone() {
  flushSync()
  expect(status()).toBe('Building…')
  await vi.waitFor(() => expect(status()).not.toBe('Building…'), {
    timeout: 20_000,
  })
  await settled()
}

const popup = () => document.querySelector('[role="dialog"]') as HTMLElement | null
const code = () => popup()?.querySelector('textarea') as HTMLTextAreaElement
const status = () => popup()?.querySelector('[role="status"]')?.textContent?.trim()
const title = () => popup()?.querySelector('.ui-dialog__title')?.textContent?.trim()
const button = (label: string) =>
  [
    ...(popup()?.querySelectorAll('button') ?? []),
  ].find((found) => found.textContent?.trim() === label) as HTMLButtonElement

function type(text: string) {
  code().value = text
  code().dispatchEvent(
    new Event('input', {
      bubbles: true,
    }),
  )
  flushSync()
}

/** A lambda returning `value`. */
const returning = (value: string) => defaultLambda.replace('InputValue.number(0)', value)

describe('code settings of a lambda', () => {
  it('given a built lambda, when its settings open, then they show its mock code and say it is built', async () => {
    await open(builtLambda())

    expect(title()).toBe('interest: mock code')
    expect(code().value).toBe(defaultLambda)
    expect(status()).toBe('Built from this code.')
  })

  it('given a lambda whose code changed after its build, when opened, then they say the module is out of date', async () => {
    const block = built(lambda('interest', []), returning('InputValue.number(1)'))

    await open(block)

    expect(status()).toBe("The module wasn't built from this code: Save builds it.")
  })

  it('given code that builds, when saved, then the block holds the code, its SHA-256 and its module, and the dialog closes', async () => {
    const block = builtLambda()
    const edited = returning('InputValue.number(42)')
    await open(block)
    type(edited)

    button('Save').click()
    await buildDone()

    const mock = codeOf(block)
    expect(mock.source).toBe(edited)
    expect(mock.sourceSha256).toBe(await sha256Hex(edited))
    expect(mock.wasm).not.toBe(DEFAULT_LAMBDA_BUILD.wasm)
    expect(atob(mock.wasm).startsWith('\0asm')).toBe(true)
    // closed: bits-ui marks it closed, then takes it off the page
    expect(document.querySelector('[role="dialog"][data-state="open"]')).toBeNull()
  })

  it('given code that does not build, when saved, then its problems show with their place and the block keeps its code', async () => {
    const block = builtLambda()
    await open(block)
    type(returning("'not a number'"))

    button('Save').click()
    await buildDone()

    expect(status()).toBe("It didn't build: 1 problem.")
    expect(popup()?.querySelector('.problems')?.textContent).toMatch(/^Line 5, column \d+: /)
    expect(code().dataset.marked).toBe('1')
    expect(codeOf(block).source).toBe(defaultLambda)
  })

  it('given edited code, when cancelled, then the block keeps its code and the next opening starts from it', async () => {
    const block = builtLambda()
    await open(block)
    type(returning('InputValue.number(7)'))

    button('Cancel').click()
    await settled()
    ;(target?.querySelector('.ui-btn') as HTMLElement).click()
    await settled()

    expect(codeOf(block).source).toBe(defaultLambda)
    expect(code().value).toBe(defaultLambda)
  })
})

describe('code settings of a code block', () => {
  it('given a code block without a build, when its settings open, then they show its own code and say it is not built', async () => {
    const block = codeBlock('growth', [])
    if (block.type.kind === 'WasmDynamicBlock') block.type.calculateSource = defaultLambda

    await open(block)

    expect(title()).toBe('growth: code')
    expect(code().value).toBe(defaultLambda)
    expect(status()).toBe('Not built yet: Save builds it.')
  })

  it('given code that builds, when saved, then the code block holds it in its own fields', async () => {
    const block = built(codeBlock('growth', []))
    const edited = returning('InputValue.number(42)')
    await open(block)
    type(edited)

    button('Save').click()
    await buildDone()

    expect(block.type).toMatchObject({
      kind: 'WasmDynamicBlock',
      calculateSource: edited,
      calculateSourceSha256: await sha256Hex(edited),
    })
    expect(
      block.type.kind === 'WasmDynamicBlock' && atob(block.type.calculateWasm).startsWith('\0asm'),
    ).toBe(true)
  })

  it('given code that does not build, when saved, then the code block keeps its code', async () => {
    const block = built(codeBlock('growth', []))
    await open(block)
    type(returning("'not a number'"))

    button('Save').click()
    await buildDone()

    expect(status()).toBe("It didn't build: 1 problem.")
    expect(codeOf(block).source).toBe(defaultLambda)
  })
})
