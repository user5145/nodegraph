# nodegraph
Rust dataflow library compiled to WebAssembly (Wasm), with JVM bindings and a visual node editor: build calculations as a node graph of blocks (sum, multiply, divide, threshold, lookup tables, repeat and search loops), stored as JSON, run in-process. Low-code visual programming and Blueprint-style visual scripting for web, desktop and server apps.

## Try it

The editor is available at **https://user5145.github.io/nodegraph/**. It runs in your browser, with nothing to install.

## Writing a block's code

A Lambda block's mock, which stands in for the host's lambda in the editor, and a Code block's own code are AssemblyScript, which the editor builds into Wasm when you press Save. The code exports one function, `calculate`. It gets the block's inputs and the variables it sees in one map, by id (an input wins over a variable of the same name), and returns a `Result`: a value, or why there's none. Numbers are the only kind of value so far.

### An example

The code of a block named `double` reading `sum`, which adds the variables `a` and `b`:

```ts
import { InputId, InputValue, Result } from './nodegraph'

// Fails, with a reason, when it can't work a value out.
export function calculate(inputs: Map<InputId, InputValue>): Result {
  if (!inputs.has('sum')) 
      return Result.error('no sum')
    
  const sum = inputs.get('sum').asNumber()
  if (sum < 0) 
      return Result.error(`sum is negative: ${sum}`)
    
  return Result.ok(InputValue.number(sum * 2))
}
```

With `a = 2` and `b = 3` it returns a value: the card shows `10` in its bottom-right corner. In a loop it shows the last value, and hovering it lists them all.

With `a = -5` and `b = 3` it fails with its reason: the run stops at this block, its card turns red, its corner says `error`, hovering it shows the reason, and Run says `Stopped: double: its lambda failed: sum is negative: -2.0`.

### What else ends a run

| In the code | What happens |
| --- | --- |
| `inputs.get('total')` when there's no `total` | It crashes, and Run says ``Stopped: double: its Wasm failed: wasm `unreachable` instruction executed``. Check with `inputs.has('total')` first. |
| `InputValue.number(0 / 0)`, or any NaN or infinity | The library refuses it, and Run says `Stopped: double: its Wasm returned NaN, which isn't a number`. |
| `Math.random()`, or anything else needing the outside world | It doesn't build: Save lists `it needs env.seed from outside, which a lambda can't have: remove what calls out`. |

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
      "type": {
        "kind": "HostDynamicBlock",
        "expectedInputs": [],
        "mockWasm": "AGFzbQEAAAABEwNgBH9/f38Bf2ACf38Bf2ABfwADBAMAAQIFAwEAAQYHAX8BQcAACwc7BAZtZW1vcnkCAAxjYWJpX3JlYWxsb2MAAAljYWxjdWxhdGUAARNjYWJpX3Bvc3RfY2FsY3VsYXRlAAIKdQMdAQF/IwAgAkEBa2pBACACa3EhBCAEIANqJAAgBAtNAgF/AXwCQANAIAIgAU8NASADIAAgAkEYbGorAxCgIQMgAkEBaiECDAALC0EAQQA6AABBCEEAOgAAQRAgA0QAAAAAAAAAQKI5AwBBAAsHAEHAACQACwBtBG5hbWUCRgMABQADb2xkAQhvbGRfc2l6ZQIFYWxpZ24DBHNpemUEAmF0AQQABmlucHV0cwEFY291bnQCAWkDA3N1bQIBAAZyZXN1bHQDFQEBAgAEZG9uZQEKZWFjaF9pbnB1dAcHAQAEbmV4dA==",
        "mockSource": "",
        "mockSourceSha256": ""
      },
      "input": ["sum"],
      "uiPosX": 0,
      "uiPosY": 0,
      "minWidth": 0,
      "minHeight": 0
    }
  ]
}
```

`mockWasm` is the compiled Wasm, in base64, of a mock: a module of the lambda WIT world (`lib/wit/lambda.wit`) that doubles the sum of every value it gets, `lib/tests/fixtures/double_the_sum.wat` compiled. It runs in place of the lambda while validating, or when the host is mocked, and gets what the lambda would: the block's inputs and the variables, by id. A run with a lambda uses the lambda. `mockSource` and `mockSourceSha256` are for the editor, which keeps the code it built the mock from and that code's SHA-256; the library never reads them, and they're empty here.

