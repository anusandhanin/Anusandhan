/**
 * In-memory fakes usable in integration tests. Behave close to real
 * infrastructure but with predictable, resettable state.
 */

export function createFakeDatabase<T extends { id: string }>() {
  const rows = new Map<string, T>();
  return {
    insert(row: T) {
      if (rows.has(row.id)) throw new Error(`duplicate id ${row.id}`);
      rows.set(row.id, row);
      return row;
    },
    upsert(row: T) {
      rows.set(row.id, row);
      return row;
    },
    get(id: string) {
      return rows.get(id) ?? null;
    },
    list() {
      return [...rows.values()];
    },
    delete(id: string) {
      return rows.delete(id);
    },
    reset() {
      rows.clear();
    },
  };
}

export function createFakeQueue<T>() {
  const items: T[] = [];
  const dead: T[] = [];
  return {
    async enqueue(item: T) {
      items.push(item);
    },
    async dequeue(): Promise<T | undefined> {
      return items.shift();
    },
    async deadLetter(item: T) {
      dead.push(item);
    },
    inspect() {
      return { pending: [...items], dead: [...dead] };
    },
    reset() {
      items.length = 0;
      dead.length = 0;
    },
  };
}

export function createFakeStorage() {
  const store = new Map<string, Uint8Array>();
  return {
    async put(key: string, data: Uint8Array | string) {
      store.set(key, typeof data === "string" ? new TextEncoder().encode(data) : data);
    },
    async get(key: string) {
      return store.get(key) ?? null;
    },
    async delete(key: string) {
      store.delete(key);
    },
    reset() {
      store.clear();
    },
  };
}

export function createFakeProviderRegistry<T>() {
  const providers = new Map<string, T>();
  return {
    register(name: string, provider: T) {
      providers.set(name, provider);
    },
    get(name: string) {
      const provider = providers.get(name);
      if (!provider) throw new Error(`unknown provider ${name}`);
      return provider;
    },
    list() {
      return [...providers.keys()];
    },
    reset() {
      providers.clear();
    },
  };
}
