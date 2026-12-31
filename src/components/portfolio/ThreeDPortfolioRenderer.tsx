import React, { useState, useRef, useEffect } from 'react';
import { buildPublicPortfolioUrl, formatPublicPortfolioLabel } from '../../utils/publicPortfolioUrl.ts';
import {
  Sparkles,
  ExternalLink,
  Github,
  Linkedin,
  Mail,
  ShieldCheck,
  Award,
  Layers,
  Box,
  Cpu,
  Compass,
  Eye,
  Camera,
  Upload,
  RefreshCw,
  Share2,
  CheckCircle2,
  Zap,
  Globe,
  Radio,
  Sliders,
  Terminal,
  ChevronRight
} from 'lucide-react';

export type ThreeDTemplateId =
  | '3D_HOLO_SPHERE'
  | '3D_ISOMETRIC_STUDIO'
  | '3D_VOXEL_MATRIX'
  | '3D_NEON_CYBERPUNK';

export interface ThreeDPortfolioProps {
  templateId: ThreeDTemplateId;
  studentName: string;
  studentSubheading: string;
  studentBio: string;
  studentAvatar: string;
  skills: string[];
  projects: {
    title: string;
    desc: string;
    tags: string[];
    liveUrl?: string;
    githubUrl?: string;
    imageUrl?: string;
  }[];
  certificates?: {
    id: string;
    title: string;
    issuer: string;
    issueDate?: string;
  }[];
  deployerSlug?: string;
  isEditable?: boolean;
  onAvatarUpload?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onProjectImageUpload?: (index: number, e: React.ChangeEvent<HTMLInputElement>) => void;
  onShareWhatsApp?: () => void;
}