The facade reads this JSON itself: `validate_json` and `run_json` in Rust, `validateJson` and `runJson` in TypeScript and Java. JSON that doesn't read as a definition is an error that names what's wrong.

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

/// Stands in for the lambda where the host can't run it, e.g. while validating: a module of the
/// lambda WIT world, here as Wasm text, doubling the sum of every value it gets.
const MOCK_WASM: &str = include_str!("path/to/nodegraph/lib/tests/fixtures/double_the_sum.wat");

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
            mock_source: String::new(),
            mock_source_sha256: String::new(),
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

// Stands in for the lambda where the host can't run it, e.g. while validating: the mock from the JSON,
// a module of the lambda WIT world doubling the sum of every value it gets.
const mockWasm = Uint8Array.from(
  atob('AGFzbQEAAAABEwNgBH9/f38Bf2ACf38Bf2ABfwADBAMAAQIFAwEAAQYHAX8BQcAACwc7BAZtZW1vcnkCAAxjYWJpX3JlYWxsb2MAAAljYWxjdWxhdGUAARNjYWJpX3Bvc3RfY2FsY3VsYXRlAAIKdQMdAQF/IwAgAkEBa2pBACACa3EhBCAEIANqJAAgBAtNAgF/AXwCQANAIAIgAU8NASADIAAgAkEYbGorAxCgIQMgAkEBaiECDAALC0EAQQA6AABBCEEAOgAAQRAgA0QAAAAAAAAAQKI5AwBBAAsHAEHAACQACwBtBG5hbWUCRgMABQADb2xkAQhvbGRfc2l6ZQIFYWxpZ24DBHNpemUEAmF0AQQABmlucHV0cwEFY291bnQCAWkDA3N1bQIBAAZyZXN1bHQDFQEBAgAEZG9uZQEKZWFjaF9pbnB1dAcHAQAEbmV4dA=='),
  (character) => character.charCodeAt(0),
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
      kind: new NodeKindDto.HostDynamicBlock({ expectedInputs: [], mockWasm, mockSource: '', mockSourceSha256: '' }),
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

### Java

Build the jar once; it needs Rust and Java 25:

```sh
cd bindings/jvm
./gradlew jar
```

That makes `bindings/jvm/build/libs/nodegraph-jvm-0.1.0.jar`, with the native library for the machine it was built on inside. Put it on the classpath with the two libraries it needs, JNA and the Kotlin standard library (the binding is generated Kotlin), here with Gradle:

```kotlin
dependencies {
    implementation(files("path/to/nodegraph/bindings/jvm/build/libs/nodegraph-jvm-0.1.0.jar"))
    implementation("net.java.dev.jna:jna:5.18.1")
    implementation("org.jetbrains.kotlin:kotlin-stdlib:2.3.21")
}
```

Run with `--enable-native-access=ALL-UNNAMED`, or Java warns when JNA loads the native library.

#### From the editor's JSON

```java
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

import uniffi.nodegraph.HashStrategy;
import uniffi.nodegraph.InputValueDto;
import uniffi.nodegraph.RunOutcome;
import uniffi.nodegraph_jvm.AlgorithmFacade;
import uniffi.nodegraph_jvm.HostLambda;

public class FromJson {
    public static void main(String[] args) throws Exception {
        try (AlgorithmFacade facade = new AlgorithmFacade(100)) { // loops may run at most 100 times
            // The definition the editor exported.
            String algorithm = Files.readString(Path.of("definition.json"));
            System.out.println(facade.validateJson(algorithm).getClass().getSimpleName()); // Ok

            // The lambda of the host block `double`: it gets the block's inputs and the variables, by name.
            HostLambda doubleLambda = inputs -> {
                if (!(inputs.get("sum") instanceof InputValueDto.NumberValue sum)) 
                    throw new IllegalStateException("no sum");
                
                return new InputValueDto.NumberValue(sum.getV1() * 2);
            };

            Map<String, InputValueDto> variables = Map.of(
                "a", new InputValueDto.NumberValue(2),
                "b", new InputValueDto.NumberValue(3));

            RunOutcome outcome = facade.runJson(
                algorithm,
                variables,
                Map.of("double", doubleLambda), // the host's lambdas, by block name
                Map.of(), // the SHA-256 each block's Wasm must match, by block name
                HashStrategy.OFF, // CRASH checks each Wasm against its SHA-256
                false); // true runs the host blocks' mocks instead of their lambdas

            if (outcome instanceof RunOutcome.Completed completed
                    && completed.getValues().get("double") instanceof InputValueDto.NumberValue value) {
                System.out.println(value.getV1()); // 10.0
            }
        }
    }
}
```

#### Built in code

```java
import java.util.Base64;
import java.util.List;
import java.util.Map;

import uniffi.nodegraph.AlgorithmDto;
import uniffi.nodegraph.AlgorithmNodeDto;
import uniffi.nodegraph.HashStrategy;
import uniffi.nodegraph.InputValueDto;
import uniffi.nodegraph.NodeKindDto;
import uniffi.nodegraph.RunOutcome;
import uniffi.nodegraph_jvm.AlgorithmFacade;
import uniffi.nodegraph_jvm.HostLambda;

public class BuiltInCode {
    /**
     * Stands in for the lambda where the host can't run it, e.g. while validating: the mock from the
     * JSON, a module of the lambda WIT world doubling the sum of every value it gets.
     */
    private static final byte[] MOCK_WASM = Base64.getDecoder().decode(
        "AGFzbQEAAAABEwNgBH9/f38Bf2ACf38Bf2ABfwADBAMAAQIFAwEAAQYHAX8BQcAACwc7BAZtZW1vcnkCAAxjYWJpX3JlYWxsb2MAAAljYWxjdWxhdGUAARNjYWJpX3Bvc3RfY2FsY3VsYXRlAAIKdQMdAQF/IwAgAkEBa2pBACACa3EhBCAEIANqJAAgBAtNAgF/AXwCQANAIAIgAU8NASADIAAgAkEYbGorAxCgIQMgAkEBaiECDAALC0EAQQA6AABBCEEAOgAAQRAgA0QAAAAAAAAAQKI5AwBBAAsHAEHAACQACwBtBG5hbWUCRgMABQADb2xkAQhvbGRfc2l6ZQIFYWxpZ24DBHNpemUEAmF0AQQABmlucHV0cwEFY291bnQCAWkDA3N1bQIBAAZyZXN1bHQDFQEBAgAEZG9uZQEKZWFjaF9pbnB1dAcHAQAEbmV4dA==");

    public static void main(String[] args) {
        // `sum` adds the run variables `a` and `b`.
        AlgorithmNodeDto sum = new AlgorithmNodeDto(
            "sum", 
            new NodeKindDto.Sum(""), 
            List.of("a", "b"), 
            0, 
            0, 
            0, 
            0);

        // `double` is a host block: the host's lambda of the same name works out its value.
        AlgorithmNodeDto doubleBlock = new AlgorithmNodeDto(
            "double", 
            new NodeKindDto.HostDynamicBlock(List.of(), MOCK_WASM, "", ""),
            List.of("sum"), 
            0,
            0, 
            0, 
            0);

        // The lambda gets the block's inputs and the variables, by name.
        HostLambda doubleLambda = inputs -> {
            if (!(inputs.get("sum") instanceof InputValueDto.NumberValue value)) 
                throw new IllegalStateException("no sum");
            
            return new InputValueDto.NumberValue(value.getV1() * 2);
        };

        Map<String, InputValueDto> variables = Map.of(
            "a", new InputValueDto.NumberValue(2),
            "b", new InputValueDto.NumberValue(3));

        try (AlgorithmFacade facade = new AlgorithmFacade(100)) { // loops may run at most 100 times
            RunOutcome outcome = facade.run(
                new AlgorithmDto(List.of(sum, doubleBlock)),
                variables,
                Map.of("double", doubleLambda), // the host's lambdas, by block name
                Map.of(), // the SHA-256 each block's Wasm must match, by block name
                HashStrategy.OFF, // CRASH checks each Wasm against its SHA-256
                false); // true runs the host blocks' mocks instead of their lambdas

            if (outcome instanceof RunOutcome.Completed completed
                    && completed.getValues().get("double") instanceof InputValueDto.NumberValue value) {
                System.out.println(value.getV1()); // 10.0
            }
        }
    }
}
```
