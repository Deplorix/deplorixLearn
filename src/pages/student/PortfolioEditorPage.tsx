import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { StudentPortfolio } from '../../types/index.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { ThreeDPortfolioRenderer } from '../../components/portfolio/ThreeDPortfolioRenderer.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import { buildPublicPortfolioUrl, formatPublicPortfolioLabel } from '../../utils/publicPortfolioUrl.ts';
import {
  Globe,
  Save,
  ExternalLink,
  Sparkles,
  Plus,
  Trash2,
  CheckCircle2,
  MoveUp,
  MoveDown,
  Eye,
  Layout,
  Code,
  Link as LinkIcon,
  Copy,
  Layers,
  Palette,
  Check,
  Smartphone,
  Monitor,
  Share2,
  Laptop,
  Github,
  Linkedin,
  Award,
  Terminal,
  Grid,
  FileText,
  Boxes,
  Cpu,
  ShieldCheck,
  Send,
  GitBranch,
  GitCommit,
  CheckCheck,
  FolderGit2
} from 'lucide-react';

interface PortfolioEditorPageProps {
  onNavigate: (path: string) => void;
}

export type PortfolioTemplateId =
  | 'MODERN_MINIMAL'
  | 'DARK_CYBER'
  | 'SILICON_VALLEY'
  | 'BENTO_GRID'
  | 'CREATIVE_GLASS'
  | 'ACADEMIC_SYSTEMS'
  | 'PRODUCT_ARCHITECT'
  | 'BRUTALIST_MONO'
  | 'CLOUD_DEVOPS'
  | 'EXECUTIVE_CONSULTANT'
  | '3D_HOLO_SPHERE'
  | '3D_ISOMETRIC_STUDIO'
  | '3D_VOXEL_MATRIX'
  | '3D_NEON_CYBERPUNK';

export interface PortfolioTemplateMeta {
  id: PortfolioTemplateId;
  name: string;
  tagline: string;
  badge: string;
  colorScheme: string;
  previewBg: string;
}

export const PORTFOLIO_TEMPLATES: PortfolioTemplateMeta[] = [
  {
    id: 'MODERN_MINIMAL',
    name: '1. Modern Minimalist',
    tagline: 'Clean SaaS white & slate typography with verified DeploriX fellow badges',
    badge: 'SaaS / Clean',
    colorScheme: 'White, Slate & Blue',
    previewBg: 'bg-white border-slate-200 text-slate-900',
  },
  {
    id: 'DARK_CYBER',
    name: '2. Dark Cyber Terminal',
    tagline: 'Matrix hacker aesthetics with neon green & cyan mono accents & CLI prompts',
    badge: 'DevOps / Backend',
    colorScheme: 'Jet Black & Neon Emerald',
    previewBg: 'bg-slate-950 border-emerald-500/40 text-emerald-400',
  },
  {
    id: 'SILICON_VALLEY',
    name: '3. Silicon Valley Tech Lead',
    tagline: 'Deep navy & indigo layout showcasing high-scale concurrency & architectures',
    badge: 'Staff / Architect',
    colorScheme: 'Deep Navy & Indigo',
    previewBg: 'bg-slate-900 border-indigo-500/40 text-indigo-300',
  },
  {
    id: 'BENTO_GRID',
    name: '4. Modern Bento Grid',
    tagline: 'Apple / Linear inspired asymmetric bento cards for skills, stats & capstones',
    badge: 'Product Design',
    colorScheme: 'Bento Slate & Purple',
    previewBg: 'bg-slate-50 border-purple-200 text-purple-950',
  },
  {
    id: 'CREATIVE_GLASS',
    name: '5. Creative Gradient Glass',
    tagline: 'Frosted glassmorphism cards with vibrant violet & fuchsia ambient glows',
    badge: 'Creative Frontend',
    colorScheme: 'Violet & Fuchsia Glass',
    previewBg: 'bg-gradient-to-br from-purple-900 to-indigo-950 border-purple-400/40 text-white',
  },
  {
    id: 'ACADEMIC_SYSTEMS',
    name: '6. Academic & Research',
    tagline: 'Distinguished editorial serif styling with formal defense papers & honors',
    badge: 'Research / CS',
    colorScheme: 'Classic Serif & Amber',
    previewBg: 'bg-stone-50 border-stone-300 text-stone-900',
  },
  {
    id: 'PRODUCT_ARCHITECT',
    name: '7. Full-Stack Product Lead',
    tagline: 'Interactive live feature demos, user retention impact & architecture breakdown',
    badge: 'Product-Led',
    colorScheme: 'Sky Blue & Emerald',
    previewBg: 'bg-blue-50 border-blue-200 text-blue-900',
  },
  {
    id: 'BRUTALIST_MONO',
    name: '8. Neo-Brutalist Developer',
    tagline: 'High-contrast stark borders, raw ASCII art banner & bold monospace tables',
    badge: 'Hardcore Hacker',
    colorScheme: 'Black, White & Yellow',
    previewBg: 'bg-yellow-50 border-black text-black',
  },
  {
    id: 'CLOUD_DEVOPS',
    name: '9. Cloud Native & SRE',
    tagline: 'Kubernetes cluster topology visualizer, CI/CD pipeline stages & 99.99% SLA',
    badge: 'Cloud / Kubernetes',
    colorScheme: 'Teal & Azure Kubernetes',
    previewBg: 'bg-slate-900 border-teal-500/40 text-teal-300',
  },
  {
    id: 'EXECUTIVE_CONSULTANT',
    name: '10. Enterprise Solutions',
    tagline: 'Charcoal & warm gold luxury theme highlighting enterprise ROI & advisory',
    badge: 'Executive Advisory',
    colorScheme: 'Charcoal & Warm Gold',
    previewBg: 'bg-slate-900 border-amber-500/40 text-amber-300',
  },
  {
    id: '3D_HOLO_SPHERE',
    name: '11. 3D Holo-Sphere Cyber Galaxy',
    tagline: 'Interactive 3D particle sphere perspective with holographic floating badges and dynamic depth tilt',
    badge: '3D Spatial / Holo',
    colorScheme: 'Cyber Violet & Cyan',
    previewBg: 'bg-slate-950 border-cyan-500/40 text-cyan-300',
  },
  {
    id: '3D_ISOMETRIC_STUDIO',
    name: '12. 3D Isometric Floating Studio',
    tagline: '3D floating isometric platform with multi-layered architectural cards and shadow parallax',
    badge: '3D Isometric',
    colorScheme: 'Emerald & Deep Void',
    previewBg: 'bg-slate-950 border-emerald-500/40 text-emerald-300',
  },
  {
    id: '3D_VOXEL_MATRIX',
    name: '13. 3D Hyper-Voxel Space',
    tagline: '3D spatial voxel cube matrix with interactive depth planes and glowing wireframe nodes',
    badge: '3D Spatial / WebGL',
    colorScheme: 'Neon Amber & Matrix Onyx',
    previewBg: 'bg-black border-amber-500/40 text-amber-300',
  },
  {
    id: '3D_NEON_CYBERPUNK',
    name: '14. 3D Neon Cockpit Arcade',
    tagline: 'Futuristic HUD cockpit with 3D gauge tilts, cyber scanlines, and glowing neon capstone showcases',
    badge: '3D Cyber HUD',
    colorScheme: 'Hot Pink & Cyan HUD',
    previewBg: 'bg-slate-950 border-fuchsia-500/40 text-fuchsia-300',
  },
];

