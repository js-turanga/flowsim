// ============================================================================
// Test Setup – Mocks for browser APIs not available in jsdom
// ============================================================================

import { vi } from 'vitest';

// Mock crypto.randomUUID
if (!globalThis.crypto?.randomUUID) {
  let counter = 0;
  Object.defineProperty(globalThis, 'crypto', {
    value: {
      ...globalThis.crypto,
      randomUUID: () => `test-uuid-${++counter}`,
    },
  });
}

// Mock IndexedDB (minimal stub for persistence tests)
const mockStore = new Map<string, unknown>();

class MockIDBRequest {
  result: unknown = undefined;
  error: DOMException | null = null;
  onsuccess: (() => void) | null = null;
  onerror: (() => void) | null = null;

  _resolve(value: unknown) {
    this.result = value;
    this.onsuccess?.();
  }
  _reject(err: DOMException) {
    this.error = err;
    this.onerror?.();
  }
}

class MockIDBObjectStore {
  name: string;
  constructor(name: string) { this.name = name; }

  put(value: unknown): MockIDBRequest {
    const req = new MockIDBRequest();
    const key = (value as Record<string, string>).id ?? 'default';
    mockStore.set(`${this.name}:${key}`, value);
    setTimeout(() => req._resolve(key), 0);
    return req;
  }

  get(key: string): MockIDBRequest {
    const req = new MockIDBRequest();
    setTimeout(() => req._resolve(mockStore.get(`${this.name}:${key}`)), 0);
    return req;
  }

  delete(key: string): MockIDBRequest {
    const req = new MockIDBRequest();
    mockStore.delete(`${this.name}:${key}`);
    setTimeout(() => req._resolve(undefined), 0);
    return req;
  }

  getAll(): MockIDBRequest {
    const req = new MockIDBRequest();
    const prefix = `${this.name}:`;
    const results: unknown[] = [];
    mockStore.forEach((v, k) => { if (k.startsWith(prefix)) results.push(v); });
    setTimeout(() => req._resolve(results), 0);
    return req;
  }

  createIndex() { return {}; }
}

class MockIDBTransaction {
  objectStore(name: string) { return new MockIDBObjectStore(name); }
}

class MockIDBDatabase {
  objectStoreNames = { contains: () => false };
  createObjectStore(name: string) { return new MockIDBObjectStore(name); }
  transaction(storeName: string) { return new MockIDBTransaction(); }
}

if (!globalThis.indexedDB) {
  (globalThis as unknown as Record<string, unknown>).indexedDB = {
    open: () => {
      const req = new MockIDBRequest();
      setTimeout(() => req._resolve(new MockIDBDatabase()), 0);
      return req;
    },
  };
}

// Reset mock store between tests
beforeEach(() => {
  mockStore.clear();
});
