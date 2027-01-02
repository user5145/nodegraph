// AssemblyScript: what lambda code imports from './nodegraph'. Mirrors the library's lambda WIT
// world (lib/wit/lambda.wit); the glue turns the world's values into these.

/** A block's name, or `<loop>.<name>` for a loop's value. */
export type InputId = string

/** Which kind of value an InputValue holds: numbers only for now. */
export enum InputValueKind {
  NumberValue = 0,
}

/** A value passed between blocks. */
export class InputValue {
  constructor(
    readonly kind: InputValueKind,
    private readonly numberValue: f64,
  ) {}

  static number(value: f64): InputValue {
    return new InputValue(InputValueKind.NumberValue, value)
  }

  asNumber(): f64 {
    return this.numberValue
  }
}

/** What a lambda returns: its value, or why it couldn't work one out. */
export class Result {
  constructor(
    readonly value: InputValue | null,
    readonly error: string | null,
  ) {}

  static ok(value: InputValue): Result {
    return new Result(value, null)
  }

  static error(reason: string): Result {
    return new Result(null, reason)
  }
}
