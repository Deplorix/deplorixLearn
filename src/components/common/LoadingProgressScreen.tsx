import React, { useEffect, useState } from 'react';

interface LoadingProgressScreenProps {
  title?: string;
  subtitle?: string;
  stages?: string[];
  fullScreen?: boolean;
  progressOverride?: number;
}

const DEFAULT_STAGES = [
  'Connecting to DeploriX workspace...',
  'Syncing curriculum, modules & schedule...',
  'Preparing progress metrics & records...',
  'Almost ready — finalizing workspace...',
  '100% loaded',
];

export const LoadingProgressScreen: React.FC<LoadingProgressScreenProps> = ({
  title = 'Loading DeploriX Learn',
  subtitle,
  stages = DEFAULT_STAGES,
  fullScreen = false,
  progressOverride,
}) => {
  const [progress, setProgress] = useState<number>(progressOverride ?? 20);

  useEffect(() => {
    if (typeof progressOverride === 'number') {
      setProgress(Math.min(100, Math.max(0, Math.round(progressOverride))));
      return;
    }

    setProgress(20);
    const timers: number[] = [];
    timers.push(window.setTimeout(() => setProgress(55), 160));
    timers.push(window.setTimeout(() => setProgress(80), 420));
    timers.push(window.setTimeout(() => setProgress(90), 800));
    timers.push(window.setTimeout(() => setProgress(96), 1450));
    timers.push(window.setTimeout(() => setProgress(100), 2200));

    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [progressOverride]);

  const stageText = (() => {
    if (subtitle) return subtitle;
    if (progress >= 100) return stages[4] || '100% loaded';
    if (progress >= 90) return stages[3] || stages[stages.length - 1];
    if (progress >= 80) return stages[2] || stages[0];
    if (progress >= 50) return stages[1] || stages[0];
    return stages[0];
  })();

  const milestonePills = [80, 90, 100];

  const card = (
    <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-7 border border-slate-200/80 dark:border-slate-800 shadow-lg shadow-slate-200/40 dark:shadow-none">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#1C1A17] dark:bg-purple-600 text-white font-black text-base flex items-center justify-center shrink-0">
            D
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
              {title}
            </h3>
            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
              {stageText}
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <span className="text-lg font-black text-purple-600 dark:text-purple-400 tabular-nums">
            {progress}%
          </span>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {progress >= 100 ? 'Loaded' : 'Loading'}
          </span>
        </div>
      </div>

      {/* Staged Progress Bar */}
      <div
        className="w-full h-3 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden border border-slate-200/60 dark:border-slate-700/60"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-purple-600 via-indigo-600 to-emerald-500 transition-all duration-300 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Milestone Percentage Readout (80%, 90%, 100% loaded) */}
      <div className="mt-3 flex items-center justify-between text-[11px] font-semibold text-slate-400 dark:text-slate-500 tabular-nums">
        <span>{progress}% loaded</span>
        <div className="flex items-center gap-2.5">
          {milestonePills.map((pct) => (
            <span
              key={pct}
              className={
                progress >= pct
                  ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                  : 'text-slate-400 dark:text-slate-600'
              }
            >
              {pct}%
            </span>
          ))}
        </div>
      </div>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="min-h-screen bg-[#F3F4FA] dark:bg-slate-950 flex flex-col items-center justify-center p-4">
        {card}
      </div>
    );
  }

  return (
    <div className="min-h-[320px] flex items-center justify-center p-6">
      {card}
    </div>
  );
};

export default LoadingProgressScreen;
