import { supabase, getSupabaseConfig } from './supabaseClient.ts';
import { api } from './api.ts';

export type RealtimeNotificationType =
  | 'DEADLINE'
  | 'FEEDBACK'
  | 'MENTOR_UPDATE'
  | 'STUDENT_PROGRESS'
  | 'ADMIN_ANNOUNCEMENT'
  | 'ASSIGNMENT'
  | 'BATCH_UPDATE'
  | 'MENTOR_MESSAGE'
  | 'COURSE_MATERIAL';

export interface RealtimeNotificationPayload {
  id: string;
  type: RealtimeNotificationType;
  title: string;
  message: string;
  link?: string;
  priority?: 'NORMAL' | 'HIGH' | 'URGENT';
  sender_name?: string;
  recipient_id?: string;
  recipient_role?: string;
  target_batch_id?: string;
  is_read?: boolean;
  created_at: string;
}

type NotificationListener = (notification: RealtimeNotificationPayload) => void;

function readCurrentSessionUser(): { id?: string; role?: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('dlx_cached_session');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.user || null;
  } catch {
    return null;
  }
}

class RealtimeNotificationService {
  private channel: any = null;
  private eventSource: EventSource | null = null;
  private sseErrorCount: number = 0;
  private listeners: Set<NotificationListener> = new Set();
  private seenIds: Set<string> = new Set();
  private isConnected: boolean = false;
  private channelName = 'dlx_realtime_notifications';

  constructor() {
    this.initChannel();
    this.initSseStream();
  }

  private matchesCurrentUser(payload: {
    recipient_id?: string;
    target_user_id?: string;
    recipient_role?: string;
    target_role?: string;
  }): boolean {
    const current = readCurrentSessionUser();
    if (!current) return true;

    const targetUid = payload.recipient_id || payload.target_user_id;
    const targetRole = payload.recipient_role || payload.target_role;

    if (targetUid && targetUid !== 'ALL' && current.id && targetUid !== current.id) {
      return false;
    }
    if (
      targetRole &&
      targetRole !== 'ALL' &&
      current.role &&
      targetRole.toUpperCase() !== current.role.toUpperCase()
    ) {
      return false;
    }
    return true;
  }

  private emitIfNewAndTargeted(notification: RealtimeNotificationPayload) {
    if (!notification?.id || !notification?.title) return;
    if (!this.matchesCurrentUser(notification)) return;
    if (this.seenIds.has(notification.id)) return;

    this.seenIds.add(notification.id);
    if (this.seenIds.size > 250) {
      const oldest = this.seenIds.values().next().value;
      if (oldest) this.seenIds.delete(oldest);
    }
    this.notifyListeners(notification);
  }

  private initSseStream() {
    if (typeof window === 'undefined' || typeof EventSource === 'undefined') return;
    try {
      const apiBase = (
        (typeof import.meta !== 'undefined' && (import.meta as any)?.env?.VITE_API_BASE_URL) ||
        '/api'
      ).replace(/\/$/, '');
      this.eventSource = new EventSource(`${apiBase}/realtime/events`, { withCredentials: true });
      this.eventSource.addEventListener('connected', (evt: MessageEvent) => {
        try {
          const payload = JSON.parse(evt.data);
          this.sseErrorCount = 0;
          // On serverless deployments (Vercel), the server immediately ends SSE responses.
          // Close the EventSource cleanly so the browser never reconnect-loops every 30s.
          if (payload?.serverless) {
            this.eventSource?.close();
            this.eventSource = null;
          }
        } catch {
          // ignore malformed handshake
        }
      });
      this.eventSource.onmessage = (evt) => {
        try {
          const payload = JSON.parse(evt.data);
          this.sseErrorCount = 0;
          if (payload?.event === 'connected') {
            if (payload?.serverless) {
              this.eventSource?.close();
              this.eventSource = null;
            }
            return;
          }
          // Dispatch domain refresh events so widgets/pages reload persisted data silently
          window.dispatchEvent(new CustomEvent('dlx:realtime', { detail: payload }));

          // ONLY emit genuine persisted notifications (never invent notifications for unrelated mutations)
          const isGenuineNotification =
            payload?.event === 'notification_created' || payload?.entity === 'NOTIFICATION';
          if (isGenuineNotification && payload?.data && payload.data.title) {
            const raw = payload.data;
            const notif: RealtimeNotificationPayload = {
              id: String(raw.id || `ntf_${Date.now()}`),
              type: (raw.type || 'ADMIN_ANNOUNCEMENT') as RealtimeNotificationType,
              title: String(raw.title),
              message: String(raw.message || ''),
              link: raw.link,
              priority: raw.priority || 'NORMAL',
              sender_name: raw.sender_name || 'DeploriX Academic Hub',
              recipient_id: raw.user_id || payload.target_user_id,
              recipient_role: raw.recipient_role || payload.target_role,
              is_read: Boolean(raw.is_read),
              created_at: raw.created_at || payload.timestamp || new Date().toISOString(),
            };
            this.emitIfNewAndTargeted(notif);
          }
        } catch {
          // ignore keepalive/malformed lines
        }
      };
      this.eventSource.onerror = () => {
        this.sseErrorCount += 1;
        // Stop aggressive auto-reconnect loops after repeated failures (e.g. serverless close / offline)
        if (this.sseErrorCount >= 3) {
          this.eventSource?.close();
          this.eventSource = null;
        }
      };
    } catch {
      // ignore in non-browser environments
    }
  }

