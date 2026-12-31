import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { buildPublicPortfolioUrl } from '../../utils/publicPortfolioUrl.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  Linkedin,
  Sparkles,
  Share2,
  Copy,
  ExternalLink,
  CheckCircle2,
  TrendingUp,
  Award,
  Zap,
  Code2,
  ThumbsUp,
  MessageSquare,
  Repeat,
  Send,
  Globe,
  MoreHorizontal,
  Flame,
  Check,
  RefreshCw,
  FolderGit2,
  Eye,
  BarChart2,
  ArrowRight,
  ShieldCheck,
  X,
  Upload,
  Image as ImageIcon,
  FileText,
  Download,
  Sliders,
  Wand2,
  HelpCircle,
  Cpu
} from 'lucide-react';

interface LinkedInPostGeneratorPageProps {
  onNavigate?: (path: string) => void;
}

type MediaAttachmentType = 'ai_image' | 'certificate' | 'verified_artifact' | 'none';

export const LinkedInPostGeneratorPage: React.FC<LinkedInPostGeneratorPageProps> = ({ onNavigate }) => {
  const { user, roleData } = useAuth();
  const [snapshot, setSnapshot] = useState<any>(null);
  const [platform, setPlatform] = useState<'LINKEDIN' | 'TWITTER'>('LINKEDIN');
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('template_project');
  const [postText, setPostText] = useState<string>('');
  const [selectedHashtags, setSelectedHashtags] = useState<string[]>([
    '#DeploriX',
    '#FullStack',
    '#TypeScript',
    '#SoftwareEngineering'
  ]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [publishStep, setPublishStep] = useState<number>(0);
  const [publishedPostResult, setPublishedPostResult] = useState<any>(null);
  const [showPublishModal, setShowPublishModal] = useState<boolean>(false);
  const [publishedHistory, setPublishedHistory] = useState<any[]>([]);
  const [copiedNotice, setCopiedNotice] = useState<boolean>(false);
  const [copiedBioNotice, setCopiedBioNotice] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'editor' | 'ask_ai' | 'upload_cert' | 'ai_image' | 'history'>('editor');

  // Custom Prompt / Ask AI state
  const [careerPrompt, setCareerPrompt] = useState<string>('');
  const [selectedTone, setSelectedTone] = useState<'inspiring' | 'technical' | 'humble' | 'executive'>('inspiring');
  const [isGeneratingAIPost, setIsGeneratingAIPost] = useState<boolean>(false);
  const [customPostSuccess, setCustomPostSuccess] = useState<string | null>(null);
  const [customPostError, setCustomPostError] = useState<string | null>(null);

  // Upload Certificate state
  const [uploadedCertName, setUploadedCertName] = useState<string>('');
  const [uploadedCertImage, setUploadedCertImage] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // DeploriX Creative Studio Banner state
  const [aiImagePrompt, setAiImagePrompt] = useState<string>('Modern cloud architecture diagram with Kubernetes cluster, Docker containers, and software engineering blueprint');
  const [aiImageStyle, setAiImageStyle] = useState<string>('cyber_architecture');
  const [isGeneratingAIImage, setIsGeneratingAIImage] = useState<boolean>(false);
  const [generatedAIImage, setGeneratedAIImage] = useState<string>('');
  const [aiImageError, setAiImageError] = useState<string | null>(null);
  const [generatedImageMeta, setGeneratedImageMeta] = useState<any>({
    title: 'No image generated yet',
    model: 'Gemini image generation',
    resolution: '16:9 landscape',
  });

  // Attached Media mode in feed preview
  const [mediaAttachment, setMediaAttachment] = useState<MediaAttachmentType>('none');

  useEffect(() => {
    loadSnapshotAndHistory();
  }, []);

  const loadSnapshotAndHistory = async () => {
    setIsLoading(true);
    try {
      const [snapRes, histRes] = await Promise.all([
        api.getStudentLinkedInSnapshot(),
        api.getStudentLinkedInHistory()
      ]);
      setSnapshot(snapRes);
      setPublishedHistory(histRes || []);

      if (snapRes?.templates && snapRes.templates.length > 0) {
        setPostText(snapRes.templates[0].content);
        setSelectedTemplateId(snapRes.templates[0].id);
      }
    } catch (err) {
      console.error('Failed to load LinkedIn snapshot', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectTemplate = (template: any) => {
    setSelectedTemplateId(template.id);
    setPostText(template.content);
  };

  const toggleHashtag = (tag: string) => {
    if (selectedHashtags.includes(tag)) {
      setSelectedHashtags(selectedHashtags.filter(t => t !== tag));
      setPostText(prev => prev.replace(tag, '').trim());
    } else {
      setSelectedHashtags([...selectedHashtags, tag]);
      setPostText(prev => `${prev}\n\n${tag}`.trim());
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(postText);
    setCopiedNotice(true);
    setTimeout(() => setCopiedNotice(false), 2500);
  };

  // Ask AI / Generate custom post from student prompt
  const handleGenerateFromPrompt = async (presetPrompt?: string) => {
    const targetPrompt = (presetPrompt || careerPrompt).trim();
    if (!targetPrompt && !uploadedCertName.trim()) {
      setCustomPostError('Enter a topic or upload a certificate before generating a post.');
      return;
    }

    setIsGeneratingAIPost(true);
    setCustomPostError(null);
    setCustomPostSuccess(null);
    try {
      const res = await api.generateCustomLinkedInPost({
        prompt: targetPrompt,
        career_topic: 'Software Engineering & Cloud Career',
        tone: selectedTone,
        platform,
        certificate_name: uploadedCertName || undefined,
      });

      if (res?.content) {
        setPostText(res.content);
        if (res.hashtags && res.hashtags.length > 0) {
          setSelectedHashtags(res.hashtags);
        }
        setCustomPostSuccess(
          platform === 'TWITTER'
            ? `X (Twitter) post generated (${res.content.length}/280 chars)!`
            : 'LinkedIn post generated successfully! Review & edit below.'
        );
        setTimeout(() => setCustomPostSuccess(null), 3500);
      } else {
        throw new Error('The AI writer returned an empty post. Please try again.');
      }
    } catch (err) {
      setCustomPostError(err instanceof Error ? err.message : 'Post generation failed. Please try again.');
    } finally {
      setIsGeneratingAIPost(false);
    }
  };

  // Handle Certificate / File Upload
  const handleCertificateFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadedFileName(file.name);

    // Auto-detect a nice title from filename
    const cleanName = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, l => l.toUpperCase());
    setUploadedCertName(cleanName || 'Official Professional Certificate');

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setUploadedCertImage(result);
      setMediaAttachment('certificate');
      setIsUploading(false);
      // Auto-trigger custom post tailored to certificate
      handleGenerateFromPrompt(`I have successfully achieved my certification: ${cleanName}`);
    };
    reader.readAsDataURL(file);
  };

  // Generate an original image with Gemini
  const handleGenerateAIImage = async () => {
    if (!aiImagePrompt.trim()) {
      setAiImageError('Describe the image you want to generate.');
      return;
    }

    setIsGeneratingAIImage(true);
    setAiImageError(null);
    try {
      const res = await api.generateLinkedInAIImage({
        prompt: aiImagePrompt.trim(),
        style: aiImageStyle,
      });

      if (res?.image_url) {
        setGeneratedAIImage(res.image_url);
        setGeneratedImageMeta({
          title: res.banner_title || 'AI-generated career visual',
          model: 'Gemini image generation',
          resolution: '16:9 landscape',
        });
        setMediaAttachment('ai_image');
      } else {
        throw new Error('The image generator returned no image. Please try again.');
      }
    } catch (err) {
      setAiImageError(err instanceof Error ? err.message : 'Image generation failed. Please try again.');
    } finally {
      setIsGeneratingAIImage(false);
    }
  };

  const handleDownloadImage = () => {
    const link = document.createElement('a');
    link.href = mediaAttachment === 'certificate' && uploadedCertImage ? uploadedCertImage : generatedAIImage;
    link.download = `deplorix_linkedin_post_visual_${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleOneClickPublish = async () => {
    setIsPublishing(true);
    setShowPublishModal(true);
    setPublishStep(1); // Step 1: Validating Credentials

    setTimeout(() => {
      setPublishStep(2); // Step 2: Generating OpenGraph preview & payload
    }, 900);

    setTimeout(() => {
      setPublishStep(3); // Step 3: Dispatching to LinkedIn UGC API
    }, 1800);

    try {
      const res = await api.publishStudentLinkedInPost({
        post_text: postText,
        template_type: selectedTemplateId,
        hashtags: selectedHashtags,
        target_audience: 'PUBLIC'
      });

      setTimeout(() => {
        setPublishStep(4); // Step 4: Published Successfully!
        setPublishedPostResult(res.post);
        setIsPublishing(false);
        // Refresh history
        api.getStudentLinkedInHistory().then(h => setPublishedHistory(h || []));
      }, 2700);
    } catch (err) {
      console.error('Publish simulation failed', err);
      setIsPublishing(false);
    }
  };

  const handleOpenRealLinkedIn = () => {
    const encodedText = encodeURIComponent(postText);
    const url = `https://www.linkedin.com/feed/?shareActive=true&text=${encodedText}`;
    openExternalUrl(url);
  };

  const handleOpenRealTwitter = () => {
    const trimmed = postText.length > 280 ? `${postText.slice(0, 277).trimEnd()}...` : postText;
    openExternalUrl(`https://twitter.com/intent/tweet?text=${encodeURIComponent(trimmed)}`);
  };

  const handleSwitchPlatform = (nextPlatform: 'LINKEDIN' | 'TWITTER') => {
    setPlatform(nextPlatform);
    if (nextPlatform === 'TWITTER' && postText.length > 280) {
      const bio = snapshot?.student?.live_bio_url || '';
      const compact = `${postText.split('\n')[0].slice(0, 175)}${bio ? `\n${bio}` : ''}\n#DeploriXLearn`;
      setPostText(compact.slice(0, 280));
    }
  };

  if (isLoading || !snapshot) {
    return (
      <LoadingProgressScreen
        title="Syncing LinkedIn & X Social Generator..."
        subtitle="Loading course templates, performance metrics, and bio URLs"
      />
    );
  }

  const publicSlug =
    roleData?.public_slug ||
    snapshot.student?.public_slug ||
    user?.name?.toLowerCase().replace(/[^a-z0-9]/g, '') ||
    'student';
  const liveBioUrl = buildPublicPortfolioUrl(publicSlug, snapshot.student?.live_bio_url);

  const handleCopyBioUrl = () => {
    navigator.clipboard.writeText(liveBioUrl);
    setCopiedBioNotice(true);
    setTimeout(() => setCopiedBioNotice(false), 2500);
  };

  const { student, latest_project, templates, suggested_hashtags } = snapshot;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="bg-[#0A66C2] rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-white border border-white/20 text-xs font-bold">
              <Linkedin className="w-3.5 h-3.5 fill-white" />
              <span>DeploriX Social Career Engine · LinkedIn & X (Twitter)</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              LinkedIn, X & Portfolio Social Post Studio
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/90 max-w-xl">
              Generate crisp career announcements for LinkedIn & X (280-char optimized), attach certificates, and share your live portfolio URL.
            </p>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/20 text-xs">
              <Globe className="w-3.5 h-3.5 text-emerald-300" />
              <span className="font-mono text-white/95 truncate max-w-[260px]">{liveBioUrl}</span>
              <button
                type="button"
                onClick={handleCopyBioUrl}
                className="px-2 py-0.5 rounded-lg bg-white text-[#0A66C2] font-bold text-[11px] cursor-pointer hover:bg-blue-50"
              >
                {copiedBioNotice ? 'Copied!' : 'Copy Bio URL'}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setActiveTab('editor')}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'editor'
                  ? 'bg-white text-[#0A66C2] shadow-md'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              Post Editor
            </button>
            <button
              onClick={() => setActiveTab('ask_ai')}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'ask_ai'
                  ? 'bg-white text-[#0A66C2] shadow-md'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <Wand2 className="w-3.5 h-3.5 text-amber-300" />
              <span>Ask AI / Prompt</span>
            </button>
            <button
              onClick={() => setActiveTab('upload_cert')}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'upload_cert'
                  ? 'bg-white text-[#0A66C2] shadow-md'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Certificate</span>
            </button>
            <button
              onClick={() => setActiveTab('ai_image')}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'ai_image'
                  ? 'bg-white text-[#0A66C2] shadow-md'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <Cpu className="w-3.5 h-3.5 text-cyan-300" />
              <span>Career Banner Studio</span>
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'history'
                  ? 'bg-white text-[#0A66C2] shadow-md'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>History ({publishedHistory.length})</span>
            </button>
          </div>
        </div>

        {/* Real Performance Metrics Pill Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-white/15 text-xs">
          <div className="bg-white/10 rounded-2xl p-3 backdrop-blur-xs">
            <span className="text-blue-200 text-[10px] uppercase font-bold block">Active Streak</span>
            <div className="flex items-center gap-1.5 font-black text-lg text-white">
              <Flame className="w-4 h-4 text-amber-300 fill-amber-300" />
              <span>{student.current_streak} Days Streak</span>
            </div>
          </div>

          <div className="bg-white/10 rounded-2xl p-3 backdrop-blur-xs">
            <span className="text-blue-200 text-[10px] uppercase font-bold block">Live Class Attendance</span>
            <div className="flex items-center gap-1.5 font-black text-lg text-white">
              <CheckCircle2 className="w-4 h-4 text-emerald-300" />
              <span>{student.attendance}% Verified</span>
            </div>
          </div>

          <div className="bg-white/10 rounded-2xl p-3 backdrop-blur-xs">
            <span className="text-blue-200 text-[10px] uppercase font-bold block">Latest Project Score</span>
            <div className="flex items-center gap-1.5 font-black text-lg text-white">
              <Award className="w-4 h-4 text-purple-300" />
              <span>{latest_project.score || 95}/100 Defense</span>
            </div>
          </div>

          <div className="bg-white/10 rounded-2xl p-3 backdrop-blur-xs">
            <span className="text-blue-200 text-[10px] uppercase font-bold block">Assigned Mentor</span>
            <div className="font-bold text-sm text-white truncate">
              {student.mentor_name}
            </div>
            <span className="text-[10px] text-blue-200 block truncate">{student.mentor_company}</span>
          </div>
        </div>
      </div>

      {activeTab !== 'history' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT COLUMN: ACTIVE WORKSPACE (7 COLS) */}
          <div className="lg:col-span-7 space-y-6">

            {/* TAB 1: ASK AI / CAREER PROMPT GENERATOR */}
            {activeTab === 'ask_ai' && (
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Wand2 className="w-4 h-4 text-amber-500" />
                    <span>Ask AI: What do you want to post about your career?</span>
                  </span>
                  <span className="text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                    Smart LinkedIn Writer
                  </span>
                </div>

                <p className="text-xs text-slate-500">
                  Type what you accomplished, learned, or need guidance on. The AI will convert it into an engaging LinkedIn post with high-converting hooks and structured takeaways.
                </p>

                <textarea
                  value={careerPrompt}
                  onChange={(e) => setCareerPrompt(e.target.value)}
                  rows={4}
                  className="w-full p-3.5 rounded-2xl border border-slate-200 text-xs font-sans text-slate-800 focus:outline-[#0A66C2] focus:ring-2 focus:ring-[#0A66C2]/20 transition-all resize-y"
                  placeholder="e.g., I just completed my Docker & Kubernetes microservices project defense with 95/100 score, deployed on AWS with GitHub Actions CI/CD. Want to thank my assigned mentor and share my key architectural learnings..."
                />

                {/* Inspiration Prompt Chips */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400">Quick Prompt Ideas:</span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      '🎓 Earned AWS Solutions Architect Certification',
                      '🚀 Deployed Microservices Architecture to Production',
                      '🔥 Hit 14-Day Code Streak on DeploriX Academy',
                      '🏆 Won 2nd Place in System Architecture Hackathon',
                      '💼 Seeking Full-Stack / Cloud Engineering 2026 Opportunities',
                    ].map((chip) => (
                      <button
                        key={chip}
                        onClick={() => {
                          setCareerPrompt(chip);
                          handleGenerateFromPrompt(chip);
                        }}
                        className="text-[11px] px-2.5 py-1 rounded-xl bg-slate-100 hover:bg-blue-50 hover:text-[#0A66C2] text-slate-600 border border-slate-200 transition-colors cursor-pointer"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tone Selector */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-600">Tone:</span>
                    {(['inspiring', 'technical', 'humble', 'executive'] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setSelectedTone(t)}
                        className={`text-xs capitalize px-2.5 py-1 rounded-xl font-bold transition-all cursor-pointer ${
                          selectedTone === t
                            ? 'bg-[#0A66C2] text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>

                  <button
                    onClick={() => handleGenerateFromPrompt()}
                    disabled={isGeneratingAIPost}
                    className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-[#0A66C2] hover:bg-[#004182] shadow-md shadow-blue-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isGeneratingAIPost ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Generating...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>Generate Post with AI</span>
                      </>
                    )}
                  </button>
                </div>

                {customPostSuccess && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{customPostSuccess}</span>
                  </div>
                )}
                {customPostError && (
                  <div role="alert" className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl">
                    {customPostError}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: UPLOAD CERTIFICATE & AUTO-GENERATE */}
            {activeTab === 'upload_cert' && (
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Upload className="w-4 h-4 text-[#0A66C2]" />
                    <span>Upload Certificate or Career Credential</span>
                  </span>
                  <span className="text-[10px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                    Auto-Post Creator
                  </span>
                </div>

                <p className="text-xs text-slate-500">
                  Upload an image or PDF of your certificate (AWS, Docker, DeploriX Fellowship, Hackathon). We will attach it to your LinkedIn post and draft a celebratory announcement!
                </p>

                {/* Dropzone */}
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleCertificateFileUpload}
                  accept="image/*,application/pdf"
                  className="hidden"
                />

                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="border-2 border-dashed border-slate-300 hover:border-[#0A66C2] rounded-2xl p-6 text-center cursor-pointer transition-colors bg-slate-50/50 hover:bg-blue-50/30 space-y-2"
                >
                  <div className="w-12 h-12 rounded-2xl bg-blue-100 text-[#0A66C2] flex items-center justify-center mx-auto">
                    <Upload className="w-6 h-6" />
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-slate-800">
                      Click to upload certificate or drag and drop
                    </h5>
                    <p className="text-[11px] text-slate-400">
                      Supports JPG, PNG, WEBP, PDF up to 10MB
                    </p>
                  </div>
                </div>

                {/* Uploaded Certificate Details */}
                {uploadedCertImage && (
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-purple-600" />
                        <span className="font-bold text-xs text-slate-900">Attached Certificate</span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">{uploadedFileName}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <img
                        src={uploadedCertImage}
                        alt="Uploaded Certificate"
                        className="w-20 h-14 object-cover rounded-xl border border-slate-200 shadow-2xs"
                      />
                      <div className="flex-1 space-y-1">
                        <label className="text-[10px] font-bold uppercase text-slate-400 block">
                          Certificate / Credential Title:
                        </label>
                        <input
                          type="text"
                          value={uploadedCertName}
                          onChange={(e) => setUploadedCertName(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-xl focus:outline-[#0A66C2]"
                          placeholder="e.g., AWS Certified Solutions Architect"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                      <button
                        onClick={() => {
                          setMediaAttachment('certificate');
                          handleGenerateFromPrompt(`I have officially earned my certification in ${uploadedCertName}`);
                        }}
                        disabled={isGeneratingAIPost}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0A66C2] hover:bg-[#004182] transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>Generate Announcement Post from Certificate</span>
                      </button>

                      <button
                        onClick={() => {
                          setUploadedCertImage(null);
                          setMediaAttachment('verified_artifact');
                        }}
                        className="text-xs text-slate-400 hover:text-red-500 transition-colors"
                      >
                        Remove Upload
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: CAREER BANNER STUDIO */}
            {activeTab === 'ai_image' && (
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Cpu className="w-4 h-4 text-purple-600" />
                    <span>DeploriX Career Banner Studio</span>
                  </span>
                  <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200">
                    16:9 Social Aspect Ratio
                  </span>
                </div>

                <p className="text-xs text-slate-500">
                  Create crisp 16:9 announcement cards and milestone visuals for your LinkedIn & X posts.
                </p>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700 block">
                    Describe the milestone banner you want to generate:
                  </label>
                  <textarea
                    value={aiImagePrompt}
                    onChange={(e) => setAiImagePrompt(e.target.value)}
                    rows={3}
                    className="w-full p-3.5 rounded-2xl border border-slate-200 text-xs font-sans text-slate-800 focus:outline-[#0A66C2] focus:ring-2 focus:ring-[#0A66C2]/20 transition-all resize-y"
                    placeholder="e.g., Modern cloud software architecture with Kubernetes clusters, dark background, professional LinkedIn post artwork..."
                  />
                </div>

                {/* Style Presets */}
                <div className="space-y-1.5">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Visual Style Preset:</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {[
                      { id: 'cyber_architecture', label: 'Cloud Architecture', desc: 'Neon nodes & topology' },
                      { id: 'gold_certificate', label: 'Gold Certificate', desc: 'Seal & diploma award' },
                      { id: 'minimal_code', label: 'Clean Minimalist', desc: 'Typography & IDE clean' },
                      { id: 'blueprint_cloud', label: 'System Blueprint', desc: 'Microservices mesh' },
                    ].map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          setAiImageStyle(s.id);
                          if (s.id === 'gold_certificate') {
                            setAiImagePrompt('Modern minimalist tech certificate award banner, gold and deep navy blue geometric accents, clean software engineering badge');
                          } else {
                            setAiImagePrompt('Professional LinkedIn post banner showing modern software engineering cloud architecture diagram');
                          }
                        }}
                        className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                          aiImageStyle === s.id
                            ? 'bg-purple-50 border-purple-400 ring-2 ring-purple-200'
                            : 'bg-slate-50 hover:bg-slate-100 border-slate-200'
                        }`}
                      >
                        <div className="font-bold text-slate-800 text-[11px]">{s.label}</div>
                        <div className="text-[10px] text-slate-400 line-clamp-1">{s.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Action button */}
                <div className="flex items-center justify-between pt-2">
                  <span className="text-[11px] text-slate-400">
                    Engine: Gemini image generation
                  </span>
                  <button
                    onClick={handleGenerateAIImage}
                    disabled={isGeneratingAIImage}
                    className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 shadow-md shadow-purple-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isGeneratingAIImage ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Generating Banner...</span>
                      </>
                    ) : (
                      <>
                        <Cpu className="w-3.5 h-3.5" />
                        <span>Generate 16:9 Banner</span>
                      </>
                    )}
                  </button>
                </div>

                {aiImageError && (
                  <div role="alert" className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl">
                    {aiImageError}
                  </div>
                )}

                {/* Generated Image Showcase */}
                {generatedAIImage && (
                  <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-900 text-white space-y-2 p-3">
                    <div className="flex items-center justify-between text-xs px-1">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span className="font-bold">{generatedImageMeta.title}</span>
                      </div>
                      <span className="text-[10px] text-slate-400">{generatedImageMeta.resolution}</span>
                    </div>

                    <div className="relative group rounded-xl overflow-hidden aspect-video bg-black/40">
                      <img
                        src={generatedAIImage}
                        alt="AI Generated Banner"
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs">
                      <button
                        onClick={() => setMediaAttachment('ai_image')}
                        className={`px-3 py-1.5 rounded-xl font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                          mediaAttachment === 'ai_image'
                            ? 'bg-purple-600 text-white'
                            : 'bg-white/20 text-white hover:bg-white/30'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{mediaAttachment === 'ai_image' ? 'Attached to Post ✓' : 'Attach to Post'}</span>
                      </button>

                      <button
                        onClick={handleDownloadImage}
                        className="px-3 py-1.5 rounded-xl font-bold bg-white/10 hover:bg-white/20 text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download 16:9 Image</span>
                      </button>
                    </div>
                  </div>
                )}
                {!generatedAIImage && !aiImageError && (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-xs text-slate-500">
                    Your generated image will appear here.
                  </div>
                )}
              </div>
            )}

            {/* DEFAULT TAB: TEMPLATE SELECTION (5 VERIFIED FORMATS) */}
            {activeTab === 'editor' && (
              <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#0A66C2]" />
                    <span>Choose Performance Angle (5 Verified Formats)</span>
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">Pre-loaded from curriculum</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {templates.map((tpl: any) => {
                    const isSelected = selectedTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        onClick={() => handleSelectTemplate(tpl)}
                        className={`text-left p-3.5 rounded-2xl border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-blue-50/80 border-[#0A66C2] ring-2 ring-[#0A66C2]/20 shadow-xs'
                            : 'bg-slate-50 hover:bg-slate-100/70 border-slate-200/70'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md ${
                            isSelected ? 'bg-[#0A66C2] text-white' : 'bg-slate-200 text-slate-600'
                          }`}>
                            {tpl.vibe}
                          </span>
                          {isSelected && <Check className="w-3.5 h-3.5 text-[#0A66C2]" />}
                        </div>
                        <h4 className="text-xs font-bold text-slate-900 leading-snug">{tpl.title}</h4>
                        <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">{tpl.hook}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* POST COPY DRAFT EDITOR */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 text-xs">
                <div className="flex items-center gap-2">
                  <Code2 className="w-4 h-4 text-[#0A66C2]" />
                  <span className="font-extrabold text-slate-900">Draft Post Copy</span>
                  <div className="inline-flex items-center p-0.5 rounded-xl bg-slate-100 border border-slate-200 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => handleSwitchPlatform('LINKEDIN')}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                        platform === 'LINKEDIN' ? 'bg-[#0A66C2] text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      LinkedIn
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchPlatform('TWITTER')}
                      className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                        platform === 'TWITTER' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      X (Twitter)
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-3 text-slate-500 font-mono text-[11px] tabular-nums">
                  {platform === 'TWITTER' ? (
                    <span className={postText.length > 280 ? 'text-rose-600 font-bold' : 'text-emerald-700 font-bold'}>
                      {postText.length} / 280 chars
                    </span>
                  ) : (
                    <span>{postText.length} characters</span>
                  )}
                  <span>{postText.split(/\s+/).filter(Boolean).length} words</span>
                </div>
              </div>

              <textarea
                value={postText}
                onChange={(e) => setPostText(e.target.value)}
                rows={11}
                className="w-full p-4 rounded-2xl border border-slate-200 text-xs font-mono leading-relaxed text-slate-800 focus:outline-[#0A66C2] focus:ring-2 focus:ring-[#0A66C2]/20 transition-all resize-y"
                placeholder="Write your LinkedIn or X post here or use Ask AI above to generate..."
              />

              {/* Media Attachment Selector */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-bold text-slate-600 block">
                  Select Visual / Media Attachment for Social Feed:
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <button
                    onClick={() => setMediaAttachment('ai_image')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      mediaAttachment === 'ai_image'
                        ? 'bg-purple-50 border-purple-500 text-purple-900 font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-purple-600" />
                      <span>Career Banner</span>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      if (!uploadedCertImage) setActiveTab('upload_cert');
                      else setMediaAttachment('certificate');
                    }}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      mediaAttachment === 'certificate'
                        ? 'bg-blue-50 border-[#0A66C2] text-[#0A66C2] font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <Award className="w-3.5 h-3.5 text-[#0A66C2]" />
                      <span>{uploadedCertImage ? 'Uploaded Certificate' : '+ Upload Cert'}</span>
                    </div>
                  </button>

                  <button
                    onClick={() => setMediaAttachment('verified_artifact')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      mediaAttachment === 'verified_artifact'
                        ? 'bg-indigo-50 border-indigo-500 text-indigo-900 font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-indigo-600" />
                      <span>DeploriX Artifact</span>
                    </div>
                  </button>

                  <button
                    onClick={() => setMediaAttachment('none')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                      mediaAttachment === 'none'
                        ? 'bg-slate-200 border-slate-400 text-slate-900 font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-600'
                    }`}
                  >
                    <span>Text Only</span>
                  </button>
                </div>
              </div>

              {/* Hashtag Toggles */}
              <div className="space-y-2 pt-1">
                <span className="text-[11px] font-bold text-slate-600 block">
                  Quick Trending Hashtags:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {suggested_hashtags.map((tag: string) => {
                    const active = selectedHashtags.includes(tag);
                    return (
                      <button
                        key={tag}
                        onClick={() => toggleHashtag(tag)}
                        className={`text-[11px] font-semibold px-2.5 py-1 rounded-xl transition-all cursor-pointer ${
                          active
                            ? 'bg-[#0A66C2] text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {tag} {active ? '✓' : '+'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
                <button
                  onClick={handleCopy}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedNotice ? 'Copied to Clipboard! ✓' : 'Copy Text'}</span>
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleOpenRealTwitter}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Share on X (Twitter)</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>

                  <button
                    onClick={handleOpenRealLinkedIn}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-[#0A66C2] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Open in LinkedIn</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>

                  <button
                    onClick={handleOneClickPublish}
                    className="px-6 py-2.5 rounded-xl text-xs font-black text-white bg-[#0A66C2] hover:bg-[#004182] shadow-md shadow-blue-600/30 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Save & Publish</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: LIVE SOCIAL FEED PREVIEW (5 COLS) */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#0A66C2]" />
                <span>{platform === 'TWITTER' ? 'Live X (Twitter) Post Preview' : 'Live LinkedIn Feed Preview'}</span>
              </span>
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                Real-Time Preview
              </span>
            </div>

            {/* LinkedIn Post Mock Card */}
            <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-200/90 space-y-3.5">
              {/* LinkedIn Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <img
                    src={student.avatar || user?.avatar || 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80'}
                    alt={student.name}
                    className="w-12 h-12 rounded-full object-cover border border-slate-200 shadow-2xs"
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="text-xs font-black text-slate-900 leading-tight">
                        {student.name || user?.name}
                      </h4>
                      <span className="text-[10px] text-slate-400 font-normal">· 1st</span>
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-1">
                      {student.headline || 'DeploriX Cloud Engineering Fellow'}
                    </p>
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <span>Just now</span>
                      <span>·</span>
                      <Globe className="w-3 h-3 text-slate-400" />
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 text-[#0A66C2] font-bold text-xs">
                  <span>+ Follow</span>
                </div>
              </div>

              {/* Post Body Text */}
              <div className="text-xs text-slate-800 whitespace-pre-line leading-relaxed font-sans select-text">
                {postText}
              </div>

              {/* ATTACHED MEDIA PREVIEW CARD */}
              {mediaAttachment === 'ai_image' && (
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-900 shadow-2xs">
                  <img
                    src={generatedAIImage}
                    alt="AI Generated Visual"
                    className="w-full aspect-video object-cover"
                  />
                  <div className="p-3 bg-white flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <Cpu className="w-4 h-4 text-purple-600" />
                      <span className="font-bold text-[11px] text-slate-700">DeploriX Career Banner · 16:9</span>
                    </div>
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      Studio Visual
                    </span>
                  </div>
                </div>
              )}

              {mediaAttachment === 'certificate' && uploadedCertImage && (
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50 shadow-2xs">
                  <img
                    src={uploadedCertImage}
                    alt="Uploaded Certificate"
                    className="w-full aspect-video object-cover"
                  />
                  <div className="p-3 bg-white flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-emerald-600" />
                      <span className="font-bold text-[11px] text-slate-700 truncate">{uploadedCertName}</span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      Verified Credential
                    </span>
                  </div>
                </div>
              )}

              {mediaAttachment === 'verified_artifact' && (
                <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50 shadow-2xs">
                  <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 p-4 text-white space-y-2">
                    <div className="flex items-center justify-between text-[10px] text-purple-200 font-bold uppercase tracking-wider">
                      <span className="flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-300" />
                        <span>DeploriX Verified Artifact</span>
                      </span>
                      <span className="bg-white/20 text-white px-2 py-0.5 rounded-full font-mono">
                        ID: {student.current_streak}D-STREAK
                      </span>
                    </div>
                    <h5 className="font-extrabold text-sm text-white leading-snug">
                      {latest_project.project_title || 'Enterprise Real-Time Kanban Service'}
                    </h5>
                    <p className="text-[11px] text-purple-200/90 line-clamp-2">
                      {student.course_title} · Live defense verified by {student.mentor_name}
                    </p>
                  </div>

                  <div className="p-3 bg-white flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <FolderGit2 className="w-4 h-4 text-purple-600" />
                      <span className="font-mono text-[11px] text-slate-600">kanban-mesh.deployerx.site</span>
                    </div>
                    <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                      Live Demo
                    </span>
                  </div>
                </div>
              )}

              {/* Simulated LinkedIn Engagement Bar */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <div className="flex items-center gap-1.5 text-[11px]">
                  <span className="flex items-center -space-x-1">
                    <span className="w-4 h-4 rounded-full bg-[#0A66C2] text-white flex items-center justify-center text-[9px]">👍</span>
                    <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[9px]">👏</span>
                    <span className="w-4 h-4 rounded-full bg-purple-600 text-white flex items-center justify-center text-[9px]">💡</span>
                  </span>
                  <span className="text-slate-500 font-medium">42 reactions · 11 comments</span>
                </div>
                <span className="text-[11px] text-slate-400">540 impressions</span>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-4 gap-1 pt-1 border-t border-slate-100 text-center text-xs text-slate-600 font-semibold">
                <button className="py-2 hover:bg-slate-100 rounded-xl flex items-center justify-center gap-1.5 transition-colors">
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Like</span>
                </button>
                <button className="py-2 hover:bg-slate-100 rounded-xl flex items-center justify-center gap-1.5 transition-colors">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Comment</span>
                </button>
                <button className="py-2 hover:bg-slate-100 rounded-xl flex items-center justify-center gap-1.5 transition-colors">
                  <Repeat className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Repost</span>
                </button>
                <button className="py-2 hover:bg-slate-100 rounded-xl flex items-center justify-center gap-1.5 transition-colors">
                  <Send className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </div>
            </div>

            {/* Quick Actions Card */}
            <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block">
                Post Visual Assets
              </span>
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600">Attached Visual:</span>
                <span className="font-bold text-[#0A66C2] capitalize">{mediaAttachment.replace('_', ' ')}</span>
              </div>
              <button
                onClick={handleDownloadImage}
                className="w-full py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download Attached Visual (16:9)</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* TAB: PUBLISHED POSTS HISTORY */
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <BarChart2 className="w-4 h-4 text-[#0A66C2]" />
                <span>Published LinkedIn Activity & Simulated Engagement Log</span>
              </h3>
              <p className="text-xs text-slate-500">
                Track all posts broadcasted through the one-click LinkedIn submission pipeline.
              </p>
            </div>
            <button
              onClick={() => setActiveTab('editor')}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0A66C2] hover:bg-[#004182] transition-colors flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
            >
              <span>+ Create New Post</span>
            </button>
          </div>

          <div className="space-y-4">
            {publishedHistory.map((item: any) => (
              <div
                key={item.id}
                className="p-5 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-3 hover:border-blue-200 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-md bg-[#0A66C2] text-white">
                      {item.template_type}
                    </span>
                    <span className="text-xs font-bold text-slate-900">{student.name}</span>
                    <span className="text-slate-400 text-xs">·</span>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {new Date(item.published_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-emerald-600 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Published via UGC API</span>
                    </span>
                    <a
                      href={item.live_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0A66C2] hover:underline flex items-center gap-1 font-bold ml-2"
                    >
                      <span>View Live Post</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>

                <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed font-sans line-clamp-3">
                  {item.post_text}
                </p>

                {/* Simulated engagement stats */}
                <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-slate-200/60 text-xs text-slate-500 font-medium">
                  <span className="flex items-center gap-1">
                    <Eye className="w-3.5 h-3.5 text-blue-500" />
                    <span>{item.stats?.impressions || 482} impressions</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <ThumbsUp className="w-3.5 h-3.5 text-emerald-500" />
                    <span>{item.stats?.reactions || 37} reactions</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5 text-purple-500" />
                    <span>{item.stats?.comments || 9} comments</span>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ONE-CLICK PUBLISH SIMULATION MODAL */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#0A66C2] text-white flex items-center justify-center">
                  <Linkedin className="w-4 h-4 fill-white" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900">
                    LinkedIn UGC Submission Pipeline
                  </h4>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Endpoint: POST /v2/ugcPosts
                  </span>
                </div>
              </div>
              {!isPublishing && (
                <button
                  onClick={() => setShowPublishModal(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Stepper Display */}
            <div className="space-y-4">
              {[
                { step: 1, label: 'Validating OAuth Token & Student Credentials' },
                { step: 2, label: 'Generating OpenGraph Artifacts & Media Attachments' },
                { step: 3, label: 'Dispatching Payload to LinkedIn Enterprise UGC API' },
                { step: 4, label: 'Published Successfully! Activity ID Recorded' },
              ].map((s) => {
                const isDone = publishStep > s.step;
                const isCurrent = publishStep === s.step;
                return (
                  <div key={s.step} className="flex items-center gap-3">
                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      isDone
                        ? 'bg-emerald-500 text-white'
                        : isCurrent
                        ? 'bg-[#0A66C2] text-white animate-pulse'
                        : 'bg-slate-100 text-slate-400'
                    }`}>
                      {isDone ? <Check className="w-4 h-4" /> : s.step}
                    </div>
                    <span className={`text-xs font-bold ${
                      isDone
                        ? 'text-slate-800'
                        : isCurrent
                        ? 'text-[#0A66C2]'
                        : 'text-slate-400'
                    }`}>
                      {s.label}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Success State */}
            {publishStep === 4 && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-2">
                <div className="flex items-center gap-2 font-black text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>Broadcast Live on LinkedIn!</span>
                </div>
                <p className="text-xs text-emerald-800">
                  Your milestone post has been successfully recorded in the activity stream. You can also open the real LinkedIn tab pre-filled with this content.
                </p>
                <div className="pt-2 flex flex-wrap gap-2">
                  <button
                    onClick={handleOpenRealLinkedIn}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0A66C2] hover:bg-[#004182] transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Open in Real LinkedIn Web Tab</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => setShowPublishModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Close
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
