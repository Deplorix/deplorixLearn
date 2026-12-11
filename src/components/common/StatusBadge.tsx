import React from 'react';

interface StatusBadgeProps {
  status: string;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
  const norm = (status || '').toUpperCase();

  let colorClass = 'text-slate-600 bg-slate-100';
  let dotColor = 'bg-slate-400';

  if (['ACTIVE', 'APPROVED', 'PAID', 'ENROLLED', 'COMPLETED', 'ISSUED'].includes(norm)) {
    colorClass = 'text-emerald-700 bg-emerald-50/80 border border-emerald-200/50';
    dotColor = 'bg-emerald-500';
  } else if (['PENDING', 'UNDER_REVIEW', 'PAYMENT_PENDING', 'LINK_SENT', 'COUNSELLING', 'SCHEDULED'].includes(norm)) {
    colorClass = 'text-amber-700 bg-amber-50/80 border border-amber-200/50';
    dotColor = 'bg-amber-500';
  } else if (['SUSPENDED', 'FAILED', 'REJECTED', 'LOST', 'DEACTIVATED'].includes(norm)) {
    colorClass = 'text-rose-700 bg-rose-50/80 border border-rose-200/50';
    dotColor = 'bg-rose-500';
  } else if (['INTERESTED', 'CONTACTED', 'ASSIGNED', 'LIVE'].includes(norm)) {
    colorClass = 'text-purple-700 bg-purple-50/80 border border-purple-200/50';
    dotColor = 'bg-purple-500';
  }

  // Format label: remove underscores
  const label = norm.replace(/_/g, ' ');

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold tracking-wide uppercase ${colorClass} ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
