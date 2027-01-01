# nodegraph
Rust dataflow library compiled to WebAssembly (Wasm), with JVM bindings and a visual node editor: build calculations as a node graph of blocks (sum, multiply, divide, threshold, lookup tables, repeat and search loops), stored as JSON, run in-process. Low-code visual programming and Blueprint-style visual scripting for web, desktop and server apps.

## Examples

Every example runs the same two blocks:

- `sum`, a Sum block that adds the run variables `a` and `b`;
- `double`, a host block: its value comes from a lambda the caller passes under the same name, here one that doubles `sum`.

With `a = 2` and `b = 3`, `double` comes out as 10.

### The definition as JSON

What the editor exports for these two blocks, saved as `definition.json`:

```json
{
  "nodes": [
    {
      "name": "sum",
      "type": { "kind": "Sum", "unitLabel": "" },
      "input": ["a", "b"],
      "uiPosX": 0,
      "uiPosY": 0,
      "minWidth": 0,
      "minHeight": 0
    },
    {
      "name": "double",
      "type": { "kind": "HostDynamicBlock", "expectedInputs": [], "mockWasm": "AGFzbQEAAAABBgFgAXwBfAMCAQAHDQEJY2FsY3VsYXRlAAAKEAEOACAARAAAAAAAAABAogs=" },
      "input": ["sum"],
      "uiPosX": 0,
      "uiPosY": 0,
      "minWidth": 0,
      "minHeight": 0
    }
  ]
}
```

`mockWasm` is the compiled Wasm, in base64, of a mock that doubles its input: it runs in place of the lambda while validating, or when the host is mocked. A run with a lambda uses the lambda.

The facade reads this JSON itself: `validate_json` and `run_json` in Rust, `validateJson` and `runJson` in TypeScript. JSON that doesn't read as a definition is an error that names what's wrong.

### Rust

```toml
[dependencies]
nodegraph = { path = "path/to/nodegraph/lib" }
```

#### From the editor's JSON

```rust
use std::collections::HashMap;
use std::error::Error;
use std::rc::Rc;

use nodegraph::{
    AlgorithmFacade, AlgorithmFacadeImpl, AlgorithmParamsDto, HashStrategy, HostDynamicInput, InputId, InputValueDto,
    JsonDto, RunOutcome,
};

fn main() -> Result<(), Box<dyn Error>> {
    let facade = AlgorithmFacadeImpl::new(100); // loops may run at most 100 times

    // The definition the editor exported.
    let algorithm = JsonDto::new(std::fs::read_to_string("definition.json")?);
    println!("{:?}", facade.validate_json(algorithm.clone())?); // OK

    // The lambda of the host block `double`: it gets the block's inputs and the variables, by name.
    let double: HostDynamicInput = Rc::new(|inputs| match inputs.get(&InputId::new("sum")) {
        Some(InputValueDto::NumberValue(sum)) => Ok(InputValueDto::NumberValue(sum * 2.0)),
        None => Err("no sum".to_string()),
    });

    let params = AlgorithmParamsDto {
        variables: HashMap::from([
            (InputId::new("a"), InputValueDto::NumberValue(2.0)),
            (InputId::new("b"), InputValueDto::NumberValue(3.0)),
        ]),
        host_dynamic_inputs: HashMap::from([(InputId::new("double"), double)]),
        wasm_hashes: HashMap::new(),
        hash_strategy: HashStrategy::Off, // Crash checks each Wasm against its SHA-256 in wasm_hashes
    };

    let outcome = facade.run_json(algorithm, &params, false)?;

    if let RunOutcome::Completed { values, .. } = outcome {
        println!("{:?}", values[&InputId::new("double")]); // NumberValue(10.0)
    }
    Ok(())
}
```

#### Built in code

