import React, { useState } from 'react';
import { Modal } from './Modal.tsx';
import { api, setAuthToken, getAuthToken } from '../../services/api.ts';
import { Lock, CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { saveOfflineCredential } from '../../services/offlineStore.ts';

interface ChangePasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  isFirstLogin?: boolean;
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({
  isOpen,
  onClose,
  isFirstLogin = false,
}) => {
  const { user, roleData, permissions, refreshUser } = useAuth();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [leetcodeUrl, setLeetcodeUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanCurrent = currentPassword.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    const cleanNew = newPassword.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    const cleanConfirm = confirmPassword.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();

    if (cleanNew.length < 8) {
      setError('New password must contain at least 8 characters.');
      return;
    }

    if (cleanNew !== cleanConfirm) {
      setError('New password and confirmation password do not match.');
      return;
    }

    setIsLoading(true);
    try {
      const pwRes = await api.changePassword({
        currentPassword: isFirstLogin || user?.first_login ? undefined : cleanCurrent,
        newPassword: cleanNew,
        confirmPassword: cleanConfirm,
      });
      if (pwRes?.token) {
        setAuthToken(pwRes.token);
      }
      await saveOfflineCredential({
        password: cleanNew,
        user: pwRes?.user || user,
        roleData,
        permissions,
        token: pwRes?.token || getAuthToken() || '',
      }).catch(() => {});

      if ((isFirstLogin || user?.first_login) && (linkedinUrl.trim() || githubUrl.trim() || leetcodeUrl.trim())) {
        const profRes = await api.updateStudentProfile({
          linkedin_url: linkedinUrl.trim() || undefined,
          github_url: githubUrl.trim() || undefined,
          leetcode_url: leetcodeUrl.trim() || undefined,
        }).catch((err) => {
          console.error('Failed to save profile links:', err);
          return null;
        });
        if (profRes?.token) {
          setAuthToken(profRes.token);
        }
      }

      setSuccess(true);
      await refreshUser();
      setTimeout(() => {
        setSuccess(false);
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        onClose();
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Failed to update password.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={isFirstLogin ? () => {} : onClose}
      title={isFirstLogin ? 'Setup Your New Password' : 'Change Account Password'}
      subtitle={
        isFirstLogin
          ? 'Welcome to DeploriX Learn! For security, please update your temporary password before accessing your dashboard.'
          : 'Update your account credentials to keep your profile secure.'
      }
      maxWidth="max-w-md"
    >
      {success ? (
        <div className="py-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h4 className="text-base font-bold text-slate-800">Password Updated Successfully</h4>
          <p className="text-xs text-slate-500">Your session credentials have been updated.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {!isFirstLogin && !user?.first_login && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
              <div className="relative">
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  placeholder="Enter current password"
                  className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
                />
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
            <div className="relative">
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
                minLength={8}
                placeholder="At least 8 characters"
                className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
            <div className="relative">
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                minLength={8}
                placeholder="Re-enter new password"
                className="w-full pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-500"
              />
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          {(isFirstLogin || user?.first_login) && (
            <div className="pt-2 border-t border-slate-100 space-y-3">
              <span className="text-xs font-bold text-slate-800 block">
                Connect Professional Profiles (Optional)
              </span>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">LinkedIn Profile URL</label>
                <input
                  type="url"
                  placeholder="https://linkedin.com/in/username"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">GitHub Profile URL</label>
                <input
                  type="url"
                  placeholder="https://github.com/username"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">LeetCode Profile URL</label>
                <input
                  type="url"
                  placeholder="https://leetcode.com/u/username"
                  value={leetcodeUrl}
                  onChange={(e) => setLeetcodeUrl(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-500 placeholder:opacity-100 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                />
              </div>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            {!isFirstLogin && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 text-xs font-semibold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 rounded-xl shadow-sm transition-all"
            >
              {isLoading ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
