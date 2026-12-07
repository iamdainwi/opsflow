// A stand-in for a Drizzle query builder: every chained call returns itself,
// and awaiting it yields `result`. Records the chain for assertions.
export function queryResult(result: unknown) {
  const calls: string[] = [];
  const proxy: any = new Proxy(() => undefined, {
    get: (_target, prop) => {
      if (prop === 'then') {
        return (
          resolve: (v: unknown) => unknown,
          reject: (e: unknown) => unknown,
        ) => Promise.resolve(result).then(resolve, reject);
      }
      if (prop === 'calls') return calls;
      return (..._args: unknown[]) => {
        calls.push(String(prop));
        return proxy;
      };
    },
  });
  return proxy as { calls: string[] } & Record<string, any>;
}