```rust
use std::collections::HashMap;
use std::rc::Rc;

use nodegraph::{
    AlgorithmDto, AlgorithmFacade, AlgorithmFacadeImpl, AlgorithmNodeDto, AlgorithmParamsDto, HashStrategy,
    HostDynamicInput, InputId, InputValueDto, NodeKindDto, RunOutcome,
};

/// Stands in for the lambda where the host can't run it, e.g. while validating: doubles its input.
const MOCK_WASM: &str = r#"(module (func (export "calculate") (param f64) (result f64) local.get 0 f64.const 2 f64.mul))"#;

fn main() {
    // `sum` adds the run variables `a` and `b`.
    let sum = AlgorithmNodeDto {
        name: InputId::new("sum"),
        kind: NodeKindDto::Sum { unit_label: String::new() },
        input: vec![InputId::new("a"), InputId::new("b")],
        ui_pos_x: 0.0,
        ui_pos_y: 0.0,
        min_width: 0.0,
        min_height: 0.0,
    };

    // `double` is a host block: the host's lambda of the same name works out its value.
    let double = AlgorithmNodeDto {
        name: InputId::new("double"),
        kind: NodeKindDto::HostDynamicBlock {
            expected_inputs: Vec::new(),
            mock_wasm: MOCK_WASM.as_bytes().to_vec(),
        },
        input: vec![InputId::new("sum")],
        ui_pos_x: 0.0,
        ui_pos_y: 0.0,
        min_width: 0.0,
        min_height: 0.0,
    };

    // The lambda gets the block's inputs and the variables, by name.
    let double_lambda: HostDynamicInput = Rc::new(|inputs| match inputs.get(&InputId::new("sum")) {
        Some(InputValueDto::NumberValue(sum)) => Ok(InputValueDto::NumberValue(sum * 2.0)),
        None => Err("no sum".to_string()),
    });

    let params = AlgorithmParamsDto {
        variables: HashMap::from([
            (InputId::new("a"), InputValueDto::NumberValue(2.0)),
            (InputId::new("b"), InputValueDto::NumberValue(3.0)),
        ]),
        host_dynamic_inputs: HashMap::from([(InputId::new("double"), double_lambda)]),
        wasm_hashes: HashMap::new(),
        hash_strategy: HashStrategy::Off, // Crash checks each Wasm against its SHA-256 in wasm_hashes
    };

    let facade = AlgorithmFacadeImpl::new(100); // loops may run at most 100 times
    let outcome = facade.run(AlgorithmDto { nodes: vec![sum, double] }, &params, false);

    if let RunOutcome::Completed { values, .. } = outcome {
        println!("{:?}", values[&InputId::new("double")]); // NumberValue(10.0)
    }
}
```

### TypeScript

Build the package once; it needs Rust's `wasm32-unknown-unknown` target and pnpm:

```sh
rustup target add wasm32-unknown-unknown
cd bindings/js
pnpm install
pnpm build
```

Then depend on it (`"nodegraph": "link:path/to/nodegraph/bindings/js"`) and use it, here in a Vite app.

#### From the editor's JSON

```ts
import definitionJson from './definition.json?raw'
import wasmUrl from 'nodegraph/nodegraph_js.wasm?url'
import { AlgorithmFacade, HashStrategy, type HostLambda, InputValueDto, RunOutcome_Tags, uniffiInitAsync } from 'nodegraph'

// Open the Wasm module once, before the first call.
await uniffiInitAsync(wasmUrl)

const facade = new AlgorithmFacade(100) // loops may run at most 100 times

// `definitionJson` is the definition the editor exported.
console.log(facade.validateJson(definitionJson).tag) // Ok

// The lambda of the host block `double`: it gets the block's inputs and the variables, by name.
const double: HostLambda = {
  calculate: (inputs) => new InputValueDto.NumberValue((inputs.get('sum')?.inner[0] ?? 0) * 2),
}

const variables = new Map([
  ['a', new InputValueDto.NumberValue(2)],
  ['b', new InputValueDto.NumberValue(3)],
])

const outcome = facade.runJson(definitionJson, variables, new Map([['double', double]]), new Map(), HashStrategy.Off, false)

if (outcome.tag === RunOutcome_Tags.Completed) {
  console.log(outcome.inner.values.get('double')?.inner[0]) // 10
}
```

#### Built in code

```ts
import wasmUrl from 'nodegraph/nodegraph_js.wasm?url'
import {
  AlgorithmFacade,
  HashStrategy,
  type HostLambda,
  InputValueDto,
  NodeKindDto,
  RunOutcome_Tags,
  uniffiInitAsync,
} from 'nodegraph'

// Open the Wasm module once, before the first call.
await uniffiInitAsync(wasmUrl)

// Stands in for the lambda where the host can't run it, e.g. while validating: doubles its input.
const mockWasm = new TextEncoder().encode(
  '(module (func (export "calculate") (param f64) (result f64) local.get 0 f64.const 2 f64.mul))',
).buffer

const algorithm = {
  nodes: [
    // `sum` adds the run variables `a` and `b`.
    {
      name: 'sum',
      kind: new NodeKindDto.Sum({ unitLabel: '' }),
      input: ['a', 'b'],
      uiPosX: 0,
      uiPosY: 0,
      minWidth: 0,
      minHeight: 0,
    },
    // `double` is a host block: the host's lambda of the same name works out its value.
    {
      name: 'double',
      kind: new NodeKindDto.HostDynamicBlock({ expectedInputs: [], mockWasm }),
      input: ['sum'],
      uiPosX: 0,
      uiPosY: 0,
      minWidth: 0,
      minHeight: 0,
    },
  ],
}

// The lambda gets the block's inputs and the variables, by name.
const double: HostLambda = {
  calculate: (inputs) => new InputValueDto.NumberValue((inputs.get('sum')?.inner[0] ?? 0) * 2),
}

const variables = new Map([
  ['a', new InputValueDto.NumberValue(2)],
  ['b', new InputValueDto.NumberValue(3)],
])

const facade = new AlgorithmFacade(100) // loops may run at most 100 times
const outcome = facade.run(algorithm, variables, new Map([['double', double]]), new Map(), HashStrategy.Off, false)

if (outcome.tag === RunOutcome_Tags.Completed) {
  console.log(outcome.inner.values.get('double')?.inner[0]) // 10
}
```
