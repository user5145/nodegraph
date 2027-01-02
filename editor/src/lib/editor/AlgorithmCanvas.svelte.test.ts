// @vitest-environment jsdom
import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it } from 'vitest'
import type { AlgorithmBlock, AlgorithmDefinition } from '$lib/editor/algorithmDefinition'
import { constant, lambda, savingsDefinition, threshold } from './__fixtures__/savingsDefinition'
import AlgorithmCanvas from './AlgorithmCanvas.svelte'
import { addBlock } from './addBlock'
import BlockCard from './BlockCard.svelte'
import { PIPE_DROP } from './pipeTarget'
import { problemPlaces } from './problemPlaces'
import { renameBlock } from './renameBlock'
import type { RenameRequest } from './renameRequest'

// Rendering tests for the editor's canvas and cards: rows and their pipes, the settings popup,
// problems, renaming, and nested loops with their inner edge.

let target: HTMLElement | undefined
let component: Record<string, unknown> | undefined
afterEach(async () => {
  if (component) unmount(component)
  target?.remove()
  component = undefined
  target = undefined
  // After a drag, d3-drag swallows clicks until the next task, as the browser's click after a drag
  // would come: the next test's clicks must not be.
  await new Promise((resolve) => setTimeout(resolve, 0))
})

function render(
  Component: typeof AlgorithmCanvas | typeof BlockCard,
  props: Record<string, unknown>,
) {
  target = document.createElement('div')
  document.body.appendChild(target)
  // biome-ignore lint/suspicious/noExplicitAny: each test passes its component's own props.
  component = mount(Component as any, {
    target,
    props,
  })
  flushSync()
  return target
}

/** A lone card on the top level, where 'amount' and 'interest' are blocks and 'high' a host input. */
function cardProps(block: AlgorithmBlock, changes: Record<string, unknown> = {}) {
  return {
    block,
    path: [],
    definition: {
      name: 'test',
      nodes: [
        block,
      ],
    },
    scope: {
      blocks: [
        'amount',
        'interest',
      ],
      constants: [],
      loopValues: [],
      around: [],
      variables: [],
      runInputs: [
        'high',
      ],
    },
    problems: [],
    size: {
      width: 240,
      height: 200,
    },
    zoom: 1,
    selectedLoop: null,
    highlighted: new Set<string>(),
    keptInputs: [],
    pipeHandle: () => () => {},
    nameProblem: () => '',
    ports: {
      named: () => undefined,
      add: () => '',
      remove: () => {},
      set: () => {},
      nameProblem: () => '',
    },
    onrename: () => {},
    ondelete: () => {},
    ...changes,
  }
}

const gate = () =>
  threshold('gate', [
    'amount',
    'high',
    'low',
  ])