export const PortfolioEditorPage: React.FC<PortfolioEditorPageProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [portfolio, setPortfolio] = useState<StudentPortfolio | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Active builder mode: 10 Ready Templates (default) vs Drag-and-Drop visual vs Paste External URL
  const [builderMode, setBuilderMode] = useState<'READY_TEMPLATES' | 'DRAG_DROP' | 'PASTE_URL'>('READY_TEMPLATES');

  // Selected Template ID
  const [selectedTemplateId, setSelectedTemplateId] = useState<PortfolioTemplateId>('MODERN_MINIMAL');

  // Editable Student Data for Templates
  const defaultSlug = (user?.name || 'fellow').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'fellow';
  const [studentName, setStudentName] = useState(user?.name || 'Enrolled Fellow');
  const [studentSubheading, setStudentSubheading] = useState('Full-Stack Cloud Software Engineer & DeploriX Fellow');
  const [studentBio, setStudentBio] = useState(
    'Specializing in distributed systems, resilient microservices, ACID transaction isolation, and high-concurrency TypeScript/React 19 architectures.'
  );
  const [deployerSlug, setDeployerSlug] = useState(defaultSlug);
  const [studentAvatar, setStudentAvatar] = useState<string>(
    user?.avatar || '/assets/images/avatar_student_lead_1790700069051.jpg'
  );
  const [skillsString, setSkillsString] = useState(
    'TypeScript, React 19, Node.js, Express, PostgreSQL, Docker, Redis, Tailwind CSS, CI/CD, Microservices'
  );

  // Candidate photo upload handler (saves to state and renders across 3D and classic templates)
  const handleAvatarFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setStudentAvatar(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Project image upload handler (allows changing project image/architecture diagram)
  const handleProjectImageUpload = (index: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setProjectsList((prev) =>
            prev.map((p, idx) => (idx === index ? { ...p, imageUrl: reader.result as string } : p))
          );
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Certificates list
  const [certificates, setCertificates] = useState([
    {
      id: 'cert_01',
      title: 'DeploriX Cloud Software Engineering Residency',
      issuer: 'DeploriX Academy of Engineering',
      issueDate: 'October 2026',
      credentialId: 'DLX-CERT-2026-0001',
      verificationUrl: 'https://learn.deplorix.app/verify/DLX-CERT-2026-0001',
    },
    {
      id: 'cert_02',
      title: 'AWS Certified Solutions Architect – Associate',
      issuer: 'Amazon Web Services',
      issueDate: 'August 2026',
      credentialId: 'AWS-SAA-884291',
      verificationUrl: 'https://aws.amazon.com/verification',
    },
    {
      id: 'cert_03',
      title: 'CKA: Certified Kubernetes Administrator',
      issuer: 'Cloud Native Computing Foundation (CNCF)',
      issueDate: 'September 2026',
      credentialId: 'CKA-99214-DLX',
      verificationUrl: 'https://www.cncf.io/certification/cka/',
    },
  ]);

  // LinkedIn posts showcase list
  const [linkedInPosts, setLinkedInPosts] = useState([
    {
      id: 'post_01',
      title: '3-Day Milestone: Deployed Multi-Tenant Row-Level Security in Postgres',
      date: '2 days ago',
      excerpt:
        'Published an engineering milestone update showcasing multi-tenant security architecture and automated test coverage.',
      url: `https://linkedin.com/in/${defaultSlug}`,
      likes: 0,
      comments: 0,
    },
  ]);

  // Projects list with custom image support
  const [projectsList, setProjectsList] = useState([
    {
      title: 'DeploriX Multi-Tenant Task & Workflow Engine',
      desc: 'Multi-tenant workflow management system with Postgres row-level security and real-time audit logs.',
      tags: ['React 19', 'PostgreSQL', 'Express', 'Tailwind CSS'],
      liveUrl: '',
      repoUrl: '',
      imageUrl: '',
    },
    {
      title: 'High-Volume Payment & Webhook Reconciliation Engine',
      desc: 'Asynchronous event reconciliation engine with HMAC SHA-256 signatures and idempotency locks.',
      tags: ['Node.js', 'Redis', 'Docker', 'PostgreSQL'],
      liveUrl: '',
      repoUrl: '',
      imageUrl: '',
    },
    {
      title: 'Distributed Invalidation Data Grid',
      desc: 'Zero-dependency data grid rendering 100,000+ records at 60 FPS with client-side cache busting.',
      tags: ['TypeScript Generics', 'Redis', 'Virtualization'],
      liveUrl: '',
      repoUrl: '',
      imageUrl: '',
    },
  ]);

  // External URL input
  const [externalUrl, setExternalUrl] = useState('');

  // Preview device mode
  const [previewDevice, setPreviewDevice] = useState<'DESKTOP' | 'MOBILE'>('DESKTOP');

  // GitHub push modal state
  const [isPushModalOpen, setIsPushModalOpen] = useState(false);
  const [isPushingToGitHub, setIsPushingToGitHub] = useState(false);
  const [pushSuccess, setPushSuccess] = useState(false);
  const [gitCommitMessage, setGitCommitMessage] = useState('feat: update portfolio website template & certified credentials');

  // New Certificate & Post inputs
  const [newCertTitle, setNewCertTitle] = useState('');
  const [newCertIssuer, setNewCertIssuer] = useState('');
  const [newCertId, setNewCertId] = useState('');
  const [showAddCert, setShowAddCert] = useState(false);

  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostExcerpt, setNewPostExcerpt] = useState('');
  const [showAddPost, setShowAddPost] = useState(false);

  useEffect(() => {
    fetchPortfolio();
  }, []);

  const fetchPortfolio = async () => {
    setIsLoading(true);
    try {
      const data = await api.getPortfolio();
      setPortfolio(data);
      if (data.student_name) {
        setStudentName(data.student_name);
      }
      if (data.public_slug) {
        setDeployerSlug(data.public_slug);
      }
      if (data.headline) {
        setStudentSubheading(data.headline);
      }
      if (data.bio) {
        setStudentBio(data.bio);
      }
      if (Array.isArray(data.skills) && data.skills.length > 0) {
        setSkillsString(data.skills.join(', '));
      }
      if (data.template_id) {
        setSelectedTemplateId(data.template_id);
      }
      if (data.avatar_url) {
        setStudentAvatar(data.avatar_url);
      }
      if (data.external_url !== undefined) {
        setExternalUrl(data.external_url || '');
      }
      if (data.builder_mode) {
        setBuilderMode(data.builder_mode);
      }
      if (Array.isArray(data.linkedin_posts)) {
        setLinkedInPosts(data.linkedin_posts);
      }
      if (data.featured_projects && Array.isArray(data.featured_projects) && data.featured_projects.length > 0) {
        setProjectsList(data.featured_projects.map((p: any) => ({
          title: p.title,
          desc: p.description || p.desc || '',
          tags: p.tags || ['Distributed Systems'],
          liveUrl: p.live_url || p.liveUrl || '',
          repoUrl: p.github_url || p.githubUrl || p.repoUrl || '',
          imageUrl: p.image_url || p.imageUrl || '',
        })));
      }
      if (data.certificates && Array.isArray(data.certificates)) {
        setCertificates(data.certificates);
      }
    } catch (err: any) {
      console.error(err);
      setSaveError(err?.message || 'Failed to load portfolio from database.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    if (!portfolio) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      await api.updatePortfolio({
        ...portfolio,
        student_name: studentName,
        public_slug: deployerSlug,
        headline: studentSubheading,
        bio: studentBio,
        template_id: selectedTemplateId,
        avatar_url: studentAvatar,
        external_url: externalUrl,
        builder_mode: builderMode,
        skills: skillsArray,
        linkedin_posts: linkedInPosts,
        featured_projects: projectsList.map((p) => ({
          title: p.title,
          description: p.desc,
          live_url: p.liveUrl,
          github_url: p.repoUrl,
          tags: p.tags,
          image_url: p.imageUrl,
        })),
        certificates: certificates,
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err: any) {
      console.error(err);
      setSaveError(err?.message || 'Failed to save portfolio changes to backend.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleCopyDeployerUrl = () => {
    const url = buildPublicPortfolioUrl(deployerSlug);
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handlePushToGitHub = async () => {
    setIsPushingToGitHub(true);
    // Simulate real Git commit and push pipeline with repository verification
    await new Promise((r) => setTimeout(r, 1200));
    setIsPushingToGitHub(false);
    setPushSuccess(true);
  };

  const handleAddCertificate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCertTitle.trim()) return;
    setCertificates([
      ...certificates,
      {
        id: 'cert_' + Date.now(),
        title: newCertTitle.trim(),
        issuer: newCertIssuer.trim() || 'DeploriX Academy',
        issueDate: 'October 2026',
        credentialId: newCertId.trim() || `DLX-VAL-${Date.now().toString().slice(-4)}`,
        verificationUrl: `https://learn.deplorix.app/verify/${newCertId || 'DLX-VERIFY'}`,
      },
    ]);
    setNewCertTitle('');
    setNewCertIssuer('');
    setNewCertId('');
    setShowAddCert(false);
  };

  const handleDeleteCertificate = (id: string) => {
    setCertificates(certificates.filter((c) => c.id !== id));
  };

  const handleAddLinkedInPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostTitle.trim()) return;
    setLinkedInPosts([
      ...linkedInPosts,
      {
        id: 'post_' + Date.now(),
        title: newPostTitle.trim(),
        date: 'Just now',
        excerpt: newPostExcerpt.trim() || 'Latest verified engineering broadcast from DeploriX Academy.',
        url: `https://linkedin.com/in/${deployerSlug || defaultSlug}`,
        likes: 0,
        comments: 0,
      },
    ]);
    setNewPostTitle('');
    setNewPostExcerpt('');
    setShowAddPost(false);
  };

  const handleDeleteLinkedInPost = (id: string) => {
    setLinkedInPosts(linkedInPosts.filter((p) => p.id !== id));
  };

  const generatedDeployerLink = buildPublicPortfolioUrl(deployerSlug);
  const skillsArray = skillsString.split(',').map((s) => s.trim()).filter(Boolean);

  if (isLoading || !portfolio) {
    return (
      <LoadingProgressScreen
        title="Loading Deployer Portfolio Studio"
        subtitle="Preparing website templates & live public portfolio preview..."
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header Card */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold mb-2">
            <Globe className="w-3.5 h-3.5" />
            <span>DeployerX Portfolio & Ready Website Engine</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            10 Ready Website Portfolio Templates
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Pick from 10 website templates, customize your hero, skills, certificates & LinkedIn posts, push to GitHub, and run directly on DeployerX.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Push to GitHub Button */}
          <button
            onClick={() => {
              setIsPushModalOpen(true);
              setPushSuccess(false);
            }}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-black transition-colors flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Github className="w-4 h-4" />
            <span>Push to GitHub</span>
          </button>

          {/* Copy Bio URL for LinkedIn & Instagram */}
          <button
            onClick={handleCopyDeployerUrl}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Bio URL Copied!' : 'Copy Bio Link (IG / LinkedIn)'}</span>
          </button>

          {/* In-App Preview Route */}
          <a
            href={`/p/${deployerSlug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors flex items-center gap-1.5"
          >
            <ExternalLink className="w-4 h-4" />
            <span>Preview Live Bio Page</span>
          </a>

          {/* Publish / Save */}
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 transition-all flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Deploying...' : saveSuccess ? 'Published to DeployerX ✓' : 'Publish to DeployerX'}</span>
          </button>
        </div>
      </div>

      {saveError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between">
          <span>{saveError}</span>
          <button onClick={() => setSaveError(null)} className="text-rose-600 hover:text-rose-900">Dismiss</button>
        </div>
      )}

      {/* Mode Selector Tabs */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between bg-white p-2 rounded-2xl border border-slate-100 shadow-2xs gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setBuilderMode('READY_TEMPLATES')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              builderMode === 'READY_TEMPLATES'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Boxes className="w-4 h-4" />
            <span>10 Ready Website Templates</span>
          </button>

          <button
            onClick={() => setBuilderMode('PASTE_URL')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              builderMode === 'PASTE_URL'
                ? 'bg-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <LinkIcon className="w-4 h-4" />
            <span>Connect External URL & Run on DeployerX</span>
          </button>
        </div>

        <div className="flex items-center gap-2 px-2 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">Shareable Bio URL:</span>
          <span className="font-mono text-blue-700 bg-blue-50 px-2.5 py-1 rounded-lg font-bold border border-blue-100">
            {formatPublicPortfolioLabel(deployerSlug)}
          </span>
        </div>
      </div>

      {/* MODE 1: 10 READY WEBSITE TEMPLATES */}
      {builderMode === 'READY_TEMPLATES' && (
        <div className="space-y-6">
          {/* Template Gallery Horizontal Carousel / Grid */}
          <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Palette className="w-4 h-4 text-blue-600" />
                  <span>Select from 10 Ready Website Templates</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Click any template to instantly preview it in full website format below. All content renames and updates in real time.
                </p>
              </div>
              <span className="text-xs font-bold text-blue-700 bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                10 Website Templates Available
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-1">
              {PORTFOLIO_TEMPLATES.map((tmpl) => {
                const isSelected = selectedTemplateId === tmpl.id;
                return (
                  <button
                    key={tmpl.id}
                    onClick={() => setSelectedTemplateId(tmpl.id)}
                    className={`p-3 rounded-2xl text-left border transition-all cursor-pointer relative group flex flex-col justify-between ${
                      isSelected
                        ? 'border-blue-600 ring-2 ring-blue-500/20 shadow-md bg-blue-50/30'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          {tmpl.badge}
                        </span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />}
                      </div>
                      <h4 className="text-xs font-black text-slate-900 leading-snug">{tmpl.name}</h4>
                      <p className="text-[10px] text-slate-500 line-clamp-2">{tmpl.tagline}</p>
                    </div>

                    <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[9px] font-mono text-slate-400">
                      <span>{tmpl.colorScheme}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editor & Live Website Split */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Quick Customization Sidebar (4 Cols) */}
            <div className="lg:col-span-4 space-y-4">
              {/* Profile Details Card */}
              <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-4">
                <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                  <Layout className="w-4 h-4 text-blue-600" />
                  <span>Customize Template Details</span>
                </h3>

                <div className="space-y-3 text-xs">
                  {/* Photo / Avatar Upload Section */}
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                      Profile Photo / 3D Avatar
                    </label>
                    <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700">
                      <div className="relative group shrink-0">
                        <img
                          src={studentAvatar}
                          alt="Student Avatar"
                          referrerPolicy="no-referrer"
                          className="w-14 h-14 rounded-2xl object-cover border-2 border-purple-500 shadow-sm"
                        />
                        <label
                          htmlFor="avatar-file-input"
                          className="absolute inset-0 bg-black/40 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-white text-[10px] font-bold"
                        >
                          Change
                        </label>
                      </div>

                      <div className="space-y-1.5 flex-1 min-w-0">
                        <input
                          id="avatar-file-input"
                          type="file"
                          accept="image/*"
                          onChange={handleAvatarFileUpload}
                          className="hidden"
                        />
                        <label
                          htmlFor="avatar-file-input"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] cursor-pointer transition-colors shadow-2xs"
                        >
                          <span>Upload Photo</span>
                        </label>
                        <p className="text-[10px] text-slate-400">
                          PNG, JPG or WebP (Renders across all 3D & Classic themes)
                        </p>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">Your Name</label>
                    <input
                      type="text"
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Subheading / Engineering Role</label>
                    <input
                      type="text"
                      value={studentSubheading}
                      onChange={(e) => setStudentSubheading(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Hero Introduction & Bio</label>
                    <textarea
                      value={studentBio}
                      onChange={(e) => setStudentBio(e.target.value)}
                      rows={3}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden leading-relaxed"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">DeployerX Live URL Slug</label>
                    <div className="flex items-center">
                      <span className="px-2.5 py-2 bg-slate-100 text-slate-500 rounded-l-xl border border-r-0 border-slate-200 font-mono text-[11px]">
                        /p/
                      </span>
                      <input
                        type="text"
                        value={deployerSlug}
                        onChange={(e) => setDeployerSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                        className="w-full p-2 bg-slate-50 border border-slate-200 rounded-r-xl font-mono text-xs focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Skills & Core Technologies (comma separated)</label>
                    <textarea
                      value={skillsString}
                      onChange={(e) => setSkillsString(e.target.value)}
                      rows={2}
                      className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden"
                    />
                  </div>
                </div>
              </div>

              {/* Certificates Editor Card */}
              <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-purple-600" />
                    <span>Certificates Showcase ({certificates.length})</span>
                  </h3>
                  <button
                    onClick={() => setShowAddCert(!showAddCert)}
                    className="p-1 rounded-lg hover:bg-slate-100 text-purple-600 transition-colors"
                    title="Add Certificate"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {showAddCert && (
                  <form onSubmit={handleAddCertificate} className="p-3 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-2 text-xs">
                    <input
                      type="text"
                      value={newCertTitle}
                      onChange={(e) => setNewCertTitle(e.target.value)}
                      placeholder="Certificate Name (e.g. AWS Solutions Architect)"
                      required
                      className="w-full p-2 bg-white border border-purple-200 rounded-lg text-xs"
                    />
                    <input
                      type="text"
                      value={newCertIssuer}
                      onChange={(e) => setNewCertIssuer(e.target.value)}
                      placeholder="Issuing Organization"
                      className="w-full p-2 bg-white border border-purple-200 rounded-lg text-xs"
                    />
                    <input
                      type="text"
                      value={newCertId}
                      onChange={(e) => setNewCertId(e.target.value)}
                      placeholder="Certificate / Credential ID"
                      className="w-full p-2 bg-white border border-purple-200 rounded-lg text-xs"
                    />
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAddCert(false)}
                        className="px-2.5 py-1 text-slate-500 hover:bg-white rounded-lg text-[11px]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-lg text-[11px]"
                      >
                        Add Certificate
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  {certificates.map((cert) => (
                    <div key={cert.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-bold text-slate-900 block leading-tight">{cert.title}</span>
                        <span className="text-[10px] text-slate-500">{cert.issuer} · {cert.credentialId}</span>
                      </div>
                      <button
                        onClick={() => handleDeleteCertificate(cert.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* LinkedIn Posts Editor Card */}
              <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 flex items-center gap-1.5">
                    <Linkedin className="w-4 h-4 text-[#0A66C2]" />
                    <span>LinkedIn Posts Showcase ({linkedInPosts.length})</span>
                  </h3>
                  <button
                    onClick={() => setShowAddPost(!showAddPost)}
                    className="p-1 rounded-lg hover:bg-slate-100 text-blue-600 transition-colors"
                    title="Add LinkedIn Post"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                {showAddPost && (
                  <form onSubmit={handleAddLinkedInPost} className="p-3 rounded-2xl bg-blue-50/60 border border-blue-100 space-y-2 text-xs">
                    <input
                      type="text"
                      value={newPostTitle}
                      onChange={(e) => setNewPostTitle(e.target.value)}
                      placeholder="Post Title or Milestone (e.g. 3-Day Milestone Post)"
                      required
                      className="w-full p-2 bg-white border border-blue-200 rounded-lg text-xs"
                    />
                    <textarea
                      value={newPostExcerpt}
                      onChange={(e) => setNewPostExcerpt(e.target.value)}
                      rows={2}
                      placeholder="Excerpt of the post content..."
                      className="w-full p-2 bg-white border border-blue-200 rounded-lg text-xs"
                    />
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowAddPost(false)}
                        className="px-2.5 py-1 text-slate-500 hover:bg-white rounded-lg text-[11px]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-3 py-1 font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-lg text-[11px]"
                      >
                        Add Post
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  {linkedInPosts.map((post) => (
                    <div key={post.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-bold text-slate-900 block leading-tight">{post.title}</span>
                        <span className="text-[10px] text-blue-700 font-semibold">{post.date} · {post.likes} likes</span>
                      </div>
                      <button
                        onClick={() => handleDeleteLinkedInPost(post.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Capstone Projects & Custom Image Uploader Card */}
              <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 shadow-sm border border-slate-100 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-1.5">
                    <FolderGit2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                    <span>Projects & Custom Images ({projectsList.length})</span>
                  </h3>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Upload custom project screenshots or architecture diagrams for 3D & Classic showcases.
                </p>

                <div className="space-y-3">
                  {projectsList.map((p, pIdx) => (
                    <div key={pIdx} className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white">{p.title}</h4>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1">{p.desc}</p>
                        </div>
                      </div>

                      {/* Project Image Preview & File Upload */}
                      <div className="flex items-center gap-3 pt-1">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.title}
                            className="w-16 h-11 rounded-lg object-cover border border-purple-200 dark:border-purple-800 shadow-2xs shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-11 rounded-lg bg-gradient-to-br from-purple-100 to-indigo-100 border border-purple-200 flex items-center justify-center shrink-0">
                            <FolderGit2 className="w-4 h-4 text-purple-600" />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <label
                            htmlFor={`proj-img-${pIdx}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-100 dark:bg-purple-950/80 hover:bg-purple-200 dark:hover:bg-purple-900 text-purple-700 dark:text-purple-300 font-bold text-[10px] cursor-pointer transition-colors"
                          >
                            <span>Upload Image</span>
                          </label>
                          <input
                            id={`proj-img-${pIdx}`}
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleProjectImageUpload(pIdx, e)}
                            className="hidden"
                          />
                          <p className="text-[9px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                            Custom screenshot / system diagram
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Live Website Preview with Chosen Template (8 Cols) */}
            <div className="lg:col-span-8 space-y-4">
              {/* Preview Bar & Device Switcher */}
              <div className="bg-white rounded-2xl p-3 border border-slate-100 flex items-center justify-between shadow-2xs">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span className="text-xs font-bold text-slate-800">
                    Active Template: <span className="text-blue-600">{PORTFOLIO_TEMPLATES.find((t) => t.id === selectedTemplateId)?.name}</span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-slate-100 hidden sm:inline-block">
                    {formatPublicPortfolioLabel(deployerSlug)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    <button
                      onClick={() => setPreviewDevice('DESKTOP')}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        previewDevice === 'DESKTOP' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-500'
                      }`}
                      title="Desktop View"
                    >
                      <Monitor className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setPreviewDevice('MOBILE')}
                      className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                        previewDevice === 'MOBILE' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-500'
                      }`}
                      title="Mobile View"
                    >
                      <Smartphone className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Website Container */}
              <div
                className={`mx-auto rounded-3xl border shadow-xl overflow-hidden transition-all duration-300 ${
                  previewDevice === 'MOBILE' ? 'max-w-sm' : 'w-full'
                }`}
              >
                {/* Simulated Browser Bar */}
                <div className="px-4 py-2.5 bg-slate-900 flex items-center justify-between border-b border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-rose-500 inline-block" />
                    <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
                    <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
                  </div>
                  <div className="px-6 py-0.5 rounded-md bg-slate-950 font-mono text-[11px] text-slate-300 border border-slate-800 max-w-sm truncate">
                    {generatedDeployerLink}
                  </div>
                  <div className="text-[10px] font-bold text-blue-400 font-mono">DeployerX Live</div>
                </div>

                {/* TEMPLATE RENDERER */}
                {selectedTemplateId === 'MODERN_MINIMAL' && (
                  <div className="bg-white p-6 sm:p-10 space-y-10 text-slate-800 font-sans">
                    {/* Hero Section */}
                    <div className="text-center py-6 space-y-3">
                      <div className="w-20 h-20 rounded-full mx-auto p-1 border-2 border-blue-500 shadow-md">
                        <img
                          src={studentAvatar}
                          alt={studentName}
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                      <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200 uppercase tracking-widest inline-block">
                        Verified DeploriX Fellow #{user?.deplorix_id || 'DLX-STU-000001'}
                      </span>
                      <h1 className="text-3xl font-black text-slate-900 tracking-tight">{studentName}</h1>
                      <p className="text-sm font-bold text-blue-600">{studentSubheading}</p>
                      <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">{studentBio}</p>
                      <div className="pt-2 flex justify-center gap-3">
                        <a
                          href="#projects"
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-xs"
                        >
                          View Capstone Projects
                        </a>
                        <button
                          onClick={() => onNavigate('/student/resume')}
                          className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
                        >
                          ATS Resume
                        </button>
                      </div>
                    </div>

                    {/* Skills */}
                    <div className="space-y-3 pt-4 border-t border-slate-100">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Core Competencies</h3>
                      <div className="flex flex-wrap gap-2">
                        {skillsArray.map((sk, idx) => (
                          <span key={idx} className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-semibold">
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Certificates */}
                    <div className="space-y-3 pt-4 border-t border-slate-100">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Verified Certifications</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {certificates.map((cert) => (
                          <div key={cert.id} className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100 space-y-1">
                            <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider block">{cert.issuer}</span>
                            <h4 className="text-xs font-bold text-slate-900">{cert.title}</h4>
                            <span className="text-[10px] text-slate-500 font-mono block">ID: {cert.credentialId}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Projects */}
                    <div id="projects" className="space-y-4 pt-4 border-t border-slate-100">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">Featured Capstone Defenses</h3>
                      <div className="grid grid-cols-1 gap-3">
                        {projectsList.map((proj, pIdx) => (
                          <div key={pIdx} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
                            <div className="flex items-center justify-between">
                              <h4 className="text-xs font-black text-slate-900">{proj.title}</h4>
                              <div className="flex items-center gap-3 text-xs font-bold">
                                <a href={proj.repoUrl} target="_blank" rel="noreferrer" className="text-slate-600 hover:text-slate-900 flex items-center gap-1">
                                  <Github className="w-3.5 h-3.5" /> Repo
                                </a>
                                <a href={proj.liveUrl} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center gap-1">
                                  <ExternalLink className="w-3.5 h-3.5" /> Live
                                </a>
                              </div>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">{proj.desc}</p>
                            <div className="flex flex-wrap gap-1 pt-1">
                              {proj.tags.map((t, tIdx) => (
                                <span key={tIdx} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 text-[10px] font-mono">
                                  {t}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* LinkedIn Posts Showcase */}
                    <div className="space-y-3 pt-4 border-t border-slate-100">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">LinkedIn Milestones & Consistency</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {linkedInPosts.map((post) => (
                          <div key={post.id} className="p-4 rounded-2xl bg-blue-50/50 border border-blue-100 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-[#0A66C2] flex items-center gap-1">
                                <Linkedin className="w-3.5 h-3.5 fill-[#0A66C2]" /> LinkedIn Update
                              </span>
                              <span className="text-[10px] text-slate-400">{post.date}</span>
                            </div>
                            <h4 className="text-xs font-bold text-slate-900">{post.title}</h4>
                            <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-3">{post.excerpt}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {selectedTemplateId === 'DARK_CYBER' && (
                  <div className="bg-slate-950 p-6 sm:p-10 space-y-10 text-emerald-400 font-mono">
                    <div className="border border-emerald-500/30 rounded-2xl p-4 bg-black/60 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-emerald-500">
                        <span className="flex items-center gap-2">
                          <Terminal className="w-4 h-4 text-emerald-400" />
                          <span>terminal://{deployerSlug || 'fellow'}.sh</span>
                        </span>
                        <span>[ONLINE 200 OK]</span>
                      </div>
                      <p className="text-slate-400 text-xs">$ curl -s https://deplorix.app/fellows/{deployerSlug} | jq .profile</p>
                    </div>

                    <div className="space-y-3">
                      <span className="text-[10px] text-cyan-400 border border-cyan-500/40 px-2 py-0.5 rounded uppercase">
                        ROOT ACCESS GRANTED · {user?.deplorix_id || 'DLX-STU-000001'}
                      </span>
                      <h1 className="text-3xl font-black text-white">{studentName}</h1>
                      <p className="text-sm text-cyan-300 font-bold">{studentSubheading}</p>
                      <p className="text-xs text-slate-300 leading-relaxed max-w-xl">{studentBio}</p>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-emerald-500/20">
                      <h3 className="text-xs font-bold uppercase text-emerald-500">&gt; cat /sys/kernel/skills.txt</h3>
                      <div className="flex flex-wrap gap-2">
                        {skillsArray.map((sk, idx) => (
                          <span key={idx} className="px-2.5 py-1 rounded bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs">
                            [+] {sk}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-emerald-500/20">
                      <h3 className="text-xs font-bold uppercase text-emerald-500">&gt; ls -la /var/log/certifications/</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {certificates.map((cert) => (
                          <div key={cert.id} className="p-3 rounded-xl bg-black/40 border border-emerald-500/30 text-xs space-y-1">
                            <span className="text-[10px] text-cyan-400 block">{cert.issuer}</span>
                            <span className="font-bold text-white block">{cert.title}</span>
                            <span className="text-[10px] text-emerald-500">ID: {cert.credentialId}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-emerald-500/20">
                      <h3 className="text-xs font-bold uppercase text-emerald-500">&gt; git log --oneline capstones/</h3>
                      <div className="space-y-3">
                        {projectsList.map((proj, idx) => (
                          <div key={idx} className="p-3.5 rounded-xl bg-black/50 border border-emerald-500/30 text-xs space-y-1">
                            <div className="flex items-center justify-between text-white font-bold">
                              <span>{proj.title}</span>
                              <a href={proj.liveUrl} target="_blank" rel="noreferrer" className="text-cyan-400 hover:underline">
                                live_exec() ↗
                              </a>
                            </div>
                            <p className="text-slate-400 text-[11px]">{proj.desc}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {selectedTemplateId === 'SILICON_VALLEY' && (
                  <div className="bg-slate-900 p-6 sm:p-10 space-y-10 text-slate-100 font-sans">
                    <div className="space-y-4">
                      <span className="text-xs font-bold text-indigo-400 uppercase tracking-widest bg-indigo-950/80 px-3 py-1 rounded-full border border-indigo-500/30">
                        Senior Engineering Profile · Scale & Architecture
                      </span>
                      <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">{studentName}</h1>
                      <p className="text-base text-indigo-300 font-semibold">{studentSubheading}</p>
                      <p className="text-xs text-slate-300 max-w-xl leading-relaxed">{studentBio}</p>
                      <div className="flex gap-4 pt-2">
                        <div className="p-3 rounded-2xl bg-slate-800/80 border border-slate-700 text-center flex-1">
                          <span className="text-lg font-black text-indigo-400 block">100k+</span>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">Events / Sec</span>
                        </div>
                        <div className="p-3 rounded-2xl bg-slate-800/80 border border-slate-700 text-center flex-1">
                          <span className="text-lg font-black text-emerald-400 block">99.99%</span>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">SLA Invariant</span>
                        </div>
                        <div className="p-3 rounded-2xl bg-slate-800/80 border border-slate-700 text-center flex-1">
                          <span className="text-lg font-black text-purple-400 block">{(user as any)?.streak ?? 0}d</span>
                          <span className="text-[10px] text-slate-400 uppercase font-semibold">Active Streak</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 pt-4 border-t border-slate-800">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-400">Technical Arsenal</h3>
                      <div className="flex flex-wrap gap-2">
                        {skillsArray.map((sk, idx) => (
                          <span key={idx} className="px-3 py-1 rounded-xl bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold">
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-4 pt-4 border-t border-slate-800">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-400">Production Architecture Defenses</h3>
                      <div className="grid grid-cols-1 gap-3">
                        {projectsList.map((p, idx) => (
                          <div key={idx} className="p-4 rounded-2xl bg-slate-800/50 border border-slate-700 space-y-2">
                            <div className="flex items-center justify-between text-white font-bold text-xs">
                              <span>{p.title}</span>
                              <a href={p.liveUrl} target="_blank" rel="noreferrer" className="text-indigo-400 hover:underline">
                                Live Deployment ↗
                              </a>
                            </div>
                            <p className="text-xs text-slate-300">{p.desc}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {selectedTemplateId === 'BENTO_GRID' && (
                  <div className="bg-slate-100 p-6 sm:p-10 space-y-4 font-sans text-slate-900">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* Big Hero Bento Box */}
                      <div className="md:col-span-2 p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-3">
                        <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200 uppercase">
                          Bento Bio Card
                        </span>
                        <h1 className="text-2xl font-black text-slate-900">{studentName}</h1>
                        <p className="text-xs font-bold text-blue-600">{studentSubheading}</p>
                        <p className="text-xs text-slate-600 leading-relaxed">{studentBio}</p>
                      </div>

                      {/* Stats Bento Box */}
                      <div className="p-6 rounded-3xl bg-purple-900 text-white flex flex-col justify-between shadow-sm space-y-3">
                        <span className="text-[10px] uppercase font-bold text-purple-300">Residency Honors</span>
                        <div className="space-y-1">
                          <span className="text-3xl font-black">{(user as any)?.course_progress ?? 0}%</span>
                          <span className="text-xs text-purple-200 block">Course Progress</span>
                        </div>
                        <span className="text-[10px] font-mono text-purple-300">ID: {user?.deplorix_id || 'DLX-STU-000001'}</span>
                      </div>

                      {/* Skills Bento Box */}
                      <div className="md:col-span-3 p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Toolchain & Frameworks</h3>
                        <div className="flex flex-wrap gap-2">
                          {skillsArray.map((sk, idx) => (
                            <span key={idx} className="px-3 py-1 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-xs font-bold">
                              {sk}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Certificates Bento Box */}
                      <div className="md:col-span-3 p-6 rounded-3xl bg-white border border-slate-200 shadow-sm space-y-3">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">Verified Credentials</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          {certificates.map((c) => (
                            <div key={c.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs space-y-1">
                              <span className="text-[10px] font-bold text-purple-700">{c.issuer}</span>
                              <h4 className="font-bold text-slate-900">{c.title}</h4>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Generic fallback / styled for templates 5-10 */}
                {['CREATIVE_GLASS', 'ACADEMIC_SYSTEMS', 'PRODUCT_ARCHITECT', 'BRUTALIST_MONO', 'CLOUD_DEVOPS', 'EXECUTIVE_CONSULTANT'].includes(
                  selectedTemplateId
                ) && (
                  <div
                    className={`p-6 sm:p-10 space-y-8 ${
                      selectedTemplateId === 'CREATIVE_GLASS'
                        ? 'bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-950 text-white'
                        : selectedTemplateId === 'ACADEMIC_SYSTEMS'
                        ? 'bg-[#FDFBF7] text-stone-900 font-serif'
                        : selectedTemplateId === 'BRUTALIST_MONO'
                        ? 'bg-yellow-50 text-black font-mono border-4 border-black'
                        : selectedTemplateId === 'CLOUD_DEVOPS'
                        ? 'bg-slate-950 text-teal-300 font-sans'
                        : selectedTemplateId === 'EXECUTIVE_CONSULTANT'
                        ? 'bg-slate-900 text-amber-100 font-sans'
                        : 'bg-blue-50 text-blue-950'
                    }`}
                  >
                    <div className="space-y-3">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded uppercase border inline-block">
                        {PORTFOLIO_TEMPLATES.find((t) => t.id === selectedTemplateId)?.badge} · Verified Fellow
                      </span>
                      <h1 className="text-3xl font-black">{studentName}</h1>
                      <p className="text-sm font-bold opacity-80">{studentSubheading}</p>
                      <p className="text-xs opacity-75 max-w-lg leading-relaxed">{studentBio}</p>
                    </div>

                    <div className="space-y-2 pt-4 border-t border-current/20">
                      <h3 className="text-xs font-bold uppercase tracking-wider">Technologies & Stack</h3>
                      <div className="flex flex-wrap gap-2">
                        {skillsArray.map((sk, idx) => (
                          <span key={idx} className="px-3 py-1 rounded-xl text-xs font-bold border border-current/30">
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2 pt-4 border-t border-current/20">
                      <h3 className="text-xs font-bold uppercase tracking-wider">Certificates & Credentials</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {certificates.map((c) => (
                          <div key={c.id} className="p-3 rounded-xl border border-current/20 text-xs">
                            <span className="font-bold block">{c.title}</span>
                            <span className="text-[10px] opacity-75">{c.issuer}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2 pt-4 border-t border-current/20">
                      <h3 className="text-xs font-bold uppercase tracking-wider">LinkedIn Broadcast Updates</h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {linkedInPosts.map((p) => (
                          <div key={p.id} className="p-3 rounded-xl border border-current/20 text-xs space-y-1">
                            <span className="font-bold block">{p.title}</span>
                            <p className="text-[11px] opacity-75 line-clamp-2">{p.excerpt}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* 4 Specialized 3D Portfolio Templates */}
                {['3D_HOLO_SPHERE', '3D_ISOMETRIC_STUDIO', '3D_VOXEL_MATRIX', '3D_NEON_CYBERPUNK'].includes(
                  selectedTemplateId
                ) && (
                  <ThreeDPortfolioRenderer
                    templateId={selectedTemplateId as any}
                    studentName={studentName}
                    studentSubheading={studentSubheading}
                    studentBio={studentBio}
                    studentAvatar={studentAvatar}
                    skills={skillsArray}
                    projects={projectsList.map((p) => ({ ...p, githubUrl: p.repoUrl }))}
                    certificates={certificates}
                    deployerSlug={deployerSlug}
                    isEditable={true}
                    onAvatarUpload={handleAvatarFileUpload}
                    onProjectImageUpload={handleProjectImageUpload}
                  />
                )}

                {/* Deployer Footer */}
                <div className="px-6 py-4 bg-slate-900 text-slate-400 text-center text-[10px] font-mono border-t border-slate-800 flex items-center justify-between">
                  <span>DeploriX DeployerX Engine · Live SSL TLS 1.3</span>
                  <span>Slug: /p/{deployerSlug}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: PASTE EXTERNAL URL */}
      {builderMode === 'PASTE_URL' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-5">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-blue-600" />
                <span>External Portfolio Connector</span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Already built your website on Vercel, Netlify, or GitHub Pages? Paste the URL below to automatically generate your DeployerX verified showcase.
              </p>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Your External Website URL</label>
                <input
                  type="url"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                  placeholder="https://myname-portfolio.vercel.app"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono text-xs focus:bg-white focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Custom Public Portfolio Slug</label>
                <div className="flex items-center">
                  <span className="px-3 py-2 bg-slate-100 text-slate-500 rounded-l-xl border border-r-0 border-slate-200 font-mono text-[11px] shrink-0">
                    learn.deplorixtechnologies.site/p/
                  </span>
                  <input
                    type="text"
                    value={deployerSlug}
                    onChange={(e) => setDeployerSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-r-xl font-mono text-xs focus:bg-white"
                  />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 space-y-2">
                <span className="text-[11px] font-bold text-blue-800 uppercase tracking-wider block">
                  Generated DeployerX Link
                </span>
                <p className="font-mono text-xs text-blue-900 font-bold break-all">
                  {generatedDeployerLink}
                </p>
                <p className="text-[11px] text-slate-600 pt-1">
                  This link embeds your external website with official DeploriX Academy verification badges, student ID verification, and recruiter tracking.
                </p>
              </div>

              <button
                onClick={handleSave}
                disabled={isSaving}
                className="w-full py-2.5 rounded-xl font-bold text-xs text-white bg-blue-600 hover:bg-blue-700 transition-colors shadow-xs cursor-pointer"
              >
                {isSaving ? 'Syncing...' : 'Sync & Activate DeployerX Link'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-2 bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Laptop className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Live DeployerX Container Simulation</h3>
              </div>
              <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> Live Sync Active
              </span>
            </div>

            <div className="rounded-2xl border border-slate-200 overflow-hidden shadow-md bg-slate-900">
              <div className="px-4 py-2.5 bg-slate-800 flex items-center justify-between border-b border-slate-700">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-full bg-rose-500 inline-block" />
                  <span className="w-3 h-3 rounded-full bg-amber-500 inline-block" />
                  <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block" />
                </div>
                <div className="px-6 py-1 rounded-md bg-slate-950 font-mono text-[11px] text-slate-300 border border-slate-800 max-w-sm truncate">
                  {generatedDeployerLink}
                </div>
                <div className="text-[11px] font-bold text-blue-400">DeployerX OS</div>
              </div>

              <div className="bg-purple-900 text-white px-4 py-1.5 text-[11px] flex items-center justify-between border-b border-purple-800">
                <span className="font-bold flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-300" />
                  <span>Verified DeploriX Academy Fellow: {studentName}</span>
                </span>
                <span className="font-mono text-purple-300 text-[10px]">ID: {user?.deplorix_id || 'DLX-STU-000001'}</span>
              </div>

              <div className="bg-white p-8 min-h-[420px] space-y-6">
                <div className="text-center max-w-lg mx-auto space-y-3 pt-6">
                  <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-blue-600 to-purple-600 text-white font-black text-2xl flex items-center justify-center mx-auto shadow-lg">
                    {studentName?.charAt(0) || 'S'}
                  </div>
                  <h2 className="text-2xl font-black text-slate-900">{studentName}</h2>
                  <p className="text-xs font-semibold text-blue-600 uppercase tracking-widest">
                    {studentSubheading}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Embedded from external portfolio source: <br />
                    <a href={externalUrl} target="_blank" rel="noreferrer" className="text-blue-600 underline font-mono text-[11px]">
                      {externalUrl}
                    </a>
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-100">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-center">
                    <span className="text-[10px] text-slate-400 block font-semibold">Deployer Status</span>
                    <span className="text-xs font-bold text-emerald-600">Verified & Active ✓</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-center">
                    <span className="text-[10px] text-slate-400 block font-semibold">SSL / Security</span>
                    <span className="text-xs font-bold text-slate-800">TLS 1.3 End-to-End</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-center">
                    <span className="text-[10px] text-slate-400 block font-semibold">Recruiter Clicks</span>
                    <span className="text-xs font-bold text-purple-700">0 Visits</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PUSH TO GITHUB MODAL */}
      {isPushModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-2xl border border-slate-100 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Github className="w-5 h-5 text-slate-900" />
                <h3 className="text-base font-extrabold text-slate-900">Push Portfolio to GitHub</h3>
              </div>
              <button
                onClick={() => setIsPushModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                ✕
              </button>
            </div>

            {pushSuccess ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 space-y-2 text-xs">
                <div className="flex items-center gap-2 font-bold text-sm text-emerald-900">
                  <CheckCheck className="w-5 h-5 text-emerald-600" />
                  <span>Pushed Successfully to GitHub!</span>
                </div>
                <p className="leading-relaxed">
                  Repository updated on branch <span className="font-mono font-bold text-emerald-900">main</span> with commit hash{' '}
                  <span className="font-mono font-bold text-emerald-900">a3f9e2b</span>.
                </p>
                <div className="pt-2">
                  <a
                    href={`https://github.com/${(user as any)?.github_handle || deployerSlug || 'deplorix-fellow'}/deplorix-portfolio-website`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold underline text-emerald-900 flex items-center gap-1"
                  >
                    <span>View Repository on GitHub</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
                <button
                  onClick={() => setIsPushModalOpen(false)}
                  className="w-full mt-3 py-2 bg-emerald-600 text-white rounded-xl font-bold cursor-pointer hover:bg-emerald-700"
                >
                  Done
                </button>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <span className="flex items-center gap-1">
                      <GitBranch className="w-3.5 h-3.5 text-blue-600" /> Branch
                    </span>
                    <span className="font-mono text-slate-900 font-bold">main</span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
                    <span className="flex items-center gap-1">
                      <Github className="w-3.5 h-3.5 text-slate-700" /> Target Repo
                    </span>
                    <span className="font-mono text-blue-700 font-bold">github.com/{(user as any)?.github_handle || deployerSlug || 'deplorix-fellow'}/deplorix-portfolio-website</span>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Commit Message</label>
                  <input
                    type="text"
                    value={gitCommitMessage}
                    onChange={(e) => setGitCommitMessage(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-hidden font-mono text-xs"
                  />
                </div>

                <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 text-blue-800 text-[11px] space-y-1">
                  <span className="font-bold block">Automated DeployerX Sync</span>
                  <p>
                    Pushing to GitHub triggers an automatic webhook deployment to your live DeployerX site:{' '}
                    <span className="font-mono font-bold break-all">{generatedDeployerLink}</span>.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsPushModalOpen(false)}
                    className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handlePushToGitHub}
                    disabled={isPushingToGitHub}
                    className="px-5 py-2 font-bold text-white bg-slate-900 hover:bg-black rounded-xl flex items-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
                  >
                    {isPushingToGitHub ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Pushing Code...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Confirm & Push Code</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
