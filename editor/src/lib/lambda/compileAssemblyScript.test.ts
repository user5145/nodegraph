import { readFileSync } from 'node:fs'
import asc from 'assemblyscript/asc'
import { describe, expect, it } from 'vitest'
import glue from '../../../lambda/assemblyscript/glue.ts?raw'
import defaultLambda from '../../../lambda/assemblyscript/lambda.ts?raw'
import api from '../../../lambda/assemblyscript/nodegraph.ts?raw'
import testSumLambda from '../../../lambda/assemblyscript/testSumLambda.ts?raw'
import { compileAssemblyScript } from './compileAssemblyScript'
import { DEFAULT_LAMBDA_BUILD } from './defaultLambdaBuild'
import type { LambdaBuild } from './lambdaBuild'
import { sha256Hex } from './sha256Hex'

const kit = {
  glue,
  api,
}
const compile = (source: string) => compileAssemblyScript(asc, kit, source)

const wasmOf = (build: LambdaBuild): Uint8Array<ArrayBuffer> => {
  if (build.kind === 'failed') throw new Error(build.problems.map((p) => p.message).join('\n'))
  return build.wasm
}

const problemsOf = (build: LambdaBuild) => (build.kind === 'failed' ? build.problems : [])

/** A lambda whose `calculate` runs `body`. */
const lambdaReturning = (body: string) => `import { InputId, InputValue, Result } from './nodegraph'

export function calculate(inputs: Map<InputId, InputValue>): Result {
  ${body}
}
`

describe('compileAssemblyScript', () => {
  it('given the default lambda, when compiled, then it is the build new lambda blocks start with', async () => {
    // given
    const source = defaultLambda

    // when
    const wasm = wasmOf(await compile(source))

    // then: run `pnpm lambda:build` when the kit changed
    expect(Buffer.from(wasm).toString('base64')).toBe(DEFAULT_LAMBDA_BUILD.wasm)
    expect(await sha256Hex(source)).toBe(DEFAULT_LAMBDA_BUILD.sourceSha256)
  })

  it("given the test sum lambda, when compiled, then it is the library's AssemblyScript fixture", async () => {
    // given
    const fixture = readFileSync(
      new URL('../../../../lib/tests/fixtures/assemblyscript_sum.wasm', import.meta.url),
    )

    // when
    const wasm = wasmOf(await compile(testSumLambda))

    // then: run `pnpm lambda:build` when the kit changed
    expect(Buffer.from(wasm).equals(fixture)).toBe(true)
  })

  it("given the default lambda, when compiled, then it imports nothing and exports the WIT world's functions", async () => {
    // given
    const source = defaultLambda

    // when
    const module = new WebAssembly.Module(wasmOf(await compile(source)))

    // then
    expect(WebAssembly.Module.imports(module)).toEqual([])
    expect(WebAssembly.Module.exports(module).map((entry) => entry.name)).toEqual([
      'cabi_realloc',
      'calculate',
      'cabi_post_calculate',
      'memory',
    ])
  })

  it('given a lambda using Math.random, when compiled, then it fails naming the import it would need', async () => {
    // given: AssemblyScript seeds Math.random from the host
    const source = lambdaReturning('return Result.ok(InputValue.number(Math.random()))')

    // when
    const problems = problemsOf(await compile(source))

    // then
    expect(problems.map((problem) => problem.message)).toEqual([
      expect.stringMatching(/^it needs env\.seed from outside/),
    ])
  })

  it('given a lambda declaring its own import, when compiled, then it fails naming it', async () => {
    // given
    const source = `import { InputId, InputValue, Result } from './nodegraph'

@external('env', 'now')
declare function now(): f64

export function calculate(inputs: Map<InputId, InputValue>): Result {
  return Result.ok(InputValue.number(now()))
}
`

    // when
    const problems = problemsOf(await compile(source))

    // then
    expect(problems.map((problem) => problem.message)).toEqual([
      expect.stringMatching(/^it needs env\.now from outside/),
    ])
  })

  it('given a lambda returning the wrong type, when compiled, then the problem is marked where it is', async () => {
    // given: the return on line 4, from column 3
    const source = lambdaReturning("return 'not a result'")

    // when
    const problems = problemsOf(await compile(source))

    // then
    expect(problems).toHaveLength(1)
    expect(problems[0].message).toContain('is not assignable')
    expect(problems[0].range?.startLine).toBe(4)
    expect(problems[0].range?.endLine).toBe(4)
  })

  it('given code that does not parse, when compiled, then the problem is marked on its line', async () => {
    // given
    const source = lambdaReturning('return Result.ok(InputValue.number(')

    // when
    const problems = problemsOf(await compile(source))

    // then
    expect(problems.length).toBeGreaterThan(0)
    expect(problems[0].range?.startLine).toBeGreaterThanOrEqual(4)
  })

  it('given a calculate with the wrong signature, when compiled, then the problem says what calculate must be', async () => {
    // given
    const source =
      "import { Result } from './nodegraph'\n\nexport function calculate(): f64 {\n  return 0\n}\n"

    // when
    const problems = problemsOf(await compile(source))

    // then
    expect(problems.length).toBeGreaterThan(0)
    expect(problems[0].message).toContain('calculate(inputs: Map<InputId, InputValue>): Result')
    expect(problems[0].range).toBeUndefined()
  })
})