describe('block card', () => {
  it('given a threshold, when shown, then a piped input shows its pipe and the others their source', () => {
    const card = render(BlockCard, cardProps(gate()))

    const shown = [
      ...card.querySelectorAll('.row'),
    ].map((row) => row.querySelector('.pipe, .ui-select__value')?.textContent?.trim())
    expect(shown).toEqual([
      '← amount',
      'high',
      'low',
    ])
    expect(card.querySelectorAll('.port.piped')).toHaveLength(1)
  })

  it('given a lambda, when shown, then it has a spare port below its inputs, and a pipe dropped there adds an input', () => {
    const block = $state(
      lambda('inflation', [
        'amount',
      ]),
    )
    const card = render(BlockCard, cardProps(block))
    const rows = card.querySelectorAll('.row')

    expect(rows).toHaveLength(2)
    expect(rows[1].classList.contains('spare')).toBe(true)
    rows[1].dispatchEvent(
      new CustomEvent(PIPE_DROP, {
        detail: 'interest',
      }),
    )
    flushSync()

    expect(block.input).toEqual([
      'amount',
      'interest',
    ])
    expect(card.querySelectorAll('.row')).toHaveLength(3)
  })

  it("given a lambda's piped input, when its ✕ is pressed, then the input is removed", () => {
    const block = lambda('inflation', [
      'amount',
      'interest',
    ])
    const card = render(BlockCard, cardProps(block))

    ;(card.querySelector('.row .ui-btn') as HTMLButtonElement).click()

    expect(block.input).toEqual([
      'interest',
    ])
  })

  it("given an input's dropdown, when opened, then it offers the canvas's values and no way to make a new input there", async () => {
    const card = render(BlockCard, cardProps(gate()))

    ;(card.querySelectorAll('.row')[1].querySelector('.ui-select') as HTMLElement).dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
      }),
    )
    await tick()
    await tick()

    const offered = [
      ...document.querySelectorAll('.ui-select__content [role="option"]'),
    ].map((option) => option.textContent?.replace('✓', '').trim())
    expect(offered).toEqual([
      'not connected',
      'high',
    ])
  })

  it('given a piped input, when its ✕ is pressed, then it is disconnected', () => {
    const block = gate()
    const card = render(BlockCard, cardProps(block))

    ;(card.querySelector('.row .ui-btn') as HTMLButtonElement).click()

    expect(block.input[0]).toBe('')
  })

  it('given a pipe from interest, when dropped on the second input, then that input reads interest', () => {
    const block = gate()
    const card = render(BlockCard, cardProps(block))

    card.querySelectorAll('.row')[1].dispatchEvent(
      new CustomEvent(PIPE_DROP, {
        detail: 'interest',
      }),
    )

    expect(block.input[1]).toBe('interest')
  })

  it('given a problem naming it, when shown, then the card shows the problem as text', () => {
    const card = render(
      BlockCard,
      cardProps(gate(), {
        problems: problemPlaces([
          'gate: a threshold needs <b>3</b> inputs',
        ]),
      }),
    )

    expect(card.querySelector('.problem')?.textContent).toBe(
      'gate: a threshold needs <b>3</b> inputs',
    )
    expect(card.querySelector('.problem b')).toBeNull()
  })

  it('given Settings pressed, when the popup opens, then the settings are under the card, outside it, and the card keeps its size', async () => {
    const card = render(BlockCard, cardProps(gate()))
    const article = card.querySelector('article') as HTMLElement

    ;(card.querySelector('.footer .ui-btn') as HTMLButtonElement).click()
    await tick()
    await tick()

    const popup = document.querySelector('[aria-label="gate settings"]')
    expect(popup?.querySelector('input[aria-label="Threshold value"]')).not.toBeNull()
    expect(article.contains(popup)).toBe(false)
    expect(article.style.width).toBe('240px')
    expect(article.lastElementChild?.previousElementSibling?.classList.contains('footer')).toBe(
      true,
    )
  })

  it('given a lambda, when shown, then its bottom line offers Settings, for its mock code, and Delete', () => {
    const card = render(BlockCard, cardProps(lambda('inflation', [])))

    expect(
      [
        ...card.querySelectorAll('.footer .ui-btn'),
      ].map((button) => button.textContent?.trim()),
    ).toEqual([
      'Settings',
      'Delete',
    ])
  })

  it('given what a block returned in the last run, when shown, then its corner has the last value', () => {
    const card = render(
      BlockCard,
      cardProps(lambda('interest', []), {
        results: new Map([
          [
            'interest',
            [
              {
                kind: 'value',
                value: 1.5,
              },
              {
                kind: 'value',
                value: 2.25,
              },
            ],
          ],
        ]),
      }),
    )

    expect(card.querySelector('.footer .returned')?.textContent?.trim()).toBe('2.25')
    expect(card.querySelector('article')?.classList.contains('failed')).toBe(false)
  })

  it('given a block whose last run failed, when shown, then it is outlined red and its corner says error', () => {
    const card = render(
      BlockCard,
      cardProps(lambda('interest', []), {
        results: new Map([
          [
            'interest',
            [
              {
                kind: 'error',
                reason: 'its lambda failed: no rate',
              },
            ],
          ],
        ]),
      }),
    )

    expect(card.querySelector('article')?.classList.contains('failed')).toBe(true)
    expect(card.querySelector('.footer .returned')?.textContent?.trim()).toBe('error')
  })

  it('given a run from before a change, when shown, then its value and outline are grayed', () => {
    const card = render(
      BlockCard,
      cardProps(lambda('interest', []), {
        results: new Map([
          [
            'interest',
            [
              {
                kind: 'error',
                reason: 'its lambda failed: no rate',
              },
            ],
          ],
        ]),
        resultsStale: true,
      }),
    )

    expect(card.querySelector('article')?.classList.contains('stale')).toBe(true)
    expect(card.querySelector('.returned .value')?.classList.contains('stale')).toBe(true)
  })

  it('given no run yet, when shown, then the corner is empty', () => {
    const card = render(BlockCard, cardProps(lambda('interest', [])))

    expect(card.querySelector('.footer .returned')?.textContent?.trim()).toBe('')
  })

  it('given the canvas drawn at 200%, when the header is dragged 100 screen pixels, then the card moves 50 canvas pixels', () => {
    const block = gate()
    const card = render(
      BlockCard,
      cardProps(block, {
        zoom: 2,
      }),
    )
    const header = card.querySelector('.header') as HTMLElement

    header.dispatchEvent(mouse('mousedown', 10, 10))
    header.dispatchEvent(mouse('mousemove', 110, 110))
    header.dispatchEvent(mouse('mouseup', 110, 110))

    expect([
      block.uiPosX,
      block.uiPosY,
    ]).toEqual([
      50,
      50,
    ])
  })
})

