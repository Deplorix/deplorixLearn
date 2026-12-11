import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import { Lock, User as UserIcon, AlertCircle, ArrowRight, ShieldCheck, Sparkles, Eye, EyeOff, WifiOff } from 'lucide-react';

interface LoginPageProps {
  onLoginSuccess?: (targetPath?: string) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLoginSuccess }) => {
  const { login } = useAuth();
  const [deplorixId, setDeplorixId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const normalizeDashes = (val: string) => {
    return val
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/[\u2010\u2011\u2012\u2013\u2014\u2015\u2212\uFE58\uFE63\uFF0D]/g, '-');
  };

  const getTargetRouteByRole = (role?: string, idFallback?: string) => {
    switch (role) {
      case 'STUDENT': return '/student/dashboard';
      case 'MENTOR': return '/mentor/dashboard';
      case 'BDE': return '/bde/dashboard';
      case 'ADMIN': return '/admin/dashboard';
      case 'SUPER_ADMIN': return '/super-admin/dashboard';
      default: {
        const norm = normalizeDashes(idFallback || '').trim().toUpperCase();
        if (norm.includes('MNT')) return '/mentor/dashboard';
        if (norm.includes('BDE')) return '/bde/dashboard';
        if (norm.includes('ADM')) return '/admin/dashboard';
        if (norm.includes('SAD')) return '/super-admin/dashboard';
        return '/student/dashboard';
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanId = normalizeDashes(deplorixId).trim();
    const cleanPassword = password.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    if (!cleanId) {
      setError('Please enter your DeploriX ID, institutional email, or registered phone number.');
      return;
    }
    if (!cleanPassword) {
      setError('Please enter your password.');
      return;
    }

    setIsLoading(true);

    try {
      const authenticatedUser = await login(cleanId, cleanPassword);
      const target = getTargetRouteByRole(authenticatedUser?.role, cleanId);
      if (onLoginSuccess) onLoginSuccess(target);
    } catch (err: any) {
      setError(err?.message || 'Invalid credentials. Please verify your DeploriX ID and password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] flex flex-col justify-center items-center p-4 sm:p-6 lg:p-8 selection:bg-purple-600 selection:text-white">
      {/* Background Subtle Gradient Glow */}
      <div className="fixed top-12 left-1/4 w-96 h-96 bg-purple-200/25 rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-12 right-1/4 w-96 h-96 bg-amber-100/35 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md relative z-10 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#1C1A17] text-white font-black text-2xl shadow-xl shadow-slate-900/10 mb-2 border border-slate-800">
            D
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#1C1A17]">
            DeploriX <span className="text-purple-600">Learn</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-xs mx-auto">
            Unified Academy Operating System. Access your personalized learning and faculty portal.
          </p>
        </div>

        {/* Secure Enterprise Login Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-200/50 border border-slate-200/70 space-y-5">
          {isOffline && (
            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 mt-0.5 shrink-0" />
              <div className="font-medium leading-relaxed">
                Offline Mode active. Sign in with your verified DeploriX ID and password to access your cached portal and curriculum.
              </div>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-in fade-in duration-200">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <div className="font-medium leading-relaxed">{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                DeploriX ID / Email / Phone
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={deplorixId}
                  onChange={(e) => setDeplorixId(normalizeDashes(e.target.value))}
                  placeholder="e.g. DLX-STU-2026-00001 or email"
                  autoComplete="username"
                  required
                  autoFocus
                  className="w-full pl-10 pr-4 py-3 text-sm font-medium bg-slate-50/80 border border-slate-200/80 rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 transition-all font-mono placeholder:text-slate-400"
                />
                <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Password
                </label>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your confidential password"
                  autoComplete="current-password"
                  required
                  className="w-full pl-10 pr-10 py-3 text-sm font-medium bg-slate-50/80 border border-slate-200/80 rounded-2xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-600 transition-all placeholder:text-slate-400"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-3 p-0.5 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-purple-50/60 border border-purple-100 flex items-center gap-2.5 text-[11px] text-purple-900">
              <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
              <span>
                Students are automatically authenticated and directed to their enrolled curriculum.
              </span>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-4 rounded-2xl font-bold text-sm text-white bg-purple-600 hover:bg-purple-700 active:scale-[0.99] disabled:opacity-50 shadow-md shadow-purple-600/25 transition-all flex items-center justify-center gap-2 mt-2 cursor-pointer"
            >
              {isLoading ? (
                <span>Authenticating with DeploriX...</span>
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Institutional Compliance Notice */}
          <div className="pt-2 text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5 font-medium">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Secure Enterprise Authentication · DeploriX Academy</span>
          </div>
        </div>
      </div>
    </div>
  );
};
