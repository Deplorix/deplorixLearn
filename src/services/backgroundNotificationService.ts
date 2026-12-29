// Background Push Notification Service for Students
// Delivers automated updates regarding class schedules, payment reminders,
// and credentialing alerts directly through system push/browser notifications
// without displaying intrusive banners, popups, or alerts in the website UI.

export interface BackgroundNotificationPayload {
  id: string;
  type: 'CLASS_SCHEDULE' | 'PAYMENT_REMINDER' | 'CREDENTIAL_ALERT';
  title: string;
  body: string;
  timestamp: string;
  meta?: Record<string, any>;
}

function isTopLevelWindow(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self === window.top;
  } catch {
    return false;
  }
}

class BackgroundNotificationService {
  private isSupported: boolean =
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Boolean(window.Notification) &&
    isTopLevelWindow(); // Disallow within sandboxed iframes to avoid browser "Permission denied" exception
  private syncTimer: any = null;
  private lastProcessedId: string | null = null;
  private backgroundLog: BackgroundNotificationPayload[] = [];

  constructor() {
    this.init();
  }

  public async init() {
    if (!this.isSupported) return;

    // Check existing permission silently or request if default
    try {
      if (typeof Notification !== 'undefined' && Notification && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    } catch {
      // Silent failure - do not show UI alerts
    }

    // Start background sync polling daemon (runs silently in background)
    this.startBackgroundDaemon();
  }

  private startBackgroundDaemon() {
    if (this.syncTimer) clearInterval(this.syncTimer);

    // Initial check
    this.performBackgroundCheck();

    // Check periodically in the background
    this.syncTimer = setInterval(() => {
      this.performBackgroundCheck();
    }, 45 * 1000);
  }

  private async performBackgroundCheck() {
    try {
      if (typeof document !== 'undefined' && document.hidden) return;
      const token = localStorage.getItem('dlx_token') || localStorage.getItem('deplorix_token');
      if (!token) return;
      const apiBase = (
        (typeof import.meta !== 'undefined' && (import.meta as any)?.env?.VITE_API_BASE_URL) ||
        (typeof process !== 'undefined' && process?.env?.VITE_API_BASE_URL) ||
        '/api'
      ).replace(/\/$/, '');

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const res = await fetch(`${apiBase}/notifications/background-sync`, {
        credentials: 'include',
        headers,
      });

      if (!res.ok) return;

      const data = await res.json();
      if (Array.isArray(data?.notifications) && data.notifications.length > 0) {
        data.notifications.forEach((notif: BackgroundNotificationPayload) => {
          if (notif.id !== this.lastProcessedId) {
            this.dispatchSystemPush(notif);
            this.lastProcessedId = notif.id;
          }
        });
      }
    } catch {
      // Silent catch: never leak errors or alert boxes to user UI
    }
  }

  /**
   * Dispatches automated system notification directly to operating system / browser tray
   * ZERO DOM manipulation or in-app floating popups.
   */
  public dispatchSystemPush(payload: BackgroundNotificationPayload) {
    this.backgroundLog.push(payload);
    if (this.backgroundLog.length > 50) this.backgroundLog.shift();

    try {
      if (this.isSupported && typeof Notification !== 'undefined' && Notification && Notification.permission === 'granted') {
        new Notification(payload.title, {
          body: payload.body,
          icon: '/icon.svg',
          tag: payload.id,
          silent: false,
        });
      }
    } catch {
      // Fallback silently without throwing to UI
    }
  }

  public stop() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }
}

export const backgroundNotificationService = new BackgroundNotificationService();