export const ThreeDPortfolioRenderer: React.FC<ThreeDPortfolioProps> = ({
  templateId,
  studentName,
  studentSubheading,
  studentBio,
  studentAvatar,
  skills,
  projects,
  certificates = [],
  deployerSlug = 'fellow',
  isEditable = false,
  onAvatarUpload,
  onProjectImageUpload,
  onShareWhatsApp
}) => {
  // Interactive 3D mouse tracking for dynamic perspective tilt
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [activeTab, setActiveTab] = useState<'PROJECTS' | 'SKILLS' | 'CREDENTIALS'>('PROJECTS');
  const [isometricAngle, setIsometricAngle] = useState<'ISOMETRIC' | 'TOP_DOWN' | 'ELEVATION'>('ISOMETRIC');
  const [holoGlowIntensity, setHoloGlowIntensity] = useState<'HIGH' | 'NORMAL'>('HIGH');
  const [selectedProjectIndex, setSelectedProjectIndex] = useState<number>(0);
  const [copiedShare, setCopiedShare] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2; // -1 to 1
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 2; // -1 to 1
    setMousePos({ x, y });
  };

  const handleMouseLeave = () => {
    setMousePos({ x: 0, y: 0 });
  };

  const handleCopyLink = () => {
    const url = buildPublicPortfolioUrl(deployerSlug);
    navigator.clipboard.writeText(url);
    setCopiedShare(true);
    setTimeout(() => setCopiedShare(false), 2000);
  };

  // -------------------------------------------------------------
  // TEMPLATE 1: 3D HOLO-SPHERE CYBER GALAXY
  // -------------------------------------------------------------
  if (templateId === '3D_HOLO_SPHERE') {
    const rotateY = mousePos.x * 12;
    const rotateX = -mousePos.y * 12;

    return (
      <div
        ref={containerRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="relative min-h-[750px] bg-[#050614] text-white p-6 sm:p-10 rounded-3xl overflow-hidden font-sans selection:bg-cyan-500 selection:text-black border border-cyan-500/30 shadow-2xl transition-all"
        style={{ perspective: '1200px' }}
      >
        {/* Deep Space Particle Nebula Background */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,119,198,0.25),rgba(255,255,255,0))] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_bottom_left,rgba(6,182,212,0.15),transparent_50%)] pointer-events-none" />
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />

        {/* 3D Holographic Orbit Ring in Background */}
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none transition-transform duration-200"
          style={{
            transform: `rotateX(${65 + rotateX * 0.5}deg) rotateZ(${rotateY * 0.8}deg)`
          }}
        >
          <div className="w-[580px] h-[580px] rounded-full border border-cyan-400/30 shadow-[0_0_50px_rgba(6,182,212,0.2)] animate-[spin_20s_linear_infinite]" />
          <div className="absolute w-[440px] h-[440px] rounded-full border border-purple-500/20 shadow-[0_0_40px_rgba(168,85,247,0.2)] animate-[spin_15s_linear_infinite_reverse]" />
        </div>

        {/* Top HUD Nav */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-cyan-500/20">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-cyan-400 animate-ping" />
            <span className="font-mono text-xs text-cyan-300 uppercase tracking-widest font-black flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-cyan-400" />
              <span>Holo-Deck Quantum Node // 3D Live</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-xl bg-cyan-950/60 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 font-mono text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copiedShare ? 'Copied!' : 'Share Holo-Link'}</span>
            </button>
            {onShareWhatsApp && (
              <button
                onClick={onShareWhatsApp}
                className="px-3 py-1.5 rounded-xl bg-emerald-950/60 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 font-mono text-xs flex items-center gap-1.5 transition-all cursor-pointer"
              >
                <span>WhatsApp</span>
              </button>
            )}
          </div>
        </div>

        {/* 3D Core Viewport */}
        <div
          className="relative z-10 py-10 transition-transform duration-150 ease-out"
          style={{
            transform: `rotateY(${rotateY}deg) rotateX(${rotateX}deg)`
          }}
        >
          {/* Candidate Floating 3D Holo-Orb & Bio */}
          <div className="flex flex-col lg:flex-row items-center gap-8 bg-slate-900/60 backdrop-blur-xl p-8 rounded-3xl border border-cyan-500/30 shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
            {/* Holographic Candidate Avatar Orb */}
            <div className="relative group shrink-0">
              <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-full p-1.5 bg-gradient-to-tr from-cyan-500 via-indigo-500 to-fuchsia-500 shadow-[0_0_40px_rgba(6,182,212,0.5)] relative flex items-center justify-center">
                <img
                  src={studentAvatar}
                  alt={studentName}
                  className="w-full h-full rounded-full object-cover border-4 border-slate-950"
                />

                {/* Upload Photo Overlay for Student */}
                {isEditable && (
                  <label
                    htmlFor="holo-avatar-input"
                    className="absolute inset-0 rounded-full bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-cyan-300 text-xs font-bold"
                  >
                    <Upload className="w-6 h-6 mb-1 text-cyan-400" />
                    <span>Upload Photo</span>
                    <input
                      id="holo-avatar-input"
                      type="file"
                      accept="image/*"
                      onChange={onAvatarUpload}
                      className="hidden"
                    />
                  </label>
                )}

                {/* Pulsing Holo Orbit Ring */}
                <div className="absolute -inset-2 rounded-full border border-cyan-400/40 animate-pulse pointer-events-none" />
              </div>

              {/* Status Badge */}
              <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-slate-950 border border-cyan-400/60 text-[10px] font-mono font-bold text-cyan-300 whitespace-nowrap shadow-md">
                ⚡ VERIFIED CANDIDATE
              </div>
            </div>

            {/* Candidate Title & Interactive Details */}
            <div className="space-y-3 text-center lg:text-left flex-1 min-w-0">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/80 border border-cyan-400/40 text-cyan-300 text-xs font-mono font-bold">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                <span>3D Holo-Perspective Candidate Profile</span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-cyan-100 to-cyan-400 tracking-tight">
                {studentName}
              </h1>

              <p className="text-sm font-bold text-cyan-300/90 font-mono">
                {studentSubheading}
              </p>

              <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                {studentBio}
              </p>

              {/* Holographic Technology Badges */}
              <div className="flex flex-wrap gap-1.5 pt-2 justify-center lg:justify-start">
                {skills.slice(0, 8).map((sk, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-lg bg-cyan-950/50 border border-cyan-500/30 text-cyan-300 text-[11px] font-mono font-bold shadow-xs hover:border-cyan-400 transition-colors"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Interactive 3D Project Showcases with Uploaded Diagrams */}
          <div className="mt-8 space-y-4">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm font-mono uppercase tracking-wider text-cyan-300 font-extrabold flex items-center gap-2">
                <Box className="w-4 h-4 text-cyan-400" />
                <span>Holographic Capstone Deployments ({projects.length})</span>
              </h3>
              <span className="text-[11px] font-mono text-slate-400">
                Move cursor to rotate 3D depth
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {projects.map((proj, pIdx) => (
                <div
                  key={pIdx}
                  className="group relative bg-slate-900/80 backdrop-blur-md rounded-2xl border border-cyan-500/30 p-5 space-y-4 hover:border-cyan-400 hover:shadow-[0_0_30px_rgba(6,182,212,0.3)] transition-all duration-300 flex flex-col justify-between"
                  style={{
                    transform: `translateZ(${10 + pIdx * 5}px)`
                  }}
                >
                  {/* Project Screenshot / Architecture Diagram */}
                  <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-950 border border-cyan-500/20 group/img">
                    {proj.imageUrl ? (
                      <img
                        src={proj.imageUrl}
                        alt={proj.title}
                        className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-cyan-950 via-slate-900 to-indigo-950 flex flex-col items-center justify-center p-4 text-center">
                        <Box className="w-7 h-7 text-cyan-400/80 mb-1.5" />
                        <span className="font-mono text-[10px] font-bold text-cyan-200 line-clamp-1">{proj.title}</span>
                      </div>
                    )}

                    {/* Change Project Image Upload Button */}
                    {isEditable && (
                      <label
                        htmlFor={`holo-proj-upload-${pIdx}`}
                        className="absolute inset-0 bg-slate-950/80 backdrop-blur-2xs flex flex-col items-center justify-center opacity-0 group-hover/img:opacity-100 transition-opacity cursor-pointer text-cyan-300 text-xs font-bold"
                      >
                        <Camera className="w-5 h-5 mb-1 text-cyan-400" />
                        <span>Change Project Image</span>
                        <input
                          id={`holo-proj-upload-${pIdx}`}
                          type="file"
                          accept="image/*"
                          onChange={(e) => onProjectImageUpload?.(pIdx, e)}
                          className="hidden"
                        />
                      </label>
                    )}

                    <div className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/70 backdrop-blur-xs text-[10px] font-mono text-cyan-300 font-bold border border-cyan-500/30">
                      LIVE SPEC
                    </div>
                  </div>

                  <div className="space-y-2 flex-1">
                    <h4 className="font-extrabold text-sm text-white group-hover:text-cyan-300 transition-colors">
                      {proj.title}
                    </h4>
                    <p className="text-xs text-slate-300 leading-relaxed line-clamp-2">
                      {proj.desc}
                    </p>

                    <div className="flex flex-wrap gap-1 pt-1">
                      {proj.tags.map((t, tIdx) => (
                        <span
                          key={tIdx}
                          className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950/60 text-cyan-400 border border-cyan-900"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-3 border-t border-cyan-500/20 text-xs">
                    {proj.liveUrl ? (
                      <a
                        href={proj.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-cyan-400 hover:text-cyan-300 font-mono font-bold flex items-center gap-1"
                      >
                        <span>Launch App</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    ) : (
                      <span className="text-slate-500 font-mono text-[11px]">Internal Deployment</span>
                    )}

                    {proj.githubUrl && (
                      <a
                        href={proj.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-400 hover:text-white flex items-center gap-1 font-mono text-xs"
                      >
                        <Github className="w-3.5 h-3.5" />
                        <span>Source</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Holo Footer */}
        <div className="relative z-20 mt-10 pt-6 border-t border-cyan-500/20 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400" />
            <span>DeploriX 3D Holographic Verified Candidate Profile</span>
          </div>
          <span>{formatPublicPortfolioLabel(deployerSlug)} · SSL TLS 1.3 SECURE</span>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // TEMPLATE 2: 3D ISOMETRIC FLOATING STUDIO
  // -------------------------------------------------------------
  if (templateId === '3D_ISOMETRIC_STUDIO') {
    const transformStyle =
      isometricAngle === 'ISOMETRIC'
        ? 'rotateX(52deg) rotateZ(-30deg)'
        : isometricAngle === 'TOP_DOWN'
        ? 'rotateX(0deg) rotateZ(0deg)'
        : 'rotateX(30deg) rotateZ(-15deg)';

    return (
      <div
        ref={containerRef}
        className="relative min-h-[750px] bg-[#0A101D] text-slate-100 p-6 sm:p-10 rounded-3xl overflow-hidden font-sans border border-emerald-500/30 shadow-2xl selection:bg-emerald-500 selection:text-black"
        style={{ perspective: '1600px' }}
      >
        {/* Isometric Grid Floor Background */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#10b98115_1px,transparent_1px),linear-gradient(to_bottom,#10b98115_1px,transparent_1px)] bg-[size:32px_32px] pointer-events-none" />
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Top Control Bar */}
        <div className="relative z-20 flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-emerald-500/20">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 rounded-md bg-emerald-400 rotate-45" />
            <span className="font-mono text-xs text-emerald-300 uppercase tracking-widest font-black flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              <span>3D Isometric Architectural Studio</span>
            </span>
          </div>

          {/* Perspective View Switcher */}
          <div className="flex items-center gap-2">
            <div className="bg-slate-900/90 border border-emerald-500/40 p-1 rounded-xl flex items-center gap-1 text-xs font-mono">
              <button
                onClick={() => setIsometricAngle('ISOMETRIC')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  isometricAngle === 'ISOMETRIC'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Isometric 3D
              </button>
              <button
                onClick={() => setIsometricAngle('ELEVATION')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  isometricAngle === 'ELEVATION'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Elevation
              </button>
              <button
                onClick={() => setIsometricAngle('TOP_DOWN')}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  isometricAngle === 'TOP_DOWN'
                    ? 'bg-emerald-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Flat Plan
              </button>
            </div>

            <button
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 font-mono text-xs flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>{copiedShare ? 'Copied' : 'Share'}</span>
            </button>
          </div>
        </div>

        {/* Isometric Transform Container */}
        <div
          className="relative z-10 py-10 transition-transform duration-500 ease-out origin-center"
          style={{ transform: transformStyle }}
        >
          {/* Main Floating Platform: Candidate Base */}
          <div className="bg-slate-900/90 backdrop-blur-xl rounded-3xl border border-emerald-500/40 p-8 shadow-[0_30px_60px_rgba(0,0,0,0.8),0_0_40px_rgba(16,185,129,0.15)] flex flex-col md:flex-row items-center gap-8 transform hover:-translate-y-2 transition-transform duration-300">
            {/* 3D Elevated Avatar Block */}
            <div className="relative group shrink-0">
              <div className="w-36 h-36 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-800 p-1 shadow-[0_15px_30px_rgba(16,185,129,0.3)]">
                <img
                  src={studentAvatar}
                  alt={studentName}
                  className="w-full h-full rounded-2xl object-cover"
                />
              </div>

              {/* Photo Upload Overlay */}
              {isEditable && (
                <label
                  htmlFor="iso-avatar-input"
                  className="absolute inset-0 rounded-2xl bg-slate-950/80 backdrop-blur-2xs flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-emerald-300 text-xs font-bold"
                >
                  <Upload className="w-6 h-6 mb-1 text-emerald-400" />
                  <span>Upload Photo</span>
                  <input
                    id="iso-avatar-input"
                    type="file"
                    accept="image/*"
                    onChange={onAvatarUpload}
                    className="hidden"
                  />
                </label>
              )}

              <div className="absolute -bottom-3 -right-3 px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-mono text-[10px] font-black uppercase">
                POD_01
              </div>
            </div>

            {/* Profile Content */}
            <div className="space-y-3 text-center md:text-left flex-1">
              <span className="px-2.5 py-1 rounded-md bg-emerald-950 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">
                DISTRIBUTED CLOUD FELLOW
              </span>
              <h1 className="text-3xl font-black text-white">{studentName}</h1>
              <p className="text-xs font-mono font-bold text-emerald-400">{studentSubheading}</p>
              <p className="text-xs text-slate-300 leading-relaxed max-w-xl">{studentBio}</p>

              <div className="flex flex-wrap gap-1.5 pt-1 justify-center md:justify-start">
                {skills.slice(0, 7).map((sk, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded bg-slate-800 border border-emerald-500/30 text-emerald-300 font-mono text-[10px]"
                  >
                    {sk}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Isometric Multi-Tier Project Islands */}
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((proj, pIdx) => (
              <div
                key={pIdx}
                className="bg-slate-900/90 backdrop-blur-md rounded-2xl border border-emerald-500/30 p-5 space-y-3 shadow-xl hover:-translate-y-3 hover:border-emerald-400 hover:shadow-[0_20px_40px_rgba(16,185,129,0.2)] transition-all duration-300 flex flex-col justify-between"
              >
                {/* Image with upload */}
                <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-950 border border-emerald-500/20 group/isoimg">
                  {proj.imageUrl ? (
                    <img
                      src={proj.imageUrl}
                      alt={proj.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-slate-900 to-teal-950 flex flex-col items-center justify-center p-4 text-center">
                      <Layers className="w-7 h-7 text-emerald-400/80 mb-1.5" />
                      <span className="font-mono text-[10px] font-bold text-emerald-200 line-clamp-1">{proj.title}</span>
                    </div>
                  )}
                  {isEditable && (
                    <label
                      htmlFor={`iso-proj-upload-${pIdx}`}
                      className="absolute inset-0 bg-slate-950/80 backdrop-blur-2xs flex flex-col items-center justify-center opacity-0 group-hover/isoimg:opacity-100 transition-opacity cursor-pointer text-emerald-300 text-xs font-bold"
                    >
                      <Camera className="w-5 h-5 mb-1 text-emerald-400" />
                      <span>Change Project Image</span>
                      <input
                        id={`iso-proj-upload-${pIdx}`}
                        type="file"
                        accept="image/*"
                        onChange={(e) => onProjectImageUpload?.(pIdx, e)}
                        className="hidden"
                      />
                    </label>
                  )}
                  <span className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-mono text-emerald-400 font-bold">
                    ISLAND_0{pIdx + 1}
                  </span>
                </div>

                <div className="space-y-1.5 flex-1">
                  <h4 className="font-extrabold text-sm text-white">{proj.title}</h4>
                  <p className="text-xs text-slate-300 line-clamp-2">{proj.desc}</p>
                </div>

                <div className="pt-2 border-t border-emerald-500/20 flex items-center justify-between text-xs font-mono">
                  {proj.liveUrl && (
                    <a
                      href={proj.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-400 hover:underline flex items-center gap-1"
                    >
                      <span>Explore</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <span className="text-slate-400 text-[10px]">VERIFIED DEPLOY</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-20 mt-8 pt-4 border-t border-emerald-500/20 flex items-center justify-between text-xs font-mono text-slate-400">
          <span>DeploriX Isometric Platform Engine</span>
          <span>{formatPublicPortfolioLabel(deployerSlug)}</span>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // TEMPLATE 3: 3D HYPER-VOXEL SPACE
  // -------------------------------------------------------------
  if (templateId === '3D_VOXEL_MATRIX') {
    return (
      <div
        ref={containerRef}
        className="relative min-h-[750px] bg-black text-amber-100 p-6 sm:p-10 rounded-3xl overflow-hidden font-mono border-2 border-amber-500/40 shadow-2xl selection:bg-amber-400 selection:text-black"
      >
        {/* Voxel Grid Background */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#f59e0b12_1px,transparent_1px),linear-gradient(to_bottom,#f59e0b12_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none" />
        <div className="absolute top-1/4 left-1/3 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Top Voxel HUD */}
        <div className="relative z-20 flex items-center justify-between pb-6 border-b border-amber-500/30">
          <div className="flex items-center gap-2">
            <Box className="w-5 h-5 text-amber-400 animate-bounce" />
            <span className="text-xs uppercase font-black text-amber-400 tracking-wider">
              VOXEL_MATRIX_CORE // SPATIAL_VIEW
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyLink}
              className="px-3 py-1.5 rounded-none bg-amber-950 border border-amber-500 text-amber-300 text-xs font-bold hover:bg-amber-900 transition-colors cursor-pointer"
            >
              {copiedShare ? '[ LINK_COPIED ]' : '[ SHARE_VOXEL ]'}
            </button>
          </div>
        </div>

        {/* Candidate Voxel Terminal */}
        <div className="relative z-10 py-8 space-y-8">
          <div className="bg-slate-950/90 border-2 border-amber-500/60 p-6 sm:p-8 rounded-none shadow-[0_0_30px_rgba(245,158,11,0.2)] flex flex-col md:flex-row items-center gap-8">
            {/* Voxel Avatar Frame */}
            <div className="relative group shrink-0">
              <div className="w-36 h-36 bg-black border-4 border-amber-400 p-1 relative shadow-[0_0_20px_rgba(245,158,11,0.4)]">
                <img
                  src={studentAvatar}
                  alt={studentName}
                  className="w-full h-full object-cover grayscale contrast-125"
                />

                {isEditable && (
                  <label
                    htmlFor="voxel-avatar-input"
                    className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-amber-300 text-xs font-bold"
                  >
                    <Upload className="w-6 h-6 mb-1 text-amber-400" />
                    <span>CHANGE_PHOTO</span>
                    <input
                      id="voxel-avatar-input"
                      type="file"
                      accept="image/*"
                      onChange={onAvatarUpload}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
              <div className="absolute -top-3 -left-3 bg-amber-500 text-black px-2 py-0.5 text-[10px] font-black">
                VOXEL_SYNCED
              </div>
            </div>

            {/* Bio info */}
            <div className="space-y-2 text-center md:text-left flex-1">
              <span className="text-[11px] text-amber-400 font-bold uppercase tracking-widest block">
                &gt; INITIALIZING CANDIDATE RECORD
              </span>
              <h1 className="text-3xl font-black text-amber-300 tracking-tight uppercase">
                {studentName}
              </h1>
              <p className="text-xs text-amber-200/90 font-bold">{studentSubheading}</p>
              <p className="text-xs text-stone-300 leading-relaxed font-sans">{studentBio}</p>

              <div className="flex flex-wrap gap-1.5 pt-2 justify-center md:justify-start">
                {skills.slice(0, 8).map((sk, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 bg-amber-950/80 border border-amber-500/50 text-amber-400 text-[10px]"
                  >
                    [{sk}]
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Voxel Capstone Blocks */}
          <div className="space-y-4">
            <h3 className="text-xs uppercase text-amber-400 font-black tracking-wider">
              &gt; EXECUTABLE_CAPSTONES ({projects.length})
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {projects.map((proj, pIdx) => (
                <div
                  key={pIdx}
                  className="bg-slate-950 border-2 border-amber-500/40 p-4 space-y-3 hover:border-amber-400 hover:shadow-[0_0_20px_rgba(245,158,11,0.3)] transition-all flex flex-col justify-between"
                >
                  <div className="relative aspect-video bg-black border border-amber-500/30 group/voximg">
                    {proj.imageUrl ? (
                      <img
                        src={proj.imageUrl}
                        alt={proj.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-amber-950/60 via-black to-slate-900 flex flex-col items-center justify-center p-4 text-center">
                        <Terminal className="w-7 h-7 text-amber-400/80 mb-1.5" />
                        <span className="font-mono text-[10px] font-bold text-amber-200 line-clamp-1">{proj.title}</span>
                      </div>
                    )}
                    {isEditable && (
                      <label
                        htmlFor={`voxel-proj-upload-${pIdx}`}
                        className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center opacity-0 group-hover/voximg:opacity-100 transition-opacity cursor-pointer text-amber-300 text-xs font-bold"
                      >
                        <Camera className="w-5 h-5 mb-1 text-amber-400" />
                        <span>CHANGE_IMAGE</span>
                        <input
                          id={`voxel-proj-upload-${pIdx}`}
                          type="file"
                          accept="image/*"
                          onChange={(e) => onProjectImageUpload?.(pIdx, e)}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  <div className="space-y-1 flex-1">
                    <h4 className="font-black text-xs text-amber-300 uppercase">{proj.title}</h4>
                    <p className="text-[11px] text-stone-300 line-clamp-2 font-sans">{proj.desc}</p>
                  </div>

                  <div className="pt-2 border-t border-amber-500/20 flex items-center justify-between text-[11px]">
                    {proj.liveUrl && (
                      <a
                        href={proj.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-amber-400 hover:underline flex items-center gap-1 font-bold"
                      >
                        <span>[ RUN_APP ]</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    <span className="text-stone-500">VOXEL_0{pIdx + 1}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="relative z-20 mt-8 pt-4 border-t border-amber-500/30 flex items-center justify-between text-[10px] text-stone-500">
          <span>DEPLORIX_VOXEL_ENGINE // v4.2</span>
          <span>{formatPublicPortfolioLabel(deployerSlug)}</span>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // TEMPLATE 4: 3D NEON COCKPIT ARCADE
  // -------------------------------------------------------------
  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative min-h-[750px] bg-[#070512] text-white p-6 sm:p-10 rounded-3xl overflow-hidden font-sans border-2 border-fuchsia-500/40 shadow-2xl selection:bg-fuchsia-500 selection:text-white"
      style={{ perspective: '1100px' }}
    >
      {/* Cyber Scanline Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%)] bg-[size:100%_4px] pointer-events-none z-30 opacity-40" />
      <div className="absolute -top-32 -left-32 w-80 h-80 bg-fuchsia-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -right-32 w-80 h-80 bg-cyan-600/20 rounded-full blur-3xl pointer-events-none" />

      {/* Top Arcade HUD Header */}
      <div className="relative z-40 flex items-center justify-between pb-6 border-b border-fuchsia-500/30">
        <div className="flex items-center gap-3">
          <div className="px-2.5 py-1 rounded bg-fuchsia-600 text-white font-mono text-xs font-black animate-pulse">
            ARCADE HUD
          </div>
          <span className="font-mono text-xs text-fuchsia-300 font-bold uppercase tracking-wider">
            SYSTEM READY · 60 FPS STREAM
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleCopyLink}
            className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-fuchsia-600 to-cyan-600 hover:from-fuchsia-500 hover:to-cyan-500 text-white font-mono text-xs font-black shadow-[0_0_20px_rgba(217,70,239,0.4)] transition-all cursor-pointer"
          >
            {copiedShare ? 'COPIED ✓' : 'SHARE COCKPIT'}
          </button>
        </div>
      </div>

      {/* 3D Cockpit Curved Main Deck */}
      <div
        className="relative z-20 py-8 transition-transform duration-200 ease-out"
        style={{
          transform: `rotateX(${-mousePos.y * 8 + 4}deg) rotateY(${mousePos.x * 8}deg)`
        }}
      >
        {/* Cockpit Pilot ID Card */}
        <div className="bg-slate-900/90 backdrop-blur-xl border border-fuchsia-500/40 p-6 sm:p-8 rounded-3xl shadow-[0_20px_50px_rgba(217,70,239,0.25)] flex flex-col md:flex-row items-center gap-8">
          {/* Avatar with Biometric Reticle */}
          <div className="relative group shrink-0">
            <div className="w-36 h-36 rounded-2xl p-1 bg-gradient-to-tr from-fuchsia-500 via-purple-500 to-cyan-400 shadow-[0_0_30px_rgba(217,70,239,0.5)]">
              <img
                src={studentAvatar}
                alt={studentName}
                className="w-full h-full rounded-2xl object-cover"
              />
            </div>

            {/* Upload Button */}
            {isEditable && (
              <label
                htmlFor="arcade-avatar-input"
                className="absolute inset-0 rounded-2xl bg-black/70 backdrop-blur-2xs flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-cyan-300 text-xs font-bold"
              >
                <Upload className="w-6 h-6 mb-1 text-fuchsia-400" />
                <span>Upload Photo</span>
                <input
                  id="arcade-avatar-input"
                  type="file"
                  accept="image/*"
                  onChange={onAvatarUpload}
                  className="hidden"
                />
              </label>
            )}

            <div className="absolute -bottom-2 -left-2 px-2 py-0.5 rounded bg-cyan-400 text-slate-950 font-mono text-[10px] font-black">
              PILOT ID
            </div>
          </div>

          {/* Pilot Specs */}
          <div className="space-y-3 text-center md:text-left flex-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-fuchsia-950/80 border border-fuchsia-400/40 text-fuchsia-300 font-mono text-xs font-bold">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span>CAPSTONE COMMAND CENTER</span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-fuchsia-200 to-cyan-300">
              {studentName}
            </h1>
            <p className="text-xs font-mono font-bold text-cyan-300">{studentSubheading}</p>
            <p className="text-xs text-slate-300 leading-relaxed max-w-xl">{studentBio}</p>

            <div className="flex flex-wrap gap-1.5 pt-1 justify-center md:justify-start">
              {skills.slice(0, 8).map((sk, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-lg bg-slate-950 border border-fuchsia-500/40 text-fuchsia-300 font-mono text-[10px] shadow-xs"
                >
                  {sk}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* 3D Cockpit Project Pods */}
        <div className="mt-8 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-mono uppercase tracking-wider text-cyan-300 font-black flex items-center gap-2">
              <Terminal className="w-4 h-4 text-fuchsia-400" />
              <span>ARCADE CAPSTONE ARSENAL ({projects.length})</span>
            </h3>
            <span className="text-[10px] font-mono text-fuchsia-400">STATUS: 100% OPERATIONAL</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((proj, pIdx) => (
              <div
                key={pIdx}
                className="bg-slate-900/90 border border-fuchsia-500/30 rounded-2xl p-5 space-y-3 hover:border-cyan-400 hover:shadow-[0_0_30px_rgba(6,182,212,0.3)] transition-all flex flex-col justify-between"
              >
                <div className="relative aspect-video rounded-xl overflow-hidden bg-black border border-cyan-500/20 group/arcimg">
                  {proj.imageUrl ? (
                    <img
                      src={proj.imageUrl}
                      alt={proj.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-fuchsia-950/80 via-slate-950 to-cyan-950/80 flex flex-col items-center justify-center p-4 text-center">
                      <Cpu className="w-7 h-7 text-fuchsia-400/80 mb-1.5" />
                      <span className="font-mono text-[10px] font-bold text-fuchsia-200 line-clamp-1">{proj.title}</span>
                    </div>
                  )}
                  {isEditable && (
                    <label
                      htmlFor={`arcade-proj-upload-${pIdx}`}
                      className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center opacity-0 group-hover/arcimg:opacity-100 transition-opacity cursor-pointer text-cyan-300 text-xs font-bold"
                    >
                      <Camera className="w-5 h-5 mb-1 text-fuchsia-400" />
                      <span>Change Image</span>
                      <input
                        id={`arcade-proj-upload-${pIdx}`}
                        type="file"
                        accept="image/*"
                        onChange={(e) => onProjectImageUpload?.(pIdx, e)}
                        className="hidden"
                      />
                    </label>
                  )}
                  <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-fuchsia-950 text-fuchsia-300 text-[9px] font-mono font-bold border border-fuchsia-500/40">
                    STAGE_{pIdx + 1}
                  </span>
                </div>

                <div className="space-y-1.5 flex-1">
                  <h4 className="font-black text-sm text-white">{proj.title}</h4>
                  <p className="text-xs text-slate-300 line-clamp-2">{proj.desc}</p>
                </div>

                <div className="pt-2 border-t border-fuchsia-500/20 flex items-center justify-between text-xs font-mono">
                  {proj.liveUrl && (
                    <a
                      href={proj.liveUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-cyan-400 hover:text-cyan-300 font-bold flex items-center gap-1"
                    >
                      <span>LAUNCH APP</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <span className="text-fuchsia-400 text-[10px]">VERIFIED DEPLOY</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Cockpit Footer */}
      <div className="relative z-40 mt-8 pt-4 border-t border-fuchsia-500/30 flex items-center justify-between text-xs font-mono text-slate-400">
        <span>DEPLORIX CYBER COCKPIT ARCHITECTURE</span>
        <span>{formatPublicPortfolioLabel(deployerSlug)}</span>
      </div>
    </div>
  );
};
