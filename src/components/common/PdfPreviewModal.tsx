import React, { useEffect, useState, useCallback } from 'react';
import { getAuthToken } from '../../services/api.ts';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import {
  X,
  Download,
  ExternalLink,
  FileText,
  AlertCircle,
  Maximize2,
  Minimize2,
  RefreshCw,
  BookOpen,
  User,
} from 'lucide-react';

export interface PdfPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: string;
  courseTitle?: string;
  uploadedBy?: string;
  onDownload?: () => Promise<void> | void;
  isDownloading?: boolean;
}

function isSafeExternalHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  fileUrl,
  fileName,
  fileSize,
  courseTitle,
  uploadedBy,
  onDownload,
  isDownloading = false,
}) => {
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);
  const [sourceKind, setSourceKind] = useState<'blob' | 'external' | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<'page-width' | '100' | '125' | '150'>('page-width');

  const loadPreview = useCallback(async () => {
    if (!isOpen || !fileUrl) return;

    setIsLoading(true);
    setErrorMsg(null);

    let createdBlobUrl: string | null = null;

    try {
      const trimmed = fileUrl.trim();

      if (trimmed.startsWith('blob:')) {
        setViewerSrc(trimmed);
        setSourceKind('blob');
        return;
      }

      if (trimmed.startsWith('data:application/pdf')) {
        setViewerSrc(trimmed);
        setSourceKind('blob');
        return;
      }

      // Authenticated backend endpoint -> fetch with Bearer token & stream into a safe PDF Blob URL
      if (trimmed.startsWith('/api/')) {
        const inlineEndpoint = trimmed.includes('?') ? `${trimmed}&inline=1` : `${trimmed}?inline=1`;
        const token = getAuthToken();
        const resp = await fetch(inlineEndpoint, {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });

        if (!resp.ok) {
          let message = 'Unable to load PDF preview from server.';
          try {
            const errJson = await resp.json();
            if (errJson?.error) message = errJson.error;
          } catch {
            // fallback message
          }
          throw new Error(message);
        }

        const contentType = (resp.headers.get('Content-Type') || '').toLowerCase();
        const buffer = await resp.arrayBuffer();
        const headerBytes = new Uint8Array(buffer.slice(0, 5));
        const magic = String.fromCharCode(...headerBytes);

        if (!contentType.includes('pdf') && magic !== '%PDF-') {
          throw new Error(
            'This stored file is not a binary PDF document. Use Download to save the original file format.'
          );
        }

        const pdfBlob = new Blob([buffer], { type: 'application/pdf' });
        createdBlobUrl = URL.createObjectURL(pdfBlob);
        setViewerSrc(createdBlobUrl);
        setSourceKind('blob');
        return;
      }

      // External HTTPS/HTTP document URL
      if (isSafeExternalHttpUrl(trimmed)) {
        setViewerSrc(trimmed);
        setSourceKind('external');
        return;
      }

      throw new Error('Unsupported or unsafe PDF URL. Please use the Download button instead.');
    } catch (err: any) {
      setViewerSrc(null);
      setSourceKind(null);
      setErrorMsg(err?.message || 'Unable to render an inline preview for this document.');
    } finally {
      setIsLoading(false);
    }

    return () => {
      if (createdBlobUrl) {
        URL.revokeObjectURL(createdBlobUrl);
      }
    };
  }, [isOpen, fileUrl]);

  useEffect(() => {
    if (!isOpen) {
      setViewerSrc((prev) => {
        if (prev && prev.startsWith('blob:') && fileUrl && !fileUrl.startsWith('blob:')) {
          URL.revokeObjectURL(prev);
        }
        return null;
      });
      setErrorMsg(null);
      return;
    }

    let active = true;
    let localRevokeUrl: string | null = null;

    const run = async () => {
      if (!fileUrl) {
        setErrorMsg('No PDF file URL is attached to this resource.');
        return;
      }

      setIsLoading(true);
      setErrorMsg(null);
      try {
        const trimmed = fileUrl.trim();
        if (trimmed.startsWith('blob:') || trimmed.startsWith('data:application/pdf')) {
          if (active) {
            setViewerSrc(trimmed);
            setSourceKind('blob');
          }
          return;
        }

        if (trimmed.startsWith('/api/')) {
          const inlineEndpoint = trimmed.includes('?') ? `${trimmed}&inline=1` : `${trimmed}?inline=1`;
          const token = getAuthToken();
          const resp = await fetch(inlineEndpoint, {
            credentials: 'include',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
          });

          if (!resp.ok) {
            let message = 'Unable to load PDF preview from server.';
            try {
              const errJson = await resp.json();
              if (errJson?.error) message = errJson.error;
            } catch {
              // ignore
            }
            throw new Error(message);
          }

          const contentType = (resp.headers.get('Content-Type') || '').toLowerCase();
          const buffer = await resp.arrayBuffer();
          const headerBytes = new Uint8Array(buffer.slice(0, 5));
          const magic = String.fromCharCode(...headerBytes);

          if (!contentType.includes('pdf') && magic !== '%PDF-') {
            throw new Error(
              'This stored file is not a binary PDF document. Click Download PDF to save the file directly.'
            );
          }

          const pdfBlob = new Blob([buffer], { type: 'application/pdf' });
          localRevokeUrl = URL.createObjectURL(pdfBlob);
          if (active) {
            setViewerSrc(localRevokeUrl);
            setSourceKind('blob');
          }
          return;
        }

        if (isSafeExternalHttpUrl(trimmed)) {
          if (active) {
            setViewerSrc(trimmed);
            setSourceKind('external');
          }
          return;
        }

        throw new Error('Unsupported or unsafe PDF URL. Please download the file directly.');
      } catch (err: any) {
        if (active) {
          setViewerSrc(null);
          setSourceKind(null);
          setErrorMsg(err?.message || 'Unable to load PDF preview.');
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    run();

    return () => {
      active = false;
      if (localRevokeUrl) {
        URL.revokeObjectURL(localRevokeUrl);
      }
    };
  }, [isOpen, fileUrl]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const iframeUrl = viewerSrc
    ? sourceKind === 'blob'
      ? `${viewerSrc}#toolbar=1&navpanes=0&zoom=${zoomLevel}`
      : viewerSrc
    : null;

  const handleOpenExternal = () => {
    if (viewerSrc && sourceKind === 'external' && isSafeExternalHttpUrl(viewerSrc)) {
      openExternalUrl(viewerSrc);
    } else if (viewerSrc && sourceKind === 'blob') {
      openExternalUrl(viewerSrc);
    } else if (fileUrl && isSafeExternalHttpUrl(fileUrl)) {
      openExternalUrl(fileUrl);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`PDF Preview: ${title}`}
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div
        className={`relative z-10 w-full bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col transition-all duration-200 ${
          isExpanded ? 'max-w-7xl h-[92vh]' : 'max-w-5xl h-[86vh]'
        }`}
      >
        {/* Top Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 border border-rose-200/70 dark:border-rose-900/40">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight truncate">
                {title}
              </h3>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {courseTitle && (
                  <>
                    <span className="inline-flex items-center gap-1 font-semibold text-purple-700 dark:text-purple-300">
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{courseTitle}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                {uploadedBy && (
                  <>
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5" />
                      <span>{uploadedBy}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span className="font-mono text-[11px] truncate max-w-[220px]">
                  {fileName || subtitle || 'PDF Document'}
                </span>
                {fileSize && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-[11px]">{fileSize}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {/* Zoom Preset Selector */}
            <div className="hidden md:flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-700 text-[11px] font-bold">
              {(
                [
                  { id: 'page-width', label: 'Fit' },
                  { id: '100', label: '100%' },
                  { id: '125', label: '125%' },
                  { id: '150', label: '150%' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setZoomLevel(preset.id)}
                  className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    zoomLevel === preset.id
                      ? 'bg-white dark:bg-slate-900 text-purple-700 dark:text-purple-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              className="p-2 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              title={isExpanded ? 'Restore modal size' : 'Expand viewer'}
              aria-label={isExpanded ? 'Restore modal size' : 'Expand viewer'}
            >
              {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {onDownload && (
              <button
                type="button"
                onClick={() => onDownload()}
                disabled={isDownloading}
                className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isDownloading ? 'Downloading...' : 'Download PDF'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Close preview"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Document Preview Stage */}
        <div className="flex-1 bg-slate-100 dark:bg-slate-950 relative overflow-hidden flex flex-col">
          {isLoading ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="w-10 h-10 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mb-3" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Preparing secure PDF preview...
              </p>
              <p className="text-[11px] text-slate-500 mt-1">
                Verifying course access and loading document pages
              </p>
            </div>
          ) : errorMsg ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-md mx-auto space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 flex items-center justify-center">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Inline Preview Unavailable
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{errorMsg}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={loadPreview}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Preview</span>
                </button>
                {onDownload && (
                  <button
                    type="button"
                    onClick={() => onDownload()}
                    disabled={isDownloading}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isDownloading ? 'Downloading...' : 'Download File'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : iframeUrl ? (
            <iframe
              key={`${iframeUrl}-${zoomLevel}`}
              src={iframeUrl}
              title={title}
              className="w-full h-full border-0 bg-white"
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500">
              No PDF preview loaded.
            </div>
          )}
        </div>

        {/* Bottom Action Footer */}
        <div className="px-5 sm:px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {sourceKind === 'external'
              ? 'External document host: if framing is restricted by the publisher, open in a new tab or download directly.'
              : 'Preview verified against your enrolled course access before download.'}
          </span>

          <div className="flex items-center gap-2 shrink-0">
            {viewerSrc && (
              <button
                type="button"
                onClick={handleOpenExternal}
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Full Screen</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PdfPreviewModal;
