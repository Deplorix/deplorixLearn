import React, { useEffect, useRef, useState } from 'react';
import { Modal } from './Modal.tsx';
import { Avatar } from './Avatar.tsx';
import {
  DEFAULT_STUDENT_AVATAR,
  PRESET_AVATARS,
  compressImageFileToDataUrl,
  isValidExternalUrl,
  normalizeExternalUrl,
  resolveAssetUrl,
} from '../../utils/assetUrl.ts';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Linkedin,
  Link as LinkIcon,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';

interface ProfilePhotoModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAvatar?: string | null;
  userName: string;
  userRole: string;
  onSaveAvatar: (avatarUrl: string) => Promise<void>;
}

export const ProfilePhotoModal: React.FC<ProfilePhotoModalProps> = ({
  isOpen,
  onClose,
  currentAvatar,
  userName,
  userRole,
  onSaveAvatar,
}) => {
  const [selectedPreview, setSelectedPreview] = useState<string>('');
  const [customUrl, setCustomUrl] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isLinkedInShared, setIsLinkedInShared] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedPreview(resolveAssetUrl(currentAvatar, DEFAULT_STUDENT_AVATAR));
      setCustomUrl('');
      setNotice(null);
      setIsLinkedInShared(false);
    }
  }, [isOpen, currentAvatar]);

  const roleLabel =
    userRole === 'STUDENT'
      ? 'Engineering Fellow'
      : userRole === 'MENTOR'
      ? 'Lead Faculty Mentor'
      : userRole === 'BDE'
      ? 'Admissions Specialist'
      : userRole === 'ADMIN'
      ? 'Academic Dean'
      : 'Platform Director';

  const linkedInShareUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(
    'https://academy.deplorix.app'
  )}&summary=${encodeURIComponent(
    `Excited to update my professional identity as a verified ${roleLabel} at DeploriX Learn! #DeploriXLearn #TechCareers`
  )}`;

  const processSelectedFile = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setNotice({ type: 'error', text: 'Please select a valid image file (JPG, PNG, WebP, or GIF).' });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setNotice({ type: 'error', text: 'Please choose a photo smaller than 8 MB.' });
      return;
    }
    try {
      const compressed = await compressImageFileToDataUrl(file, 320, 0.82);
      setSelectedPreview(compressed);
      setCustomUrl('');
      setNotice({ type: 'success', text: 'Photo ready! Click "Save Profile Photo" to apply it everywhere.' });
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to process image file.' });
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    await processSelectedFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    await processSelectedFile(e.dataTransfer.files?.[0]);
  };

  const handleRemovePhoto = async () => {
    setIsSaving(true);
    setNotice(null);
    try {
      await onSaveAvatar('');
      setSelectedPreview('');
      setCustomUrl('');
      setNotice({ type: 'success', text: 'Custom photo removed. Using your default initials avatar.' });
      setTimeout(() => {
        setNotice(null);
        onClose();
      }, 900);
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to remove profile photo.' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleApplyCustomUrl = () => {
    const trimmed = customUrl.trim();
    if (!trimmed) return;
    if (!isValidExternalUrl(trimmed)) {
      setNotice({ type: 'error', text: 'Please enter a valid http:// or https:// image URL.' });
      return;
    }
    setSelectedPreview(normalizeExternalUrl(trimmed));
    setNotice(null);
  };

  const handleSave = async () => {
    const candidate = customUrl.trim()
      ? isValidExternalUrl(customUrl.trim())
        ? normalizeExternalUrl(customUrl.trim())
        : ''
      : selectedPreview;

    if (!candidate) {
      setNotice({ type: 'error', text: 'Please select a preset photo, upload an image, or enter a valid URL.' });
      return;
    }

    setIsSaving(true);
    setNotice(null);
    try {
      await onSaveAvatar(candidate);
      setNotice({ type: 'success', text: 'Profile photo updated successfully!' });
      setTimeout(() => {
        setNotice(null);
        onClose();
      }, 900);
    } catch (err: any) {
      setNotice({ type: 'error', text: err?.message || 'Failed to update profile photo.' });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Update Profile Photo & Brand Presence"
      subtitle={`Role: ${userRole.replace('_', ' ')} · ${userName}`}
      maxWidth="max-w-lg"
    >
      <div className="space-y-5 text-xs">
        {notice && (
          <div
            className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
              notice.type === 'error'
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            {notice.type === 'error' ? (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span>{notice.text}</span>
          </div>
        )}

        <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
          <div className="relative">
            <Avatar
              src={selectedPreview}
              name={userName}
              className="w-24 h-24 rounded-full object-cover border-4 border-purple-500 shadow-md"
              initialsClassName="text-2xl font-black"
            />
            <span className="absolute bottom-0 right-0 px-2 py-0.5 rounded-full bg-purple-600 text-white font-bold text-[9px] uppercase tracking-wider">
              DeploriX
            </span>
          </div>
          <p className="text-[11px] text-slate-500 text-center">
            Uploaded images are automatically resized for fast syncing across your dashboard, sidebar, and portfolio.
          </p>
        </div>

        {/* Real Photo Upload (Primary Action) */}
        <div className="space-y-2">
          <label className="block font-bold text-slate-800 flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-purple-600" />
            <span>Upload Your Real Photo</span>
          </label>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`p-4 rounded-2xl border-2 border-dashed transition-all text-center cursor-pointer flex flex-col items-center gap-2 ${
              isDragging
                ? 'border-purple-600 bg-purple-50'
                : 'border-purple-200 bg-purple-50/40 hover:border-purple-400 hover:bg-purple-50/80'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
            <div className="w-10 h-10 rounded-full bg-purple-600 text-white flex items-center justify-center shadow-sm">
              <Upload className="w-4 h-4" />
            </div>
            <div>
              <p className="font-bold text-slate-800">Click to choose a photo from your device</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Or drag &amp; drop here · JPG, PNG, WebP or GIF (max 8 MB, auto-cropped square)
              </p>
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block font-semibold text-slate-700">Or Choose a Preset Avatar</label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {PRESET_AVATARS.map((preset) => (
              <button
                key={preset.url}
                type="button"
                onClick={() => {
                  setSelectedPreview(preset.url);
                  setCustomUrl('');
                  setNotice(null);
                }}
                className={`p-1.5 rounded-xl border transition-all flex flex-col items-center gap-1 cursor-pointer ${
                  selectedPreview === preset.url
                    ? 'border-purple-600 bg-purple-50/60 ring-2 ring-purple-600/30'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <Avatar
                  src={preset.url}
                  name={preset.label}
                  className="w-10 h-10 rounded-full object-cover"
                  initialsClassName="text-[10px] font-bold"
                />
                <span className="text-[9px] text-slate-600 truncate w-full text-center">{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block font-semibold text-slate-700 flex items-center gap-1.5">
            <LinkIcon className="w-3.5 h-3.5 text-slate-500" />
            <span>Or Paste an Image URL</span>
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="https://example.com/your-photo.jpg"
              className="flex-1 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
            <button
              type="button"
              onClick={handleApplyCustomUrl}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 cursor-pointer"
            >
              Preview
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <a
            href={linkedInShareUrl}
            target="_blank"
            rel="noreferrer"
            onClick={() => setIsLinkedInShared(true)}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0A66C2] hover:bg-[#095196] shadow-sm transition-all flex items-center justify-center gap-1.5"
          >
            <Linkedin className="w-3.5 h-3.5" />
            <span>{isLinkedInShared ? 'Opening LinkedIn...' : 'Share to LinkedIn'}</span>
          </a>

          <div className="flex flex-wrap items-center justify-end gap-2">
            {currentAvatar && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                disabled={isSaving}
                className="px-3 py-2 font-semibold text-rose-600 hover:bg-rose-50 rounded-xl flex items-center gap-1 cursor-pointer"
                title="Remove custom profile photo"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaving ? 'Saving...' : 'Save Profile Photo'}</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
