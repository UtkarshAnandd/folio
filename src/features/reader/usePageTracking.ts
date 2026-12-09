import { useEffect, useState, type RefObject } from 'react';

/** Pages within one screen above or below the viewport; these are the only ones rendered. */
export function useNearPages(container: RefObject<HTMLElement | null>, deps: unknown[]) {
  const [near, setNear] = useState<Set<number>>(() => new Set([1, 2]));

  useEffect(() => {
    const root = container.current;
    if (!root) return;
    const observer = new IntersectionObserver(
      (entries) => {
        setNear((prev) => {
          const next = new Set(prev);
          for (const entry of entries) {
            const n = Number((entry.target as HTMLElement).dataset.page);
            if (entry.isIntersecting) next.add(n);
            else next.delete(n);
          }
          return next;
        });
      },
      { root, rootMargin: '100% 0px' },
    );
    root.querySelectorAll('[data-page]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return near;
}

/** The page crossing 40% of the viewport height counts as the page being read. */
export function readCurrentPage(root: HTMLElement): number {
  const line = root.scrollTop + root.clientHeight * 0.4;
  const pages = root.querySelectorAll<HTMLElement>('[data-page]');
  let current = 1;
  for (const el of pages) {
    if (el.offsetTop <= line) current = Number(el.dataset.page);
    else break;
  }
  return current;
}

export function scrollToPage(root: HTMLElement, page: number, offsetWithinPage = 0, smooth = false) {
  const el = root.querySelector<HTMLElement>(`[data-page="${page}"]`);
  if (!el) return;
  root.scrollTo({ top: el.offsetTop - 16 + offsetWithinPage * el.offsetHeight, behavior: smooth ? 'smooth' : 'auto' });
}
