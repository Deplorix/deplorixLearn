import React from 'react';

interface ProgressBarProps {
  value: number; // 0 to 100
  height?: string;
  color?: string;
  showLabel?: boolean;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  height = 'h-2',
  color = 'bg-purple-600',
  showLabel = false,
}) => {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div className="w-full">
      <div className={`w-full bg-slate-100 rounded-full overflow-hidden ${height}`}>
        <div
          className={`${height} ${color} rounded-full transition-all duration-700 ease-out`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      {showLabel && (
        <div className="flex justify-between items-center text-xs text-slate-500 mt-1">
          <span>Progress</span>
          <span className="font-semibold text-slate-700 tabular-nums">{Math.round(clamped)}%</span>
        </div>
      )}
    </div>
  );
};
