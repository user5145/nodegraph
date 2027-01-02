import { readFileSync } from 'node:fs'
import { AlgorithmFacade, uniffiInitAsync } from 'nodegraph'
import { beforeAll, describe, expect, it } from 'vitest'
import { codeBlock, lambda } from '$lib/editor/__fixtures__/savingsDefinition'
import { AlgorithmDefinition } from '$lib/editor/algorithmDefinition'
import { sampleDefinition } from '$lib/editor/sampleDefinition'
import { base64Of } from '$lib/lambda/base64Of'
import { DEFAULT_LAMBDA_BUILD } from '$lib/lambda/defaultLambdaBuild'
import { writeJson } from '$lib/writeJson'
import { runDefinition } from './runDefinition'

// Runs through the real library compiled to Wasm, as the run worker does: the sample with its host
// inputs, a lambda's mock, a code block whose Wasm fails.

let facade: AlgorithmFacade

beforeAll(async () => {
  await uniffiInitAsync(
    new Uint8Array(
      readFileSync(
        new URL('../../../node_modules/nodegraph/dist/nodegraph_js.wasm', import.meta.url),
      ),
    ),
  )
  facade = new AlgorithmFacade(1000)
})

const lastValueOf = (
  results: ReadonlyMap<
    string,
    readonly {
      kind: string
      value?: number
    }[]
  >,
  key: string,
) => results.get(key)?.at(-1)?.value

describe('runDefinition', () => {
  it('given the sample and mock values for a and b, when run, then each block has what it worked out', () => {
    const json = writeJson(sampleDefinition(), AlgorithmDefinition)

    const report = runDefinition(facade, json, [
      {
        id: 'a',
        value: 2,
      },
      {
        id: 'b',
        value: 3,
      },
    ])

    expect(report.outcome).toBe('completed')
    expect(lastValueOf(report.results, 'total')).toBe(5)
    expect(lastValueOf(report.results, 'double')).toBe(10)
    expect(lastValueOf(report.results, 'capped')).toBe(10)
  })

  it('given a lambda with its default mock, when run, then the mock stands in for the host and returns 0', () => {
    const block = lambda('interest', [])
    if (block.type.kind === 'HostDynamicBlock') block.type.mockWasm = DEFAULT_LAMBDA_BUILD.wasm
    const json = writeJson(
      {
        name: 'mocked',
        nodes: [
          block,
        ],
      },
      AlgorithmDefinition,
    )

    const report = runDefinition(facade, json, [])

    expect(report.outcome).toBe('completed')
    expect(lastValueOf(report.results, 'interest')).toBe(0)
  })

  it('given a code block whose Wasm fails, when run, then the run stops and the block has the error', () => {
    const failing = readFileSync(
      new URL('../../../../lib/tests/fixtures/fail_with_first_id.wat', import.meta.url),
    )
    const block = codeBlock('growth', [
      'rate',
    ])
    if (block.type.kind === 'WasmDynamicBlock') block.type.calculateWasm = base64Of(failing)
    const json = writeJson(
      {
        name: 'failing',
        nodes: [
          block,
        ],
      },
      AlgorithmDefinition,
    )

    const report = runDefinition(facade, json, [
      {
        id: 'rate',
        value: 1,
      },
    ])

    expect(report.outcome).toBe('stopped')
    expect(report.message).toBe('growth: its lambda failed: rate')
    expect(report.results.get('growth')).toEqual([
      {
        kind: 'error',
        reason: 'its lambda failed: rate',
      },
    ])
  })

  it('given JSON the library cannot read, when run, then the report fails with why', () => {
    const report = runDefinition(facade, 'not a definition', [])

    expect(report.outcome).toBe('failed')
    expect(report.message).toMatch(/^the library couldn't read it: /)
  })
})
