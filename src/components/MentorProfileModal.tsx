import React, { useState, useEffect } from 'react';
import { api } from '../services/api.ts';
import { Modal } from './common/Modal.tsx';
import { Avatar } from './common/Avatar.tsx';
import { DEFAULT_MENTOR_AVATAR } from '../utils/assetUrl.ts';
import {
  Star,
  Award,
  Calendar,
  Clock,
  MessageSquare,
  Video,
  CheckCircle2,
  ExternalLink,
  BookOpen,
  Briefcase
} from 'lucide-react';

interface MentorProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  mentorId?: string;
  onNavigate?: (path: string) => void;
}

export const MentorProfileModal: React.FC<MentorProfileModalProps> = ({
  isOpen,
  onClose,
  mentorId,
  onNavigate,
}) => {
  const [mentorData, setMentorData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchMentor();
    }
  }, [isOpen, mentorId]);

  const fetchMentor = async () => {
    setIsLoading(true);
    try {
      const res = await api.getMentorProfile(mentorId || 'usr_mnt_01');
      setMentorData(res.mentor);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Faculty Mentor Profile"
      subtitle="Assigned Institutional Academic & Systems Guide"
      maxWidth="max-w-2xl"
    >
      {isLoading || !mentorData ? (
        <div className="py-16 text-center">
          <div className="w-8 h-8 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs text-slate-500 font-medium">Retrieving mentor dossier...</p>
        </div>
      ) : (
        <div className="space-y-6 text-xs animate-in fade-in">
          {/* Header Card */}
          <div className="p-5 rounded-3xl bg-slate-50 border border-slate-100 flex flex-col sm:flex-row items-center sm:items-start gap-4 text-center sm:text-left">
            <Avatar
              src={mentorData.avatar}
              name={mentorData.name}
              fallbackSrc={DEFAULT_MENTOR_AVATAR}
              className="w-18 h-18 rounded-2xl object-cover border-2 border-white shadow-md"
              initialsClassName="text-lg font-black"
            />
            <div className="space-y-1 flex-1">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h3 className="text-base font-extrabold text-slate-900">{mentorData.name}</h3>
                <span className="font-mono text-[10px] text-purple-700 bg-purple-100 font-bold px-2 py-0.5 rounded-md">
                  {mentorData.deplorix_id}
                </span>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-md flex items-center gap-1 ${
                    mentorData.is_online
                      ? 'text-emerald-700 bg-emerald-100'
                      : 'text-slate-600 bg-slate-200/80'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      mentorData.is_online ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                  {mentorData.is_online ? 'Online' : 'Offline'}
                </span>
              </div>
              <p className="text-xs font-semibold text-purple-700">{mentorData.title || 'Senior Systems Architect & Lead Faculty'}</p>
              <p className="text-xs text-slate-500 leading-relaxed max-w-md">{mentorData.bio || 'Seasoned full-stack architect dedicated to transforming college graduates into tier-1 engineers.'}</p>
            </div>
          </div>

          {/* Stats Bar */}
          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-100">
              <div className="flex items-center justify-center gap-1 text-amber-600 font-bold mb-0.5">
                <Star className="w-3.5 h-3.5 fill-amber-500" />
                <span className="text-base font-black">{mentorData.rating || 4.9}</span>
              </div>
              <span className="text-[10px] text-slate-500 font-semibold uppercase">Rating (48 Reviews)</span>
            </div>

            <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-100">
              <span className="text-base font-black text-purple-700 block mb-0.5">
                {mentorData.classes_taken || 36}+
              </span>
              <span className="text-[10px] text-slate-500 font-semibold uppercase">Classes Conducted</span>
            </div>

            <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-100">
              <span className="text-base font-black text-emerald-700 block mb-0.5">
                {mentorData.projects_reviewed || 84}+
              </span>
              <span className="text-[10px] text-slate-500 font-semibold uppercase">Projects Evaluated</span>
            </div>
          </div>

          {/* Experience & Areas of Expertise */}
          <div className="space-y-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-2">
                Industry Background
              </span>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center gap-3">
                <Briefcase className="w-4 h-4 text-purple-600 shrink-0" />
                <span className="font-semibold text-slate-800">{mentorData.experience || '12+ Years Industry Experience (Ex-Amazon Staff Architect)'}</span>
              </div>
            </div>

            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-2">
                Technical Expertise & Domains
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(mentorData.expertise || ['TypeScript', 'React 19', 'PostgreSQL', 'Docker', 'Distributed Systems', 'System Design']).map((skill: string, idx: number) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-xl bg-purple-50 border border-purple-100 text-purple-800 font-semibold text-[11px]"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            {/* Office Hours & Schedule */}
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-2">
                Office Hours & Mentorship Availability
              </span>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-1.5">
                <div className="flex items-center gap-2 text-slate-700 font-medium">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <span>{mentorData.availability || 'Mon - Fri · 06:00 PM - 10:00 PM IST'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700 font-medium">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Individual 1-on-1 Mentorship across assigned courses</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action CTAs */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-slate-400 text-[11px]">Direct 1-on-1 booking & doubt clearance available</span>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                onClick={() => {
                  onClose();
                  if (onNavigate) onNavigate('/student/messages');
                }}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl font-bold text-xs text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors flex items-center justify-center gap-1.5"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Message Mentor</span>
              </button>
              <button
                onClick={() => {
                  onClose();
                  if (onNavigate) onNavigate('/student/meetings');
                }}
                className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl font-bold text-xs text-white bg-purple-600 hover:bg-purple-700 transition-colors shadow-xs flex items-center justify-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Book 1-on-1 Session</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};
