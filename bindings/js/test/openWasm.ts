import { uniffiInitAsync } from '../generated/index'

await uniffiInitAsync(new URL('../generated/nodegraph_js.wasm', import.meta.url))
