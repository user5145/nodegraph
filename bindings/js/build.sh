#!/bin/sh
# Builds pkg/: the library compiled to Wasm, its JavaScript glue and its .d.ts.
# Needs the wasm32-unknown-unknown target and wasm-bindgen-cli of the version Cargo.toml pins.
set -eu

cd "$(dirname "$0")"
target_dir="${CARGO_TARGET_DIR:-../../target}"

cargo build --release --target wasm32-unknown-unknown
wasm-bindgen --target web --out-dir pkg --out-name nodegraph \
  "$target_dir/wasm32-unknown-unknown/release/nodegraph_js.wasm"
