#!/usr/bin/env node
// Bans high-level raw HTML elements in Svelte templates to force use of Bits UI (or our
// own wrappers under src/lib/ui/). Biome can't do this — it doesn't lint Svelte MARKUP,
// only the <script> block — so this walks the Svelte compiler AST itself.
//
// Run:  pnpm lint:html   (also part of pnpm lint)
// Allowlisted: src/lib/ui/** — the wrappers themselves must use the raw elements.

import { globSync, readFileSync } from 'node:fs'
import { parse } from 'svelte/compiler'

// element -> what to use instead. Edit this list to tune enforcement.
const BANNED = {
  button: 'Bits UI <Button>',
  select: 'Bits UI <Select>',
  dialog: 'Bits UI <Dialog>',
  table: 'a Bits UI data primitive or a src/lib/ui/ table wrapper',
  thead: 'a table wrapper (src/lib/ui/)',
  tbody: 'a table wrapper (src/lib/ui/)',
  tfoot: 'a table wrapper (src/lib/ui/)',
  tr: 'a table wrapper (src/lib/ui/)',
  td: 'a table wrapper (src/lib/ui/)',
  th: 'a table wrapper (src/lib/ui/)',
  ul: 'a src/lib/ui/ list wrapper',
  ol: 'a src/lib/ui/ list wrapper',
  li: 'a src/lib/ui/ list wrapper',
}

// Wrappers live here and are the ONE place raw elements are allowed.
const ALLOW_DIR = 'src/lib/ui/'

const files = globSync('src/**/*.svelte').filter(
  (f) => !f.replaceAll('\\', '/').includes(ALLOW_DIR),
)

let violations = 0

for (const file of files) {
  const source = readFileSync(file, 'utf8')
  let ast
  try {
    ast = parse(source, {
      modern: true,
      filename: file,
    })
  } catch (e) {
    console.error(`⚠ could not parse ${file}: ${e.message}`)
    violations++
    continue
  }

  const seen = new Set()
  const walk = (node) => {
    if (!node || typeof node !== 'object' || seen.has(node)) return
    seen.add(node)
    if (node.type === 'RegularElement' && BANNED[node.name]) {
      const line = source.slice(0, node.start).split('\n').length
      console.error(`${file}:${line}  <${node.name}> is banned — use ${BANNED[node.name]}.`)
      violations++
    }
    for (const key in node) walk(node[key])
  }
  walk(ast.fragment)
}

if (violations > 0) {
  console.error(
    `\n✘ ${violations} banned element${violations === 1 ? '' : 's'} found. ` +
      `Wrap raw HTML in src/lib/ui/ or use Bits UI.`,
  )
  process.exit(1)
}
console.log('✓ no banned raw HTML elements in Svelte templates')