describe('resizing a card', () => {
  it('given its corner, when dragged, then the card is given the size it was dragged to', () => {
    const block = gate()
    const card = render(BlockCard, cardProps(block))
    const corner = card.querySelector('.resize') as HTMLElement

    corner.dispatchEvent(mouse('mousedown', 100, 100))
    corner.dispatchEvent(mouse('mousemove', 160, 140))
    corner.dispatchEvent(mouse('mouseup', 160, 140))

    expect([
      block.minWidth,
      block.minHeight,
    ]).toEqual([
      300,
      240,
    ])
  })

  it('given the canvas drawn at 50%, when the corner is dragged 50 screen pixels, then the card grows by 100', () => {
    const block = gate()
    const card = render(
      BlockCard,
      cardProps(block, {
        zoom: 0.5,
      }),
    )
    const corner = card.querySelector('.resize') as HTMLElement

    corner.dispatchEvent(mouse('mousedown', 100, 100))
    corner.dispatchEvent(mouse('mousemove', 150, 100))
    corner.dispatchEvent(mouse('mouseup', 150, 100))

    expect(block.minWidth).toBe(340)
  })
})

describe('renaming a card', () => {
  /** Clicks the name the way a mouse does: press, release without moving, and the click that follows. */
  async function clickName(card: HTMLElement) {
    const name = card.querySelector('button.name') as HTMLElement
    name.dispatchEvent(mouse('mousedown', 10, 10))
    name.dispatchEvent(mouse('mouseup', 11, 10))
    name.click()
    await tick()
    return card.querySelector('.name.editing') as HTMLElement
  }

  function type(editor: HTMLElement, text: string) {
    editor.textContent = text
    editor.dispatchEvent(
      new Event('input', {
        bubbles: true,
      }),
    )
    flushSync()
  }

  function press(editor: HTMLElement, key: string) {
    editor.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
      }),
    )
  }

  it('given a click on the name, when a new name is typed and Enter pressed, then it is renamed and focus is back on the name', async () => {
    const renames: string[][] = []
    const card = render(
      BlockCard,
      cardProps(gate(), {
        onrename: (request: RenameRequest) =>
          renames.push([
            ...request.path,
            request.from,
            request.to,
          ]),
      }),
    )

    const editor = await clickName(card)
    expect(document.activeElement).toBe(editor)
    expect(window.getSelection()?.toString()).toBe('gate')
    type(editor, ' fence ')
    press(editor, 'Enter')
    await tick()
    await tick()

    expect(renames).toEqual([
      [
        'gate',
        'fence',
      ],
    ])
    expect(card.querySelector('.name.editing')).toBeNull()
    expect(document.activeElement).toBe(card.querySelector('button.name'))
  })

  it('given the name being edited, when typed into, then the text typed so far is not selected again', async () => {
    const card = render(BlockCard, cardProps(gate()))

    const editor = await clickName(card)
    type(editor, 'f')
    window.getSelection()?.collapse(editor, 1)
    type(editor, 'fe')
    await tick()

    expect(window.getSelection()?.toString()).toBe('')
    expect(card.querySelector('.name.editing')).toBe(editor)
  })

  it('given the name being edited, when Escape is pressed, then nothing is renamed', async () => {
    const renames: string[] = []
    const card = render(
      BlockCard,
      cardProps(gate(), {
        onrename: (request: RenameRequest) => renames.push(request.to),
      }),
    )

    const editor = await clickName(card)
    type(editor, 'fence')
    press(editor, 'Escape')
    await tick()

    expect(renames).toEqual([])
    expect(card.querySelector('button.name')?.textContent).toBe('gate')
  })

  it('given a name that is taken, when Enter is pressed, then the editor stays open and says why', async () => {
    const renames: string[] = []
    const card = render(
      BlockCard,
      cardProps(gate(), {
        nameProblem: (name: string) =>
          name === 'amount' ? 'A block here is already named amount.' : '',
        onrename: (request: RenameRequest) => renames.push(request.to),
      }),
    )

    const editor = await clickName(card)
    type(editor, 'amount')
    press(editor, 'Enter')
    await tick()

    expect(renames).toEqual([])
    expect(card.querySelector('.name.editing')).toBe(editor)
    expect(editor.getAttribute('aria-invalid')).toBe('true')
    expect(card.querySelector('[role="alert"]')?.textContent).toBe(
      'A block here is already named amount.',
    )
  })

  it('given a press on the name, when the pointer is dragged, then the card moves and no editor opens', async () => {
    const block = gate()
    const card = render(BlockCard, cardProps(block))
    const name = card.querySelector('button.name') as HTMLElement

    name.dispatchEvent(mouse('mousedown', 10, 10))
    name.dispatchEvent(mouse('mousemove', 50, 30))
    name.dispatchEvent(mouse('mouseup', 50, 30))
    // The browser follows a press and release on the same element with a click.
    name.click()
    await tick()

    expect([
      block.uiPosX,
      block.uiPosY,
    ]).toEqual([
      40,
      20,
    ])
    expect(card.querySelector('.name.editing')).toBeNull()
  })
})

