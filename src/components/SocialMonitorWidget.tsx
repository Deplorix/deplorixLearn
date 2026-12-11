import React, { useState, useEffect } from 'react';
import { api } from '../services/api.ts';
import {
  Github,
  Linkedin,
  RefreshCw,
  GitCommit,
  GitPullRequest,
  CheckCircle2,
  TrendingUp,
  ExternalLink,
  Flame,
  ShieldCheck,
  Users
} from 'lucide-react';
import { ProgressBar } from './common/ProgressBar.tsx';

export const SocialMonitorWidget: React.FC = () => {
  const [data, setData] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    fetchMonitor();
  }, []);

  const fetchMonitor = async () => {
    setIsLoading(true);
    try {
      const res = await api.getSocialMonitor();
      setData(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const res = await api.refreshSocialMonitor();
      setData(res.monitor);
    } catch (err) {
      console.error(err);
    } finally {
      setIsRefreshing(false);
    }
  };

  if (isLoading || !data) {
    return (
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 flex items-center justify-center py-8">
        <div className="w-5 h-5 border-2 border-purple-600 border-t-transparent rounded-full animate-spin mr-2" />
        <span className="text-xs text-slate-500 font-medium">Scanning GitHub & LinkedIn activity...</span>
      </div>
    );
  }

  const { github, linkedin, daily_consistency } = data;

  return (
    <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-5">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold uppercase mb-1">
            <TrendingUp className="w-3 h-3 text-purple-600" />
            <span>Daily Career Activity Monitor</span>
          </div>
          <h3 className="text-sm font-extrabold text-slate-900 tracking-tight">
            GitHub & LinkedIn Daily Tracking
          </h3>
          <p className="text-xs text-slate-500">
            Automated monitoring of student code pushes and professional network reach.
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-purple-600' : ''}`} />
          <span>{isRefreshing ? 'Syncing...' : 'Sync Activity'}</span>
        </button>
      </div>

      {/* Grid of Two Services */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* GitHub Card */}
        <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-xs">
                <Github className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-xs text-slate-900 block leading-tight">GitHub Pulse</span>
                <span className="font-mono text-[10px] text-slate-500">
                  {github.username ? `@${github.username}` : 'Handle not linked'}
                </span>
              </div>
            </div>
            {github.connected ? (
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100/80 px-2 py-0.5 rounded-md flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Connected
              </span>
            ) : (
              <span className="text-[10px] font-bold text-slate-500 bg-slate-200/70 px-2 py-0.5 rounded-md">
                Not Linked
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="p-2 rounded-xl bg-white border border-slate-100 shadow-xs">
              <span className="text-[10px] text-slate-400 font-semibold block">Today</span>
              <span className="text-sm font-black text-slate-900 tabular-nums flex items-center justify-center gap-0.5">
                <Flame className="w-3 h-3 text-amber-500 fill-amber-500" />
                {github.commits_today}
              </span>
            </div>
            <div className="p-2 rounded-xl bg-white border border-slate-100 shadow-xs">
              <span className="text-[10px] text-slate-400 font-semibold block">Weekly</span>
              <span className="text-sm font-black text-purple-700 tabular-nums">
                {github.commits_this_week}
              </span>
            </div>
            <div className="p-2 rounded-xl bg-white border border-slate-100 shadow-xs">
              <span className="text-[10px] text-slate-400 font-semibold block">Repo Audit</span>
              <span className="text-sm font-black text-emerald-700 tabular-nums">
                {github.audit_score}%
              </span>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-200/50">
            <span>Repositories: {github.total_repos ?? 0} · PRs: {github.active_prs ?? 0}</span>
            {github.username ? (
              <a
                href={`https://github.com/${github.username}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-purple-600 hover:text-purple-700 font-semibold flex items-center gap-1"
              >
                <span>Profile</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span className="text-slate-400">Link in Career Hub</span>
            )}
          </div>
        </div>

        {/* LinkedIn Card */}
        <div className="p-4 rounded-2xl bg-blue-50/50 border border-blue-100/70 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-xs">
                <Linkedin className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-xs text-slate-900 block leading-tight">LinkedIn Brand</span>
                <span className="text-[10px] text-blue-700 font-semibold">
                  {linkedin.connected ? 'Verified Profile' : 'Pending Setup'}
                </span>
              </div>
            </div>
            <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded-md">
              Score: {linkedin.profile_score ?? 0}%
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="p-2 rounded-xl bg-white border border-blue-100 shadow-xs">
              <span className="text-[10px] text-slate-400 font-semibold block">Network</span>
              <span className="text-sm font-black text-slate-900 tabular-nums">
                {linkedin.connections_count ?? 0}
              </span>
            </div>
            <div className="p-2 rounded-xl bg-white border border-blue-100 shadow-xs">
              <span className="text-[10px] text-slate-400 font-semibold block">Posts (Wk)</span>
              <span className="text-sm font-black text-blue-700 tabular-nums">
                {linkedin.weekly_posts_count ?? 0}
              </span>
            </div>
            <div className="p-2 rounded-xl bg-white border border-blue-100 shadow-xs">
              <span className="text-[10px] text-slate-400 font-semibold block">Reach Index</span>
              <span className="text-sm font-black text-emerald-700 tabular-nums">
                {linkedin.recruiter_reach_index ?? 0}/100
              </span>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-blue-200/50">
            <span className="text-slate-600 font-semibold flex items-center gap-1">
              <CheckCircle2 className={`w-3 h-3 ${linkedin.headline_optimized ? 'text-emerald-600' : 'text-slate-400'}`} />
              {linkedin.headline_optimized ? 'Headline & Badges Audited' : 'Optimization Pending'}
            </span>
            {linkedin.profile_url ? (
              <a
                href={linkedin.profile_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1"
              >
                <span>View Feed</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span className="text-slate-400">Link in Profile</span>
            )}
          </div>
        </div>
      </div>

      {/* 7-Day Consistency Heatmap / Bubbles */}
      <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-bold text-slate-700">7-Day Consistency Rhythm</span>
          <span className="text-slate-400">Green = Code Pushed · Blue = Network Post</span>
        </div>
        <div className="flex items-center justify-between gap-1 sm:gap-2">
          {daily_consistency && daily_consistency.length > 0 ? (
            daily_consistency.map((item: any, idx: number) => {
              const hasCommits = item.github_commits > 0;
              const hasPost = item.linkedin_active;
              const dayLabel = new Date(item.date).toLocaleDateString('en-US', { weekday: 'short' });
              return (
                <div key={idx} className="flex-1 text-center space-y-1">
                  <div
                    className={`h-8 rounded-xl flex items-center justify-center font-bold text-[10px] transition-all shadow-xs ${
                      hasCommits
                        ? 'bg-emerald-500 text-white'
                        : hasPost
                        ? 'bg-blue-500 text-white'
                        : 'bg-slate-200/80 text-slate-400'
                    }`}
                    title={`${item.date}: ${item.github_commits} commits, LinkedIn: ${hasPost ? 'Active' : 'None'}`}
                  >
                    {hasCommits ? `${item.github_commits}c` : hasPost ? 'in' : '—'}
                  </div>
                  <span className="text-[10px] text-slate-400 block font-medium">{dayLabel}</span>
                </div>
              );
            })
          ) : (
            <div className="w-full py-2 text-center text-[11px] text-slate-400">
              No activity logged in the last 7 days yet. Sync GitHub & LinkedIn to begin tracking.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
