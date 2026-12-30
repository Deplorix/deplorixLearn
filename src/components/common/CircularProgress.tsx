import React from 'react';

interface CircularProgressProps {
  value: number; // 0 to 100
  size?: number; // diameter in px
  strokeWidth?: number;
  label?: string;
  sublabel?: string;
  color?: string; // Tailwind stroke color or hex
}

export const CircularProgress: React.FC<CircularProgressProps> = ({
  value,
  size = 130,
  strokeWidth = 10,
  label,
  sublabel,
  color = '#7C3AED',
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#EDE9FE"
          strokeWidth={strokeWidth}
          fill="transparent"
          className="dark:stroke-slate-700"
        />
        {/* Progress arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="transparent"
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      {/* Center label */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span
          className={`${
            size < 100 ? 'text-base' : 'text-2xl'
          } font-bold tracking-tight text-slate-800 dark:text-white tabular-nums leading-none`}
        >
          {label ?? `${Math.round(value)}%`}
        </span>
        {sublabel && (
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-none">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
};
