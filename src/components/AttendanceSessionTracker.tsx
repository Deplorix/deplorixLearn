import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api.ts';
import { Clock, Play, Pause, Square, CheckCircle2, ShieldCheck } from 'lucide-react';

export const AttendanceSessionTracker: React.FC = () => {
  const [isActive, setIsActive] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [totalMinutesToday, setTotalMinutesToday] = useState(0);
  const timerRef = useRef<any>(null);

  useEffect(() => {
    // 1. Initialize or resume active session
    let isMounted = true;
    const initSession = async () => {
      try {
        const res = await api.startAttendanceSession();
        if (isMounted && res.session) {
          setSeconds(res.session.duration_seconds || 0);
          setIsActive(true);
        }
        const activeRes = await api.getActiveAttendanceSession();
        if (isMounted) {
          setTotalMinutesToday(activeRes.totalMinutesToday || 0);
        }
      } catch (err) {
        console.error('Session init error:', err);
      }
    };

    initSession();

    // 2. Periodic heartbeat every 30 seconds
    const heartbeatInterval = setInterval(() => {
      if (isActive) {
        api.heartbeatAttendanceSession().catch(() => {});
      }
    }, 30000);

    // 3. Clean closure on window unload
    const handleUnload = () => {
      navigator.sendBeacon('/api/attendance/session/stop');
    };
    window.addEventListener('beforeunload', handleUnload);

    return () => {
      isMounted = false;
      clearInterval(heartbeatInterval);
      window.removeEventListener('beforeunload', handleUnload);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // Timer ticker
  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive]);

  const togglePause = async () => {
    if (isActive) {
      setIsActive(false);
      await api.stopAttendanceSession().catch(() => {});
    } else {
      setIsActive(true);
      await api.startAttendanceSession().catch(() => {});
    }
  };

  const formatTime = (totalSec: number) => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 px-4 rounded-2xl bg-white border border-slate-100 shadow-xs">
      <div className="flex items-center gap-2.5">
        <span className="relative flex h-3 w-3">
          <span className={`relative inline-flex rounded-full h-3 w-3 ${isActive ? 'bg-emerald-500' : 'bg-amber-500'}`} />
        </span>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-xs text-slate-900 tracking-tight">
              {isActive ? 'Active Learning Session' : 'Attendance Session Paused'}
            </span>
            <span className="font-mono text-xs font-black text-purple-700 tabular-nums bg-purple-50 px-2 py-0.5 rounded-md">
              {formatTime(seconds)}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 block">
            Institutional attendance records auto-accrue while actively logged in · Today: {totalMinutesToday + Math.round(seconds / 60)} mins
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={togglePause}
          className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 shadow-xs ${
            isActive
              ? 'text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200/60'
              : 'text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/60'
          }`}
        >
          {isActive ? (
            <>
              <Pause className="w-3.5 h-3.5" />
              <span>Pause Tracking</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" />
              <span>Resume Session</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
};
