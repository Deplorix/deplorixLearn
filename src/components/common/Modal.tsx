import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
  fullScreen?: boolean;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-xl',
  fullScreen = false,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className={
        fullScreen
          ? 'fixed inset-0 z-50 flex overflow-hidden bg-white'
          : 'fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto'
      }
    >
      {!fullScreen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
          onClick={onClose}
        />
      )}

      <div
        className={
          fullScreen
            ? 'relative flex h-full w-full flex-col overflow-hidden bg-white'
            : `relative z-10 my-8 w-full ${maxWidth} transform overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-2xl transition-all animate-in fade-in zoom-in-95 duration-200`
        }
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
          <div>
            <h3 className="text-lg font-bold text-slate-900 tracking-tight">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div
          className={
            fullScreen
              ? 'min-h-0 flex-1 overflow-y-auto p-4 sm:p-6'
              : 'p-6 max-h-[80vh] overflow-y-auto'
          }
        >
          {children}
        </div>
      </div>
    </div>
  );
};
