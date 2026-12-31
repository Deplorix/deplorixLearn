import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { ThreeDPortfolioRenderer, ThreeDTemplateId } from '../../components/portfolio/ThreeDPortfolioRenderer.tsx';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import { Avatar } from '../../components/common/Avatar.tsx';
import { DEFAULT_STUDENT_AVATAR } from '../../utils/assetUrl.ts';
import {
  buildPublicPortfolioUrl,
  formatPublicPortfolioLabel,
  toPublicPortfolioSlug,
} from '../../utils/publicPortfolioUrl.ts';
import {
  Globe,
  Github,
  Linkedin,
  Mail,
  ArrowLeft,
  ShieldCheck,
  Copy,
  Check,
  BookOpen,
} from 'lucide-react';

interface PublicPortfolioPageProps {
  slug: string;
  onBack: () => void;
}

export const PublicPortfolioPage: React.FC<PublicPortfolioPageProps> = ({ slug, onBack }) => {
  const [data, setData] = useState<{ portfolio: any; user: any; study_plan?: any } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTemplate, setActiveTemplate] = useState<string>('3D_HOLO_SPHERE');
  const [copiedLink, setCopiedLink] = useState(false);

  const canonicalSlug = toPublicPortfolioSlug(data?.portfolio?.public_slug || slug || 'fellow');
  const liveBioUrl = buildPublicPortfolioUrl(canonicalSlug, data?.portfolio?.live_bio_url);
  const liveBioLabel = formatPublicPortfolioLabel(canonicalSlug);

  useEffect(() => {
    fetchPortfolio();
  }, [slug]);

  const fetchPortfolio = async () => {
    setIsLoading(true);
    try {
      const res = await api.getPublicPortfolio(slug);
      setData(res);
      if (res?.portfolio?.template_id) {
        setActiveTemplate(res.portfolio.template_id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleShareWhatsApp = () => {
    const studentName = data?.user?.name || 'DeploriX Learner';
    const text =
      `Check out ${studentName}'s Verified Engineering Portfolio!\n\n` +
      `${liveBioUrl}\n\n` +
      `Verified DeploriX Learn Student Showcase.`;

    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    openExternalUrl(url);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(liveBioUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  if (isLoading) {
    return (
      <LoadingProgressScreen
        fullScreen
        title="Loading Verified Portfolio"
        subtitle="Fetching live student projects & public portfolio showcase..."
      />
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-[#F3F4FA] dark:bg-slate-950 flex flex-col items-center justify-center p-4 text-center space-y-3">
        <h2 className="text-xl font-bold text-slate-800 dark:text-white">Portfolio Not Found or Private</h2>
        <button
          onClick={onBack}
          className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  const { portfolio, user, study_plan } = data;
  const is3DTemplate = ['3D_HOLO_SPHERE', '3D_ISOMETRIC_STUDIO', '3D_VOXEL_MATRIX', '3D_NEON_CYBERPUNK'].includes(
    activeTemplate
  );

  const projects = (portfolio.featured_projects || []).map((p: any) => ({
    title: p.title,
    desc: p.description || p.desc || '',
    tags: p.tags || ['Distributed Systems'],
    liveUrl: p.live_url || p.liveUrl,
    githubUrl: p.github_url || p.githubUrl,
    imageUrl: p.image_url || p.imageUrl || '',
  }));

  const avatar = portfolio.avatar_url || user?.avatar || '/assets/images/avatar_student_lead_1790700069051.jpg';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 antialiased p-3 sm:p-8 selection:bg-purple-500 selection:text-white">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Top Bar optimized for LinkedIn & Instagram In-App Browsers */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-900/90 backdrop-blur-md p-4 rounded-2xl border border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>DeploriX Learn</span>
            </button>

            <div className="flex items-center gap-2 bg-slate-950/90 border border-slate-800 px-3 py-1.5 rounded-xl">
              <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="font-mono text-[11px] text-cyan-300 truncate max-w-[230px] sm:max-w-none">
                {liveBioLabel}
              </span>
              <button
                onClick={handleCopyLink}
                className="ml-1 px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-white flex items-center gap-1 cursor-pointer"
                title="Copy Bio Link for LinkedIn or Instagram"
              >
                {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{copiedLink ? 'Copied' : 'Copy Bio URL'}</span>
              </button>
            </div>
          </div>

          {/* Theme Switcher */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 text-xs">
            <span className="text-[10px] font-mono text-slate-400 uppercase mr-1 shrink-0">View:</span>
            <button
              onClick={() => setActiveTemplate('3D_HOLO_SPHERE')}
              className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
                activeTemplate === '3D_HOLO_SPHERE'
                  ? 'bg-cyan-500 text-slate-950 shadow-md'
                  : 'bg-slate-800 text-cyan-300 hover:bg-slate-700'
              }`}
            >
              Holo-Sphere
            </button>
            <button
              onClick={() => setActiveTemplate('3D_ISOMETRIC_STUDIO')}
              className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
                activeTemplate === '3D_ISOMETRIC_STUDIO'
                  ? 'bg-emerald-500 text-slate-950 shadow-md'
                  : 'bg-slate-800 text-emerald-300 hover:bg-slate-700'
              }`}
            >
              Isometric
            </button>
            <button
              onClick={() => setActiveTemplate('3D_VOXEL_MATRIX')}
              className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
                activeTemplate === '3D_VOXEL_MATRIX'
                  ? 'bg-amber-500 text-slate-950 shadow-md'
                  : 'bg-slate-800 text-amber-300 hover:bg-slate-700'
              }`}
            >
              Voxel
            </button>
            <button
              onClick={() => setActiveTemplate('3D_NEON_CYBERPUNK')}
              className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
                activeTemplate === '3D_NEON_CYBERPUNK'
                  ? 'bg-fuchsia-500 text-slate-950 shadow-md'
                  : 'bg-slate-800 text-fuchsia-300 hover:bg-slate-700'
              }`}
            >
              Cockpit
            </button>
            <button
              onClick={() => setActiveTemplate('CLASSIC')}
              className={`px-3 py-1.5 rounded-xl font-mono text-[11px] font-bold transition-all cursor-pointer shrink-0 ${
                activeTemplate === 'CLASSIC'
                  ? 'bg-purple-600 text-white shadow-md'
                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
              }`}
            >
              Classic
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleShareWhatsApp}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all cursor-pointer"
            >
              WhatsApp Share
            </button>
            <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-bold bg-emerald-950/60 px-3 py-1.5 rounded-xl border border-emerald-500/30">
              <ShieldCheck className="w-4 h-4" />
              <span>Verified Fellow</span>
            </div>
          </div>
        </div>

        {/* Verified Study Plan & Cohort Strip */}
        {(study_plan?.course_title || study_plan?.batch_name) && (
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 text-slate-300">
              <BookOpen className="w-4 h-4 text-purple-400 shrink-0" />
              <span>
                Study Plan: <strong className="text-white">{study_plan.course_title || 'Engineering Residency'}</strong>
              </span>
              {study_plan.batch_name && (
                <span className="px-2 py-0.5 rounded-lg bg-purple-950/80 border border-purple-700/50 text-purple-300 font-semibold">
                  {study_plan.batch_name}
                </span>
              )}
            </div>
            {study_plan.college && (
              <span className="text-slate-400 font-medium">{study_plan.college}</span>
            )}
          </div>
        )}

        {/* 3D Render Viewport */}
        {is3DTemplate ? (
          <ThreeDPortfolioRenderer
            templateId={activeTemplate as ThreeDTemplateId}
            studentName={user?.name || portfolio.student_name || 'DeploriX Fellow'}
            studentSubheading={portfolio.headline || 'Full-Stack Cloud Software Engineer & DeploriX Fellow'}
            studentBio={portfolio.bio || 'Specializing in distributed systems, resilient microservices, and high-concurrency TypeScript/React architectures.'}
            studentAvatar={avatar}
            skills={portfolio.skills || []}
            projects={projects}
            certificates={portfolio.certificates || []}
            deployerSlug={canonicalSlug}
            isEditable={false}
            onShareWhatsApp={handleShareWhatsApp}
          />
        ) : (
          /* Classic Portfolio View */
          <div className="space-y-6">
            {/* Hero Card */}
            <div className="bg-slate-900 rounded-3xl p-8 sm:p-12 shadow-sm border border-slate-800 space-y-4 text-center sm:text-left flex flex-col sm:flex-row items-center gap-8">
              <Avatar
                src={avatar}
                name={user?.name || portfolio.student_name || 'Student'}
                fallbackSrc={DEFAULT_STUDENT_AVATAR}
                className="w-28 h-28 rounded-full object-cover border-4 border-purple-500/30 shadow-md shrink-0"
                initialsClassName="text-3xl font-black"
              />

              <div className="space-y-2 flex-1">
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  {user?.name || portfolio.student_name}
                </h1>
                <p className="text-sm font-semibold text-purple-400">{portfolio.headline}</p>
                <p className="text-xs text-slate-300 leading-relaxed max-w-xl">{portfolio.bio}</p>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-4 pt-2 text-xs font-semibold text-slate-400">
                  {portfolio.socials?.github && (
                    <a href={portfolio.socials.github} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-slate-200 hover:text-purple-400">
                      <Github className="w-4 h-4" /> GitHub
                    </a>
                  )}
                  {portfolio.socials?.linkedin && (
                    <a href={portfolio.socials.linkedin} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-slate-200 hover:text-purple-400">
                      <Linkedin className="w-4 h-4" /> LinkedIn
                    </a>
                  )}
                  {portfolio.contact_email && (
                    <a href={`mailto:${portfolio.contact_email}`} className="flex items-center gap-1 text-slate-200 hover:text-purple-400">
                      <Mail className="w-4 h-4" /> {portfolio.contact_email}
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Skills */}
            <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-800 space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">Core Proficiencies</h3>
              {(portfolio.skills || []).length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {(portfolio.skills || []).map((s: string) => (
                    <span key={s} className="px-3.5 py-1.5 rounded-xl bg-purple-950/60 border border-purple-800 text-purple-300 font-bold text-xs">
                      {s}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400">Skills will appear here once added from Student Profile or Portfolio Studio.</p>
              )}
            </div>

            {/* Featured Projects */}
            <div className="space-y-4">
              <h3 className="text-base font-extrabold text-white px-2">Featured Capstones</h3>
              {projects.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {projects.map((proj: any, idx: number) => (
                    <div key={idx} className="bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-800 space-y-3">
                      {proj.imageUrl ? (
                        <img src={proj.imageUrl} alt={proj.title} className="w-full h-44 object-cover rounded-2xl mb-2" />
                      ) : (
                        <div className="w-full h-36 rounded-2xl mb-2 bg-gradient-to-br from-purple-900/70 via-slate-900 to-cyan-900/60 border border-slate-700/60 flex items-center justify-center px-4 text-center">
                          <span className="font-mono text-xs font-bold text-purple-200">{proj.title}</span>
                        </div>
                      )}
                      <h4 className="text-sm font-bold text-white">{proj.title}</h4>
                      <p className="text-xs text-slate-300 leading-relaxed">{proj.desc}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {proj.tags.map((t: string) => (
                          <span key={t} className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 text-[10px] font-semibold">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-800 text-xs text-slate-400">
                  Featured capstone projects will appear here once published from Portfolio Studio.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

