import React from 'react';
import { DailyGoalsWidget } from './dashboard/DailyGoalsWidget.tsx';

interface DailyGoalTrackerProps {
  onSprintLogged?: () => void;
}

export const DailyGoalTracker: React.FC<DailyGoalTrackerProps> = ({ onSprintLogged }) => {
  return <DailyGoalsWidget onGoalUpdated={onSprintLogged} />;
};
