import AsyncStorage from '@react-native-async-storage/async-storage';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export const appStorage: KeyValueStorage = AsyncStorage;

export type ReadResult =
  | { status: 'ok'; value: unknown }
  | { status: 'missing' }
  | { status: 'corrupt' }
  | { status: 'error' };

/**
 * Read and parse a JSON value. Unreadable JSON is copied to a backup key so it is
 * never silently lost when the caller writes fresh data.
 */
export async function readJson(storage: KeyValueStorage, key: string): Promise<ReadResult> {
  let raw: string | null;
  try {
    raw = await storage.getItem(key);
  } catch (error) {
    console.warn(`Could not read ${key}`, error);
    return { status: 'error' };
  }

  if (raw === null) {
    return { status: 'missing' };
  }

  try {
    return { status: 'ok', value: JSON.parse(raw) };
  } catch {
    console.warn(`Stored ${key} is not valid JSON; keeping a backup and starting fresh.`);
    try {
      await storage.setItem(`${key}.corrupt-backup`, raw);
    } catch (error) {
      console.warn(`Could not back up ${key}`, error);
    }
    return { status: 'corrupt' };
  }
}

/**
 * Writes one key at a time, in order, so a slow earlier save never overwrites a later one.
 * Failures are logged and do not throw: the in-memory state stays usable.
 */
export function createJsonWriter(storage: KeyValueStorage, key: string) {
  let queue: Promise<void> = Promise.resolve();

  return function write(value: unknown): Promise<void> {
    const serialized = JSON.stringify(value);
    queue = queue.then(async () => {
      try {
        await storage.setItem(key, serialized);
      } catch (error) {
        console.warn(`Could not save ${key}`, error);
      }
    });
    return queue;
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
