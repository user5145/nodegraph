/**
 * The block key [key] once the block [from] is renamed [to] (both block keys): the block itself and
 * every block inside it move; any other key stays.
 */
export function movedBlockKey(key: string, from: string, to: string): string {
  return key === from || key.startsWith(`${from}/`) ? `${to}${key.slice(from.length)}` : key
}
