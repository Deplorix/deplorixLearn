import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { ThreeDPortfolioRenderer, ThreeDTemplateId } from '../../components/portfolio/ThreeDPortfolioRenderer.tsx';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import { Avatar } from '../../components/common/Avatar.tsx';
import { DEFAULT_STUDENT_AVATAR, normalizeExternalUrl } from '../../utils/assetUrl.ts';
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
  Code,
  FileText,
  ExternalLink,
  GraduationCap,
  Building,
  Award,
  Flame,
  TrendingUp,
  Zap,
  CheckCircle2,
  FolderGit2,
} from 'lucide-react';

interface PublicPortfolioPageProps {
  slug: string;
  onBack: () => void;
}

export const PublicPortfolioPage: React.FC<PublicPortfolioPageProps> = ({ slug, onBack }) => {
  const [data, setData] = useState<{
    portfolio: any;
    user: any;
    study_plan?: any;
    social_links?: any;
    stats?: any;
    badges?: string[];
    certificates?: any[];
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTemplate, setActiveTemplate] = useState<string>('CLASSIC');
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

  const { portfolio, user, study_plan, social_links, stats, badges = [], certificates: topCertificates } = data;
  const is3DTemplate = ['3D_HOLO_SPHERE', '3D_ISOMETRIC_STUDIO', '3D_VOXEL_MATRIX', '3D_NEON_CYBERPUNK'].includes(
    activeTemplate
  );

  const projects = (portfolio.featured_projects || []).map((p: any) => ({
    title: p.title,
    desc: p.description || p.desc || '',
    tags: p.tags || ['DeploriX Project'],
    liveUrl: normalizeExternalUrl(p.live_url || p.liveUrl),
    githubUrl: normalizeExternalUrl(p.github_url || p.githubUrl),
    imageUrl: p.image_url || p.imageUrl || '',
  }));

  const allCertificates = Array.isArray(topCertificates) ? topCertificates : (portfolio.certificates || []);
  const linkedinUrl = normalizeExternalUrl(social_links?.linkedin || portfolio.socials?.linkedin);
  const githubUrl = normalizeExternalUrl(social_links?.github || portfolio.socials?.github);
  const leetcodeUrl = normalizeExternalUrl(social_links?.leetcode || portfolio.socials?.leetcode);
  const leetcodeHandle = social_links?.leetcode_handle || '';
  const resumeUrl = normalizeExternalUrl(social_links?.resume);
  const websiteUrl = normalizeExternalUrl(social_links?.website || portfolio.external_url || portfolio.socials?.website);
  const twitterUrl = normalizeExternalUrl(social_links?.twitter || portfolio.socials?.twitter);
  const contactEmail = social_links?.email || portfolio.contact_email || '';
  const avatar = portfolio.avatar_url || user?.avatar || DEFAULT_STUDENT_AVATAR;
  const displayName = user?.name || portfolio.student_name || 'DeploriX Fellow';

  const profileLinks = [
    linkedinUrl && { label: 'LinkedIn', href: linkedinUrl, icon: Linkedin, cls: 'bg-[#0A66C2] hover:bg-[#0958a8] text-white border-[#0A66C2]/50' },
    githubUrl && { label: 'GitHub', href: githubUrl, icon: Github, cls: 'bg-slate-800 hover:bg-slate-700 text-white border-slate-600' },
    leetcodeUrl && { label: leetcodeHandle ? `LeetCode (@${leetcodeHandle})` : 'LeetCode', href: leetcodeUrl, icon: Code, cls: 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/40' },
    websiteUrl && { label: 'Website', href: websiteUrl, icon: Globe, cls: 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40' },
    resumeUrl && { label: 'Resume PDF', href: resumeUrl, icon: FileText, cls: 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border-rose-500/40' },
    twitterUrl && { label: 'X / Twitter', href: twitterUrl, icon: Globe, cls: 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border-sky-500/40' },
    contactEmail && { label: contactEmail, href: `mailto:${contactEmail}`, icon: Mail, cls: 'bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border-purple-500/40', isMail: true },
  ].filter(Boolean) as Array<{ label: string; href: string; icon: any; cls: string; isMail?: boolean }>;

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

        {/* Verified Profile Header, External Links & Stats (Always Visible Above All Views) */}
        <div className="bg-slate-900/95 rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-800 space-y-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 text-center sm:text-left">
            <Avatar
              src={avatar}
              name={displayName}
              fallbackSrc={DEFAULT_STUDENT_AVATAR}
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl object-cover border-4 border-purple-500/30 shadow-lg shrink-0"
              initialsClassName="text-3xl font-black"
            />
            <div className="space-y-2 flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                  {displayName}
                </h1>
                {user?.deplorix_id && (
                  <span className="px-2.5 py-0.5 rounded-full bg-purple-950/90 text-purple-300 border border-purple-700/60 font-mono text-[11px] font-bold">
                    {user.deplorix_id}
                  </span>
                )}
              </div>
              <p className="text-sm font-semibold text-purple-400">{portfolio.headline}</p>
              {portfolio.bio && (
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-3xl">{portfolio.bio}</p>
              )}

              {/* Academic & Cohort Metadata */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1.5 pt-1 text-xs text-slate-400">
                {study_plan?.college && (
                  <span className="inline-flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-slate-500" />
                    <span>{study_plan.college}</span>
                  </span>
                )}
                {study_plan?.degree && (
                  <span className="inline-flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-slate-500" />
                    <span>
                      {study_plan.degree}
                      {study_plan?.year ? ` (${study_plan.year})` : ''}
                    </span>
                  </span>
                )}
                {study_plan?.course_title && (
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-purple-400" />
                    <span className="text-slate-200 font-medium">{study_plan.course_title}</span>
                  </span>
                )}
                {study_plan?.batch_code && (
                  <span className="px-2 py-0.5 rounded-lg bg-slate-800 border border-slate-700 text-purple-300 font-mono text-[10px] font-bold">
                    {study_plan.batch_code}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* All Connected Social, Profile & Contact Links */}
          {profileLinks.length > 0 && (
            <div className="pt-4 border-t border-slate-800/80 space-y-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Connected Profiles &amp; Direct Links
              </span>
              <div className="flex flex-wrap gap-2.5">
                {profileLinks.map((lnk) => {
                  const Icon = lnk.icon;
                  return (
                    <a
                      key={`${lnk.label}-${lnk.href}`}
                      href={lnk.href}
                      target={lnk.isMail ? undefined : '_blank'}
                      rel={lnk.isMail ? undefined : 'noopener noreferrer'}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition-all ${lnk.cls}`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate max-w-[240px]">{lnk.label}</span>
                      {!lnk.isMail && <ExternalLink className="w-3 h-3 opacity-80 shrink-0" />}
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {/* Verified Academy Progress Stats */}
          {stats && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-2">
              <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1 text-purple-400 font-black text-base tabular-nums">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{stats.course_progress ?? 0}%</span>
                </div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Course Progress</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1 text-amber-400 font-black text-base tabular-nums">
                  <Zap className="w-3.5 h-3.5" />
                  <span>{stats.xp ?? 0}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Total XP</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1 text-orange-400 font-black text-base tabular-nums">
                  <Flame className="w-3.5 h-3.5" />
                  <span>{stats.streak ?? 0}d</span>
                </div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Day Streak</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1 text-emerald-400 font-black text-base tabular-nums">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{stats.completed_lessons ?? 0}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Lessons Done</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1 text-cyan-400 font-black text-base tabular-nums">
                  <FolderGit2 className="w-3.5 h-3.5" />
                  <span>{stats.projects_count ?? 0}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Projects</span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 text-center">
                <div className="flex items-center justify-center gap-1 text-fuchsia-400 font-black text-base tabular-nums">
                  <Award className="w-3.5 h-3.5" />
                  <span>{stats.certificates_count ?? 0}</span>
                </div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase">Certificates</span>
              </div>
            </div>
          )}
        </div>

        {/* 3D Render Viewport */}
        {is3DTemplate ? (
          <ThreeDPortfolioRenderer
            templateId={activeTemplate as ThreeDTemplateId}
            studentName={displayName}
            studentSubheading={portfolio.headline || 'DeploriX Fellow'}
            studentBio={portfolio.bio || ''}
            studentAvatar={avatar}
            skills={portfolio.skills || []}
            projects={projects}
            certificates={allCertificates}
            deployerSlug={canonicalSlug}
            isEditable={false}
            onShareWhatsApp={handleShareWhatsApp}
          />
        ) : (
          /* Classic Portfolio View */
          <div className="space-y-6">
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
                      {(proj.githubUrl || proj.liveUrl) && (
                        <div className="flex flex-wrap gap-2 pt-2">
                          {proj.githubUrl && (
                            <a
                              href={proj.githubUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold"
                            >
                              <Github className="w-3.5 h-3.5" />
                              <span>Source Code</span>
                            </a>
                          )}
                          {proj.liveUrl && (
                            <a
                              href={proj.liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-bold"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Live Demo</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-800 text-xs text-slate-400">
                  Featured capstone projects will appear here once published from Portfolio Studio.
                </div>
              )}
            </div>

            {/* Verified Certificates & Badges */}
            {(allCertificates.length > 0 || badges.length > 0) && (
              <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                  Verified Credentials &amp; Badges
                </h3>
                {badges.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {badges.map((b: string) => (
                      <span
                        key={b}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-950/60 border border-amber-700/50 text-amber-300 text-xs font-bold"
                      >
                        <Award className="w-3.5 h-3.5" />
                        <span>{b}</span>
                      </span>
                    ))}
                  </div>
                )}
                {allCertificates.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {allCertificates.map((cert: any, idx: number) => (
                      <div key={cert.id || idx} className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-1">
                        <div className="text-sm font-bold text-white">{cert.title}</div>
                        <div className="text-xs text-purple-300">{cert.issuer}</div>
                        {(cert.certificate_id || cert.issue_date) && (
                          <div className="text-[11px] font-mono text-slate-400">
                            {[cert.certificate_id, cert.issue_date].filter(Boolean).join(' · ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