describe('canvas', () => {
  it('given a loop, when shown, then its inner blocks render inside its card with a pipe per read between them', () => {
    const definition = savingsDefinition()

    const canvas = render(AlgorithmCanvas, {
      nodes: definition.nodes,
      path: [],
      definition,
      problems: [],
      zoom: 1,
      selectedLoop: null,
      highlighted: new Set<string>(),
      keptInputs: [],
      onrename: () => {},
    })

    const loop = canvas.querySelector('article[aria-label="Repeat loop savings"]')
    expect(loop?.querySelectorAll('article')).toHaveLength(6)
    // Six between the blocks inside, and two to the inner edge: the stop rule and the output.
    expect(loop?.querySelectorAll('svg.wires path')).toHaveLength(8)
  })

  it('given a search whose range reads constants, when shown, then its summary shows their values and its rows hold them', () => {
    const definition: AlgorithmDefinition = {
      name: 'test',
      nodes: [],
    }
    addBlock(definition, [], 'SearchLoop', [])

    const canvas = render(AlgorithmCanvas, {
      nodes: definition.nodes,
      path: [],
      definition,
      problems: [],
      zoom: 1,
      selectedLoop: null,
      highlighted: new Set<string>(),
      keptInputs: [],
      onrename: () => {},
    })

    const loop = canvas.querySelector('article[aria-label="Search loop search1"]') as HTMLElement
    expect(loop.querySelector('.header')?.textContent).toContain('1…10 every 1 · highest ? wins')
    expect(
      [
        ...loop.querySelectorAll(':scope > .loop-body > .loop-inputs .ui-btn.constant'),
      ].map((chip) => chip.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual([
      'search1From = 1',
      'search1To = 10',
      'search1Every = 1',
    ])
  })

  it('given a repeat loop, when shown, then its card lists its variables with the numbers they start from, and the rules and outputs are on its inner edge', () => {
    const definition = savingsDefinition()

    const canvas = render(AlgorithmCanvas, {
      nodes: definition.nodes,
      path: [],
      definition,
      problems: [],
      zoom: 1,
      selectedLoop: null,
      highlighted: new Set<string>(),
      keptInputs: [],
      onrename: () => {},
    })

    const loop = canvas.querySelector('article[aria-label="Repeat loop savings"]') as HTMLElement
    const column = loop.querySelector(':scope > .loop-body > .loop-inputs') as HTMLElement
    expect(loop.querySelector('.header')?.textContent).toContain('2 variables · 1 stop rule')
    expect(
      [
        ...column.querySelectorAll('.row'),
      ].map((row) => row.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual([
      'Variables, at the first run',
      'balance ✕',
      'month ✕',
      'Add a variable',
    ])
    expect(
      [
        ...column.querySelectorAll<HTMLInputElement>('input'),
      ].map((input) => input.value),
    ).toEqual([
      '0',
      '1',
    ])
  })

  it('given a repeat loop, when a variable is added, a start changed and a variable removed, then the loop carries them so', () => {
    const definition = $state(savingsDefinition())
    const savings = definition.nodes[0]
    if (savings.type.kind !== 'RepeatLoop') throw new Error('the fixture starts with a repeat loop')
    const canvas = render(AlgorithmCanvas, {
      nodes: definition.nodes,
      path: [],
      definition,
      problems: [],
      zoom: 1,
      selectedLoop: null,
      highlighted: new Set<string>(),
      keptInputs: [],
      onrename: () => {},
    })
    const buttonNamed = (label: string) =>
      [
        ...canvas.querySelectorAll('button'),
      ].find(
        (button) =>
          button.textContent?.trim() === label || button.getAttribute('aria-label') === label,
      ) as HTMLButtonElement

    buttonNamed('Add a variable').click()
    flushSync()
    const start = canvas.querySelector(
      'input[aria-label="savings balance: at the first run"]',
    ) as HTMLInputElement
    start.value = '250'
    start.dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    )
    buttonNamed('Remove variable month of savings').click()
    flushSync()

    expect(savings.type.variables).toEqual({
      balance: {
        kind: 'NumberValue',
        value: 250,
      },
      variable: {
        kind: 'NumberValue',
        value: 0,
      },
    })
  })

  it('given a variable change, when shown, then it has the input it passes on, a row per variable it sets and a row to set another', () => {
    const definition = savingsDefinition()

    const canvas = render(AlgorithmCanvas, {
      nodes: definition.nodes,
      path: [],
      definition,
      problems: [],
      zoom: 1,
      selectedLoop: null,
      highlighted: new Set<string>(),
      keptInputs: [],
      onrename: () => {},
    })

    const carry = canvas.querySelector(
      'article[aria-label="Change variables carry"]',
    ) as HTMLElement
    expect(carry.querySelector('.header')?.textContent).toContain('sets 2 variables')
    expect(
      [
        ...carry.querySelectorAll('.row .label'),
      ].map((label) => label.textContent),
    ).toEqual([
      'passes on',
      'savings.balance',
      'savings.month',
      'set',
    ])
    expect(
      [
        ...carry.querySelectorAll('.row .pipe'),
      ].map((pipe) => pipe.textContent),
    ).toEqual([
      '← nextBalance',
      '← nextBalance',
      '← nextMonth',
    ])
  })

  it('given an input picked in the inputs list, when shown, then the blocks that read it are outlined', () => {
    const definition = savingsDefinition()

    const canvas = render(AlgorithmCanvas, {
      nodes: definition.nodes,
      path: [],
      definition,
      problems: [],
      zoom: 1,
      selectedLoop: null,
      highlighted: new Set([
        'savings/interest',
      ]),
      keptInputs: [],
      onrename: () => {},
    })

    expect(
      [
        ...canvas.querySelectorAll('article.reading'),
      ].map((card) => card.getAttribute('aria-label')),
    ).toEqual([
      'Lambda interest',
    ])
  })

  it('given a loop picked to take new blocks, when shown, then only that loop is outlined and marked current', () => {
    const definition = savingsDefinition()

    const canvas = render(AlgorithmCanvas, {
      nodes: definition.nodes,
      path: [],
      definition,
      problems: [],
      zoom: 1,
      selectedLoop: 'savings',
      highlighted: new Set<string>(),
      keptInputs: [],
      onrename: () => {},
    })

    const loop = canvas.querySelector('article[aria-label="Repeat loop savings"]')
    expect(loop?.classList.contains('selected')).toBe(true)
    expect(loop?.getAttribute('aria-current')).toBe('true')
    expect(loop?.getAttribute('data-loop-key')).toBe('savings')
    expect(canvas.querySelectorAll('article.selected')).toHaveLength(1)
  })

  it('given a loop, when shown, then its output has a dot and its inner edge has a port per stop rule and output, the rule holding its number', () => {
    const definition = savingsDefinition()

    const canvas = render(AlgorithmCanvas, {
      nodes: definition.nodes,
      path: [],
      definition,
      problems: [],
      zoom: 1,
      selectedLoop: null,
      highlighted: new Set<string>(),
      keptInputs: [],
      onrename: () => {},
    })

    const loop = canvas.querySelector('article[aria-label="Repeat loop savings"]')
    const output = loop?.querySelector(':scope > .loop-body > .loop-outputs > .row.output')
    expect(output?.textContent?.trim()).toBe('nextBalance')
    expect(output?.querySelector('.outdot')).not.toBeNull()
    expect(
      [
        ...(loop?.querySelectorAll('.edge-row') ?? []),
      ].map((row) => row.textContent?.replace(/\s+/g, ' ').trim()),
    ).toEqual([
      '← carry ≥ ▾ ✕',
      'drop a block, or pick a variable below:',
      'variable ▾',
      'nextBalance ← carry ✕',
      'drop a block to add an output',
    ])
    expect(
      (
        loop?.querySelector(
          'input[aria-label="savings stop rule 1: compared with"]',
        ) as HTMLInputElement
      ).value,
    ).toBe('10000')
  })
  it('given an inner block renamed from its card, when the rename is applied, then its card and pipes follow', async () => {
    const definition = $state(savingsDefinition())
    const canvas = render(AlgorithmCanvas, {
      nodes: definition.nodes,
      path: [],
      definition,
      problems: [],
      zoom: 1,
      selectedLoop: null,
      highlighted: new Set<string>(),
      keptInputs: [],
      onrename: (request: RenameRequest) =>
        renameBlock(definition.nodes, request.path, request.from, request.to),
    })
    const card = canvas.querySelector('article[aria-label="Change variables carry"]') as HTMLElement
    const name = card.querySelector('button.name') as HTMLButtonElement

    name.click()
    await tick()
    const editor = card.querySelector('.name.editing') as HTMLElement
    editor.textContent = 'commit'
    editor.dispatchEvent(
      new Event('input', {
        bubbles: true,
      }),
    )
    editor.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      }),
    )
    flushSync()

    expect(canvas.querySelector('article[aria-label="Change variables commit"]')).toBe(card)
    expect(
      [
        ...canvas.querySelectorAll('.edge-row .pipe'),
      ].map((pipe) => pipe.textContent),
    ).toEqual([
      '← commit',
      '← commit',
    ])
    // The output keeps its name, so the block outside still reads savings.nextBalance.
    expect(canvas.querySelector('article[aria-label="Lambda report"] .pipe')?.textContent).toBe(
      '← savings.nextBalance',
    )
  })
})

