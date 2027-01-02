import { describe, expect, it } from 'vitest'
import { holdsCode, wasmCodeOf } from '$lib/lambda/blockWasmCode'
import { codeStatusOf } from '$lib/lambda/codeStatusOf'
import { DEFAULT_LAMBDA_BUILD } from '$lib/lambda/defaultLambdaBuild'
import defaultLambdaSource from '../../../lambda/assemblyscript/lambda.ts?raw'
import { lambda } from './__fixtures__/savingsDefinition'
import { algorithmNameProblem } from './algorithmNameProblem'
import { blockNameProblem } from './blockNameProblem'
import { definitionUrlOf } from './definitionUrlOf'
import { newBlock } from './newBlock'
import { problemPlaces } from './problemPlaces'

// The editor's small decisions: new blocks and names, URLs to load from, placing problems.

describe('new blocks', () => {
  it('given a threshold, when created, then it has three unconnected inputs at the given place', () => {
    const block = newBlock('Threshold', 'gate', 40, 300)

    expect(block.input).toHaveLength(3)
    expect(block.input.every((input) => input === '')).toBe(true)
    expect([
      block.uiPosX,
      block.uiPosY,
    ]).toEqual([
      40,
      300,
    ])
  })

  it('given a table, when created, then its output axis reads nothing', () => {
    const block = newBlock('Axes', 'curve', 0, 0)

    expect(
      block.type.kind === 'Axes' && block.type.axes.find((axis) => axis.nameId === 'y')?.inputId,
    ).toBeNull()
  })

  it.each([
    'HostDynamicBlock',
    'WasmDynamicBlock',
  ] as const)('given a %s, when created, then its code is the default, already built', async (kind) => {
    const block = newBlock(kind, 'interest', 0, 0)
    if (!holdsCode(block.type)) throw new Error('no code')
    const code = wasmCodeOf(block.type)

    expect(code).toEqual({
      source: defaultLambdaSource,
      sourceSha256: DEFAULT_LAMBDA_BUILD.sourceSha256,
      wasm: DEFAULT_LAMBDA_BUILD.wasm,
    })
    expect(await codeStatusOf(code)).toBe('built')
  })

  it('given a name in use, reserved or malformed, when checked, then it is refused; otherwise it passes', () => {
    const nodes = [
      lambda('interest', []),
    ]

    expect(blockNameProblem('interest', nodes)).not.toBe('')
    expect(blockNameProblem('winner', nodes)).not.toBe('')
    expect(blockNameProblem('2fast', nodes)).not.toBe('')
    expect(blockNameProblem('surcharge', nodes)).toBe('')
  })
})

describe('new algorithms', () => {
  it("given a name by the library's rule, when checked, then there is no problem", () => {
    expect(algorithmNameProblem('doubling.2_test')).toBe('')
  })

  it('given a name against the rule, when checked, then it says why', () => {
    expect(algorithmNameProblem('-doubling')).toMatch(/^A name is letters/)
    expect(algorithmNameProblem('')).toMatch(/^A name is letters/)
    expect(algorithmNameProblem('a'.repeat(65))).toMatch(/^A name is letters/)
  })
})

describe('URLs to load from', () => {
  const page = 'https://editor.test/app/'

  it('given an https URL with spaces around it, when read, then it is that URL', () => {
    const read = definitionUrlOf('  https://api.test/schema.json ', page)

    expect(read.ok && read.url.href).toBe('https://api.test/schema.json')
  })

  it("given a path, when read, then it is on the page's own server", () => {
    const read = definitionUrlOf('schemas/doubling.json', page)

    expect(read.ok && read.url.href).toBe('https://editor.test/app/schemas/doubling.json')
  })

  it('given nothing, or a scheme other than http and https, when read, then it is refused', () => {
    for (const text of [
      '',
      '   ',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'data:application/json,{}',
    ])
      expect(definitionUrlOf(text, page).ok).toBe(false)
  })
})

describe('problem places', () => {
  it('given a problem naming a block inside a loop, when placed, then it carries the loop path and the block', () => {
    expect(
      problemPlaces([
        'savings › interest: "savings.tax" has no source',
      ]),
    ).toEqual([
      {
        path: [
          'savings',
        ],
        block: 'interest',
        message: 'savings › interest: "savings.tax" has no source',
      },
    ])
  })

  it('given a problem about the whole definition, when placed, then it names no block', () => {
    const [place] = problemPlaces([
      'an algorithm name must be 1-64 letters, digits',
    ])

    expect(place.block).toBe('')
    expect(place.path).toEqual([])
  })

  it('given a quoted invalid name before the colon, when placed, then it names no block', () => {
    expect(
      problemPlaces([
        'bad name: "bad name" isn\'t a valid name',
      ])[0].block,
    ).toBe('')
  })
})
