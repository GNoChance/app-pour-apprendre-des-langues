/** Ignore les appels tant qu'une action asynchrone est en cours (double tap). */
export function guard<A extends unknown[]>(fn: (...args: A) => Promise<void> | void) {
  let busy = false
  return async (...args: A): Promise<void> => {
    if (busy) return
    busy = true
    try { await fn(...args) } finally { busy = false }
  }
}
