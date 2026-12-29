import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { Avatar } from '../common/Avatar.tsx';
import { DEFAULT_STUDENT_AVATAR } from '../../utils/assetUrl.ts';
import {
  User as UserIcon,
  Settings,
  Bell,
  Lock,
  LogOut,
  ChevronDown,
  ShieldCheck,
  Edit3
} from 'lucide-react';

interface ProfileDropdownProps {
  onNavigate: (route: string) => void;
  onOpenChangePassword: () => void;
  onOpenNotifications: () => void;
}

export const ProfileDropdown: React.FC<ProfileDropdownProps> = ({
  onNavigate,
  onOpenChangePassword,
  onOpenNotifications,
}) => {
  const { user, logout } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!user) return null;

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Trigger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 p-1.5 pl-2 pr-3 rounded-full hover:bg-white/80 transition-all border border-transparent hover:border-slate-200/60 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
      >
        <div className="relative">
          <Avatar
            src={user.avatar}
            name={user.name}
            fallbackSrc={DEFAULT_STUDENT_AVATAR}
            className="w-9 h-9 rounded-full object-cover border-2 border-white shadow-xs"
            initialsClassName="text-xs font-extrabold"
          />
          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
        </div>
        <div className="hidden sm:block text-left">
          <div className="text-xs font-bold text-slate-800 leading-tight">{user.name}</div>
          <div className="text-[10px] font-mono font-medium text-slate-600 tracking-tight">{user.deplorix_id}</div>
        </div>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-72 bg-white/95 backdrop-blur-md rounded-2xl shadow-xl border border-slate-100/90 py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
          {/* User Header */}
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-3">
            <Avatar
              src={user.avatar}
              name={user.name}
              fallbackSrc={DEFAULT_STUDENT_AVATAR}
              className="w-11 h-11 rounded-full object-cover border border-purple-100 shadow-xs"
              initialsClassName="text-sm font-extrabold"
            />
            <div className="min-w-0 flex-1">
              <h4 className="text-sm font-bold text-slate-900 truncate">{user.name}</h4>
              <p className="text-xs font-mono text-purple-600 font-semibold">{user.deplorix_id}</p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <ShieldCheck className="w-3 h-3 text-emerald-500" />
                <span className="text-[10px] font-medium text-slate-500 capitalize">{user.role.replace('_', ' ').toLowerCase()}</span>
              </div>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="p-1 space-y-0.5 text-xs font-medium text-slate-700">
            <button
              onClick={() => {
                onNavigate(user?.role === 'STUDENT' ? '/student/profile' : '/profile');
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-purple-50 hover:text-purple-700 transition-colors text-left cursor-pointer"
            >
              <UserIcon className="w-4 h-4 text-slate-400 group-hover:text-purple-600" />
              <span>View Profile & Portfolios</span>
            </button>

            <button
              onClick={() => {
                onNavigate(user?.role === 'STUDENT' ? '/student/profile?edit=1' : '/profile?tab=personal');
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-purple-50 hover:text-purple-700 transition-colors text-left"
            >
              <Edit3 className="w-4 h-4 text-slate-400" />
              <span>Edit Profile</span>
            </button>

            <button
              onClick={() => {
                onOpenNotifications();
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-purple-50 hover:text-purple-700 transition-colors text-left"
            >
              <Bell className="w-4 h-4 text-slate-400" />
              <span>Notifications</span>
            </button>

            <button
              onClick={() => {
                onNavigate('/settings');
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-purple-50 hover:text-purple-700 transition-colors text-left"
            >
              <Settings className="w-4 h-4 text-slate-400" />
              <span>Settings</span>
            </button>

            <button
              onClick={() => {
                onOpenChangePassword();
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-purple-50 hover:text-purple-700 transition-colors text-left"
            >
              <Lock className="w-4 h-4 text-slate-400" />
              <span>Change Password</span>
            </button>
          </div>

          {/* Logout */}
          <div className="p-1 pt-1.5 border-t border-slate-100">
            <button
              onClick={async () => {
                setIsOpen(false);
                await logout();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-rose-600 hover:bg-rose-50 text-xs font-semibold transition-colors text-left"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
