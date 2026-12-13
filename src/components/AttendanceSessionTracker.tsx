import React from 'react';
import { Play, Pause } from 'lucide-react';
import { useAttendanceSession } from '../context/AttendanceSessionContext.tsx';

export const AttendanceSessionTracker: React.FC = () => {
  const { isActive, seconds, totalMinutesToday, togglePause } = useAttendanceSession();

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
            Attendance is marked present after 5 minutes of active session time · Today: {totalMinutesToday} mins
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
