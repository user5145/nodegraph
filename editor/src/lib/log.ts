/**
 * The app's console logger. Every line starts with `NODEGRAPH-<scope>:`, so the app's own output is easy
 * to filter from the browser's and the libraries'.
 *
 * SECURITY: never pass secrets (keys, tokens, passwords) or personal data, at any level.
 */
type Level = 'debug' | 'info' | 'warn' | 'error'

const write = (level: Level, scope: string, message: string, detail: unknown[]) =>
  console[level](`NODEGRAPH-${scope}: ${message}`, ...detail)

export const log = {
  debug: (scope: string, message: string, ...detail: unknown[]) =>
    write('debug', scope, message, detail),
  info: (scope: string, message: string, ...detail: unknown[]) =>
    write('info', scope, message, detail),
  warn: (scope: string, message: string, ...detail: unknown[]) =>
    write('warn', scope, message, detail),
  error: (scope: string, message: string, ...detail: unknown[]) =>
    write('error', scope, message, detail),
}
