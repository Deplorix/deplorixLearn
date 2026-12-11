import React from 'react';
import {
  buildDeploriXYouTubeEmbedUrl,
  buildDeploriXGoogleDrivePreviewUrl,
  isDirectVideoFileUrl,
} from '../../utils/youtube.ts';
import { formatExactDateTime, formatScheduledSlot } from '../../utils/dateTime.ts';
import { ShieldCheck, Video, Calendar, Clock, PlayCircle } from 'lucide-react';

interface DeploriXVideoPlayerProps {
  title: string;
  videoUrl?: string | null;
  courseTitle?: string;
  moduleTitle?: string;
  mentorName?: string;
  duration?: string;
  scheduledDate?: string;
  scheduledTime?: string;
  publishedAt?: string;
  compact?: boolean;
}

export const DeploriXVideoPlayer: React.FC<DeploriXVideoPlayerProps> = ({
  title,
  videoUrl,
  courseTitle,
  moduleTitle,
  mentorName,
  duration,
  scheduledDate,
  scheduledTime,
  publishedAt,
  compact = false,
}) => {
  const youtubeEmbed = buildDeploriXYouTubeEmbedUrl(videoUrl);
  const driveEmbed = !youtubeEmbed ? buildDeploriXGoogleDrivePreviewUrl(videoUrl) : null;
  const directVideo = !youtubeEmbed && !driveEmbed && isDirectVideoFileUrl(videoUrl) ? videoUrl!.trim() : null;

  const isVimeo = (() => {
    if (youtubeEmbed || driveEmbed || directVideo || !videoUrl) return null;
    try {
      const parsed = new URL(videoUrl.trim());
      if (parsed.hostname.includes('vimeo.com')) {
        const seg = parsed.pathname.split('/').filter(Boolean).pop();
        if (seg && /^\d+$/.test(seg)) {
          return `https://player.vimeo.com/video/${seg}?dnt=1&title=0&byline=0&portrait=0`;
        }
      }
      return null;
    } catch {
      return null;
    }
  })();

  const exactTimestampLabel = scheduledDate || scheduledTime
    ? formatScheduledSlot(scheduledDate, scheduledTime, publishedAt)
    : publishedAt
    ? formatExactDateTime(publishedAt)
    : null;

  return (
    <div className="rounded-2xl overflow-hidden border border-slate-800 bg-slate-950 shadow-lg">
      {/* Official DeploriX Learn Branded Player Header */}
      <div className="px-4 py-2.5 bg-gradient-to-r from-slate-950 via-purple-950/90 to-slate-950 border-b border-purple-500/25 flex flex-wrap items-center justify-between gap-2 text-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-purple-600 text-white font-black text-xs flex items-center justify-center shadow-sm shrink-0">
            D
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-tight text-white">
              <span>DeploriX</span>
              <span className="text-purple-400">Learn</span>
              {courseTitle && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-300 font-semibold truncate max-w-[180px]">{courseTitle}</span>
                </>
              )}
              {moduleTitle && (
                <>
                  <span className="text-slate-500">·</span>
                  <span className="text-purple-300 font-semibold truncate max-w-[180px]">{moduleTitle}</span>
                </>
              )}
            </div>
            <p className="text-xs font-bold text-slate-100 truncate">{title}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[10px] text-slate-300 font-medium shrink-0 tabular-nums">
          {exactTimestampLabel && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3 h-3 text-purple-400" />
              <span>{exactTimestampLabel}</span>
            </span>
          )}
          {duration && (
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Clock className="w-3 h-3 text-purple-400" />
              <span>{duration}</span>
            </span>
          )}
        </div>
      </div>

      {/* Embedded Video Canvas — Strictly In-App, No External Redirects */}
      <div className={`relative w-full ${compact ? 'aspect-video' : 'aspect-video'} bg-slate-950 flex items-center justify-center`}>
        {youtubeEmbed ? (
          <iframe
            src={youtubeEmbed}
            title={`DeploriX Learn — ${title}`}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : driveEmbed ? (
          <iframe
            src={driveEmbed}
            title={`DeploriX Learn — ${title} (Google Drive)`}
            className="w-full h-full border-0"
            allow="autoplay; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : directVideo ? (
          <video
            src={directVideo}
            controls
            controlsList="nodownload"
            className="w-full h-full bg-black object-contain"
          >
            Your browser does not support embedded video playback.
          </video>
        ) : isVimeo ? (
          <iframe
            src={isVimeo}
            title={`DeploriX Learn — ${title}`}
            className="w-full h-full border-0"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <div className="text-center p-6 space-y-2.5 max-w-sm">
            <div className="w-12 h-12 rounded-2xl bg-purple-600/20 border border-purple-500/30 text-purple-300 flex items-center justify-center mx-auto">
              <Video className="w-6 h-6" />
            </div>
            <p className="text-xs font-bold text-slate-200">
              {videoUrl ? 'Invalid or Unsupported Video URL' : 'Video Class Link Not Published Yet'}
            </p>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {videoUrl
                ? 'Only verified Google Drive, YouTube, Vimeo, or MP4 curriculum streams can play inside the DeploriX Learn Player.'
                : 'Your Admin or Faculty Mentor has not attached a Google Drive or YouTube lecture link to this session yet.'}
            </p>
          </div>
        )}
      </div>

      {/* Branded Institutional Watermark Footer */}
      <div className="px-4 py-2 bg-slate-900/95 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-purple-400 shrink-0" />
          <span className="font-semibold text-slate-300">
            Streaming Exclusively Inside DeploriX Learn Classroom
          </span>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-slate-400">
          {mentorName && <span>Instructor: {mentorName}</span>}
          {mentorName && <span>·</span>}
          <span className="inline-flex items-center gap-1 text-purple-300 font-semibold">
            <PlayCircle className="w-3 h-3" />
            <span>{driveEmbed ? 'Drive Classroom Stream' : 'Official Curriculum Player'}</span>
          </span>
        </div>
      </div>
    </div>
  );
};

export default DeploriXVideoPlayer;
