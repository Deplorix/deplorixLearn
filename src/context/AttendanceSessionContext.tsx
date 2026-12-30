import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext.tsx';
import { api } from '../services/api.ts';

interface AttendanceSessionContextType {
  isActive: boolean;
  seconds: number;
  totalMinutesToday: number;
  togglePause: () => Promise<void>;
}

const AttendanceSessionContext = createContext<AttendanceSessionContextType | undefined>(undefined);

const pauseStorageKey = (userId: string) => `dlx_attendance_session_paused_${userId}`;

export const AttendanceSessionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [isActive, setIsActive] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [totalMinutesToday, setTotalMinutesToday] = useState(0);
  const secondsRef = useRef(0);
  const activeRef = useRef(false);
  const initializedUserRef = useRef<string | null>(null);
  const recordedDateRef = useRef<string | null>(null);

  const setActiveState = useCallback((active: boolean) => {
    activeRef.current = active;
    setIsActive(active);
  }, []);

  useEffect(() => {
    secondsRef.current = seconds;
  }, [seconds]);

  useEffect(() => {
    if (!user || user.role !== 'STUDENT') {
      if (initializedUserRef.current) {
        api.stopAttendanceSession().catch(() => {});
      }
      initializedUserRef.current = null;
      setActiveState(false);
      setSeconds(0);
      setTotalMinutesToday(0);
      return;
    }

    if (initializedUserRef.current === user.id) return;
    initializedUserRef.current = user.id;

    let cancelled = false;
    const initialize = async () => {
      try {
        const paused = localStorage.getItem(pauseStorageKey(user.id)) === 'true';

        if (paused) {
          const activeRes = await api.getActiveAttendanceSession();
          if (!cancelled) {
            setSeconds(activeRes.activeSession?.duration_seconds || 0);
            secondsRef.current = activeRes.activeSession?.duration_seconds || 0;
            setTotalMinutesToday(activeRes.totalMinutesToday || 0);
            setActiveState(false);
          }
          return;
        }

        const activeRes = await api.getActiveAttendanceSession();
        if (cancelled) return;

        let session = activeRes.activeSession;
        if (!session) {
          const startRes = await api.startAttendanceSession();
          if (cancelled) return;
          session = startRes.session;
        }

        const initialSeconds = session?.duration_seconds || 0;
        setSeconds(initialSeconds);
        secondsRef.current = initialSeconds;
        setTotalMinutesToday(activeRes.totalMinutesToday || 0);
        setActiveState(true);
      } catch (err) {
        console.error('Attendance session init error:', err);
      }
    };

    initialize();
    return () => {
      cancelled = true;
    };
  }, [user, setActiveState]);

  useEffect(() => {
    if (!isActive) return;

    const ticker = window.setInterval(() => {
      setSeconds((previous) => {
        const next = previous + 1;
        secondsRef.current = next;
        return next;
      });
    }, 1000);

    return () => window.clearInterval(ticker);
  }, [isActive]);

  useEffect(() => {
    if (!user || user.role !== 'STUDENT') return;

    const heartbeat = window.setInterval(() => {
      if (activeRef.current) {
        api.heartbeatAttendanceSession()
          .then((result) => {
            if (typeof result?.total_seconds_today === 'number') {
              setTotalMinutesToday(Math.floor(result.total_seconds_today / 60));
            }
            if (result?.attendance_recorded) {
              const todayKey = `${user.id}:${new Date().toISOString().split('T')[0]}`;
              if (recordedDateRef.current !== todayKey) {
                recordedDateRef.current = todayKey;
                window.dispatchEvent(new CustomEvent('dlx:realtime', {
                  detail: { event: 'attendance_updated', entity: 'ATTENDANCE' },
                }));
              }
            }
            if (result?.streak_incremented) {
              window.dispatchEvent(new CustomEvent('dlx:realtime', {
                detail: { event: 'streak_updated', entity: 'ACADEMIC', data: { streak: result.streak } },
              }));
            }
          })
          .catch(() => {});
      }
    }, 30000);

    return () => window.clearInterval(heartbeat);
  }, [user]);

  const togglePause = useCallback(async () => {
    if (!user || user.role !== 'STUDENT') return;

    if (activeRef.current) {
      setActiveState(false);
      localStorage.setItem(pauseStorageKey(user.id), 'true');
      await api.heartbeatAttendanceSession().catch(() => {});
      await api.stopAttendanceSession().catch(() => {});
    } else {
      localStorage.removeItem(pauseStorageKey(user.id));
      try {
        const activeRes = await api.getActiveAttendanceSession();
        if (!activeRes.activeSession) {
          await api.startAttendanceSession();
        }
      } catch (err) {
        console.error('Attendance session resume error:', err);
      }
      setActiveState(true);
    }
  }, [user, setActiveState]);

  return (
    <AttendanceSessionContext.Provider
      value={{ isActive, seconds, totalMinutesToday, togglePause }}
    >
      {children}
    </AttendanceSessionContext.Provider>
  );
};

export const useAttendanceSession = () => {
  const context = useContext(AttendanceSessionContext);
  if (!context) {
    throw new Error('useAttendanceSession must be used inside AttendanceSessionProvider');
  }
  return context;
};