/** A mouse event as the browser sends it: d3-drag listens to mouse events, on the window once pressed. */
function mouse(type: string, clientX: number, clientY: number): MouseEvent {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    clientX,
    clientY,
  })
  // jsdom here refuses its window as the constructor's view; d3 reads it only to listen on it.
  Object.defineProperty(event, 'view', {
    value: document.defaultView,
  })
  return event
}

describe('constants in rows', () => {
  function renderTop(definition: AlgorithmDefinition) {
    return render(AlgorithmCanvas, {
      nodes: definition.nodes,
      path: [],
      definition,
      problems: [],
      zoom: 1,
      selectedLoop: null,
      highlighted: new Set<string>(),
      keptInputs: [],
      onrename: () => {},
    })
  }

  // bits-ui puts a popup in place a tick or two after it opens or closes.
  async function settle() {
    flushSync()
    await tick()
    await tick()
  }

  function chipText(canvas: HTMLElement): string {
    return canvas.querySelector('.ui-btn.constant')?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  }

  it("given a lambda's spare row, when its # is pressed, then a constant goes there, shows in the row with its name ready to type over, and never as a card", async () => {
    const definition = $state({
      name: 'test',
      nodes: [
        lambda('amount', []),
      ],
    })
    const canvas = renderTop(definition)

    ;(canvas.querySelector('[aria-label="amount: in 1: add a constant"]') as HTMLElement).click()
    await settle()

    expect(definition.nodes.map((node) => node.type.kind)).toEqual([
      'HostDynamicBlock',
      'Constant',
    ])
    expect(definition.nodes[0].input).toEqual([
      'constant1',
    ])
    expect(canvas.querySelectorAll('article')).toHaveLength(1)
    expect(chipText(canvas)).toBe('constant1 = 0')
    expect(document.activeElement).toBe(
      document.querySelector('[aria-label="Constant constant1"] input'),
    )
  })

  it('given a row holding a constant, when a value is committed in its popup, then the constant holds it', async () => {
    const definition = $state({
      name: 'test',
      nodes: [
        lambda('amount', [
          'step',
        ]),
        constant('step', 5, 'mo'),
      ],
    })
    const canvas = renderTop(definition)
    ;(canvas.querySelector('.ui-btn.constant') as HTMLElement).click()
    await settle()

    const value = document.querySelector('[aria-label="step value"]') as HTMLInputElement
    value.value = '7'
    value.dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    )
    flushSync()

    expect(definition.nodes[1].type).toEqual({
      kind: 'Constant',
      value: 7,
      unitLabel: 'mo',
    })
    expect(chipText(canvas)).toBe('step = 7 mo')
  })

  it("given a threshold's row holding a constant, when Remove is pressed in its popup, then the row reads nothing and the constant is gone", async () => {
    const definition = $state({
      name: 'test',
      nodes: [
        threshold('gate', [
          'step',
          'amount',
          'amount',
        ]),
        lambda('amount', []),
        constant('step', 5),
      ],
    })
    const canvas = renderTop(definition)
    ;(canvas.querySelector('.ui-btn.constant') as HTMLElement).click()
    await settle()

    ;(document.querySelector('[aria-label="Remove constant step"]') as HTMLElement).click()
    await settle()

    expect(definition.nodes.map((node) => node.name)).toEqual([
      'gate',
      'amount',
    ])
    expect(definition.nodes[0].input[0]).toEqual('')
  })

  it('given a row holding a constant, when its block is deleted, then the constant goes too', () => {
    const definition = $state({
      name: 'test',
      nodes: [
        lambda('amount', [
          'step',
        ]),
        constant('step', 5),
      ],
    })
    const canvas = renderTop(definition)

    const card = canvas.querySelector('article[aria-label="Lambda amount"]') as HTMLElement
    ;[
      ...card.querySelectorAll('button'),
    ]
      .find((button) => button.textContent?.trim() === 'Delete')
      ?.click()
    flushSync()

    expect(definition.nodes).toEqual([])
  })
})

