import { useEffect, useRef } from 'react';

/**
 * Listens for Server-Sent Events ('dlx:realtime') dispatched by realtimeNotificationService
 * and invokes the provided refresh callback with a lightweight debounce when matching entities change.
 */
export function useRealtimeRefresh(onRefresh: () => void, entities?: string[]) {
  const callbackRef = useRef(onRefresh);
  callbackRef.current = onRefresh;

  const entitiesKey = entities ? entities.join(',') : '';

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const allowed = entitiesKey ? new Set(entitiesKey.split(',')) : null;

    const handler = (evt: Event) => {
      const detail = (evt as CustomEvent)?.detail;
      if (!detail || detail.event === 'connected') return;
      if (allowed && detail.entity && !allowed.has(detail.entity)) return;

      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        callbackRef.current();
      }, 220);
    };

    window.addEventListener('dlx:realtime', handler);
    return () => {
      window.removeEventListener('dlx:realtime', handler);
      if (timer) clearTimeout(timer);
    };
  }, [entitiesKey]);
}
