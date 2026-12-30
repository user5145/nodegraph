/**
 * The editor's single HTTP adapter: the only file where raw IO (fetch / ky) is allowed, enforced
 * by biome (`noRestrictedGlobals` + `noRestrictedImports`, see biome.json). Every call is made by
 * the browser, or the desktop app's webview, so a server it reads must allow the page's origin
 * (CORS). Nothing is ever sent: the editor only reads a URL the person gives it.
 */
import ky from 'ky'
import type { z } from 'zod'
import { log } from '$lib/log'
import { type JsonRead, readJson } from '$lib/readJson'

const SCOPE = 'http'

/** The longest answer decoded, in characters; a longer one is refused without parsing it. */
const MAX_ANSWER = 5 * 1024 * 1024

// No credentials option: fetch's default, same-origin, sends no cookies to another origin.
// Retries and the timeout are ky's defaults (ky 2.0.2 readme): retry "limit: 2", GETs among the
// retried methods; timeout "Default: 10000".
const api = ky.create({})

/** Every call the editor makes, under one name: type `HTTP.` and the IDE lists them. */
export const HTTP = {
  /**
   * The JSON at [url] as a value of [schema]; refused when it is too long, not JSON, or doesn't
   * match. A request that fails (unreachable, blocked by CORS, an error status) throws instead,
   * so a caller can tell "couldn't read it" from "read it, and it isn't one".
   */
  async get<T>(url: URL, schema: z.ZodType<T>): Promise<JsonRead<T>> {
    log.debug(SCOPE, `GET ${url.href}`)
    const text = await api.get(url).text()
    if (text.length <= MAX_ANSWER) return readJson(text, schema)
    log.debug(SCOPE, `refused ${url.href}: ${text.length} characters, over ${MAX_ANSWER}`)
    return {
      ok: false,
    }
  },
}