describe("a loop's variables on its card and outputs on its inner edge", () => {
  it("given the loop's variable, when its name on the card is clicked and a new one committed, then the page renames it", async () => {
    const definition = $state(savingsDefinition())
    const requests: RenameRequest[] = []
    const canvas = render(AlgorithmCanvas, {
      nodes: definition.nodes,
      path: [],
      definition,
      problems: [],
      zoom: 1,
      selectedLoop: null,
      highlighted: new Set<string>(),
      keptInputs: [],
      onrename: (request: RenameRequest) => requests.push(request),
    })

    ;(
      canvas.querySelector('[aria-label="savings variable balance: rename"]') as HTMLElement
    ).click()
    flushSync()
    await tick()
    await tick()
    const name = document.querySelector(
      '[aria-label="Variable balance of savings"] input',
    ) as HTMLInputElement
    name.value = 'owed'
    name.dispatchEvent(
      new Event('input', {
        bubbles: true,
      }),
    )
    name.dispatchEvent(
      new Event('change', {
        bubbles: true,
      }),
    )
    flushSync()

    expect(requests).toEqual([
      {
        what: 'variable',
        path: [],
        loop: 'savings',
        from: 'balance',
        to: 'owed',
      },
    ])
    expect(canvas.querySelector('[aria-label="savings output nextBalance: rename"]')).not.toBeNull()
  })
})
