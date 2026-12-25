import type { Dependencies } from "@ravintio/application";

export type FaultEffect = { readonly throws: Error } | { readonly returns: unknown };

export type Fault = {
  readonly port: keyof Dependencies;
  readonly method: string;
  readonly onCall: number;
  readonly effect: FaultEffect;
};

export type FaultyDependencies<D extends Dependencies> = {
  readonly deps: D;
  calls(port: keyof Dependencies, method: string): number;
};

type Method = (...args: unknown[]) => unknown;

const isAsync = (method: Method): boolean => method.constructor.name === "AsyncFunction";

function fire(fault: Fault, method: Method): unknown {
  const { effect } = fault;
  if ("throws" in effect) {
    if (isAsync(method)) return Promise.reject(effect.throws);
    throw effect.throws;
  }
  return isAsync(method) ? Promise.resolve(effect.returns) : effect.returns;
}

/** Wraps each port so a fault fires on its nth call, and every other call reaches the base port. */
export function faultyDependencies<D extends Dependencies>(base: D, faults: readonly Fault[]): FaultyDependencies<D> {
  for (const fault of faults) {
    const port = (base as Record<string, unknown>)[fault.port] as Record<string, unknown> | undefined;
    if (typeof port?.[fault.method] !== "function") throw new Error(`unknown fault target ${fault.port}.${fault.method}`);
  }
  const counts = new Map<string, number>();
  const wrap = (name: string, port: object): object =>
    new Proxy(port, {
      get(target, key) {
        const value: unknown = Reflect.get(target, key, target);
        if (typeof value !== "function" || typeof key !== "string") return value;
        const method = value as Method;
        return (...args: unknown[]): unknown => {
          const id = `${name}.${key}`;
          const call = (counts.get(id) ?? 0) + 1;
          counts.set(id, call);
          const fault = faults.find((f) => f.port === name && f.method === key && f.onCall === call);
          return fault === undefined ? method.apply(target, args) : fire(fault, method);
        };
      },
    });
  const deps = Object.fromEntries(
    Object.entries(base).map(([name, port]) => [name, typeof port === "object" && port !== null ? wrap(name, port) : port]),
  ) as D;
  return { deps, calls: (port, method) => counts.get(`${port}.${method}`) ?? 0 };
}
