import { createBrowserStorage } from './browser';
import type { StorageService } from './types';

export type { BlobStore, Repository, StorageService } from './types';

let instance: StorageService | undefined;

export function getStorage(): StorageService {
  instance ??= createBrowserStorage();
  return instance;
}

/** Test hook: replace the storage implementation. */
export function setStorage(storage: StorageService) {
  instance = storage;
}