  private initChannel() {
    if (!getSupabaseConfig().isReady) return;
    try {
      this.channel = supabase.channel(this.channelName, {
        config: {
          broadcast: { self: false },
        },
      });

      this.channel
        .on('broadcast', { event: 'notification' }, (payload: any) => {
          if (payload?.payload?.title) {
            this.emitIfNewAndTargeted(payload.payload);
          }
        })
        .subscribe((status: string) => {
          this.isConnected = status === 'SUBSCRIBED';
        });
    } catch (err) {
      console.warn('Supabase Realtime Channel initialization notice:', err);
    }
  }

  public isChannelActive(): boolean {
    return this.isConnected || Boolean(this.eventSource && this.eventSource.readyState === EventSource.OPEN);
  }

  public subscribe(listener: NotificationListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(notification: RealtimeNotificationPayload) {
    this.listeners.forEach((listener) => {
      try {
        listener(notification);
      } catch (err) {
        console.error('Error invoking notification listener:', err);
      }
    });
  }

  /**
   * Dispatch an official announcement persisted on the backend and delivered via SSE + Supabase Realtime.
   */
  public async broadcast(
    payload: Omit<RealtimeNotificationPayload, 'id' | 'created_at'>
  ): Promise<RealtimeNotificationPayload> {
    const res = await api.createNotification({
      title: payload.title,
      message: payload.message,
      type: payload.type,
      link: payload.link,
      priority: payload.priority,
      recipient_id: payload.recipient_id,
      target_role: payload.recipient_role || 'ALL',
    });

    const created: RealtimeNotificationPayload = {
      id: res?.notification?.id || `ntf_${Date.now()}`,
      type: (res?.notification?.type || payload.type) as RealtimeNotificationType,
      title: res?.notification?.title || payload.title,
      message: res?.notification?.message || payload.message,
      link: res?.notification?.link || payload.link,
      priority: res?.notification?.priority || payload.priority || 'NORMAL',
      sender_name: res?.notification?.sender_name || payload.sender_name || 'DeploriX Academic Hub',
      recipient_id: res?.notification?.user_id || payload.recipient_id,
      recipient_role: payload.recipient_role || 'ALL',
      is_read: false,
      created_at: res?.notification?.created_at || new Date().toISOString(),
    };

    if (this.channel) {
      try {
        await this.channel.send({
          type: 'broadcast',
          event: 'notification',
          payload: created,
        });
      } catch (err) {
        console.warn('Realtime broadcast error:', err);
      }
    }

    this.emitIfNewAndTargeted(created);
    return created;
  }

  public async broadcastAlert(
    payload: Omit<RealtimeNotificationPayload, 'id' | 'created_at'>
  ): Promise<RealtimeNotificationPayload> {
    return this.broadcast(payload);
  }
}

export const realtimeNotificationService = new RealtimeNotificationService();
