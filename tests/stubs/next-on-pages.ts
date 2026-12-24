// Test stub: no Cloudflare request context outside the worker, so readEnv() uses process.env.
export function getRequestContext(): never {
  throw new Error('no request context in tests')
}
