import { useEffect } from 'react';

export interface KeyShortcutBinding {
  key: string; // e.g. 'k', 'd', 'p', 'b', '1', '2'
  ctrlOrMeta?: boolean;
  alt?: boolean;
  shift?: boolean;
  action: () => void;
  description?: string;
  preventInInput?: boolean;
}

/**
 * Global Keyboard Shortcut Hook
 * Supports shortcuts like Ctrl+K (search), Ctrl+D (dashboard), Ctrl+M (modules), etc.
 */
export function useKeyboardShortcuts(bindings: KeyShortcutBinding[], enabled: boolean = true) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          (activeEl as HTMLElement).isContentEditable);

      for (const binding of bindings) {
        const matchesKey = event.key.toLowerCase() === binding.key.toLowerCase();
        const matchesModifier = binding.ctrlOrMeta ? event.ctrlKey || event.metaKey : true;
        const matchesAlt = binding.alt ? event.altKey : true;
        const matchesShift = binding.shift ? event.shiftKey : true;

        if (matchesKey && matchesModifier && matchesAlt && matchesShift) {
          // If in an input, only execute if explicitly allowed (e.g. Ctrl+K)
          if (isInput && binding.preventInInput !== false) {
            continue;
          }

          event.preventDefault();
          binding.action();
          break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [bindings, enabled]);
}
