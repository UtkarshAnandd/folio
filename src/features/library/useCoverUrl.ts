import { useEffect, useState } from 'react';
import { getStorage } from '@/services/storage';

const cache = new Map<string, Promise<string | undefined>>();

/** Loads a stored image once and shares one object URL across components. */
export function loadBlobUrl(key: string): Promise<string | undefined> {
  let pending = cache.get(key);
  if (!pending) {
    pending = getStorage()
      .files.get(key)
      .then((blob) => (blob ? URL.createObjectURL(blob) : undefined));
    cache.set(key, pending);
  }
  return pending;
}

export function releaseBlobUrl(key: string) {
  const pending = cache.get(key);
  cache.delete(key);
  void pending?.then((url) => url && URL.revokeObjectURL(url));
}

export function useCoverUrl(key: string | undefined): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    let alive = true;
    if (key) void loadBlobUrl(key).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [key]);
  return key ? url : undefined;
}
