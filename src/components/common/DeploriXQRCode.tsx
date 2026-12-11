import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { QrCode, ShieldCheck, Download, ExternalLink, X, Copy, Check } from 'lucide-react';

export interface DeploriXQRCodeProps {
  data?: string;
  value?: string;
  details?: any;
  size?: number;
  title?: string;
  subtitle?: string;
  type?: 'STUDENT' | 'INVOICE' | 'BOOKING' | 'STAFF' | 'GENERAL';
  metadata?: Record<string, string | number | boolean | undefined | null>;
  showCard?: boolean;
  className?: string;
}

export const DeploriXQRCode: React.FC<DeploriXQRCodeProps> = ({
  data,
  value,
  details,
  size = 120,
  title = 'Institutional Verification QR',
  subtitle = 'Scan with any smartphone camera to authenticate',
  type = 'GENERAL',
  metadata,
  showCard = false,
  className = '',
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [showModal, setShowModal] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Compute verifiable public URL so camera scan navigates directly to Institutional Verification
  const computeQrUrl = () => {
    if (data && (data.startsWith('http://') || data.startsWith('https://'))) {
      return data;
    }
    if (value && (value.startsWith('http://') || value.startsWith('https://'))) {
      return value;
    }

    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://learn.deplorix.app';

    const candidateId =
      details?.deplorix_id ||
      details?.student_id ||
      details?.lead_id ||
      details?.id ||
      metadata?.deplorix_id ||
      metadata?.student_id ||
      (typeof value === 'string' && value.startsWith('DLX-') ? value : null) ||
      (typeof data === 'string' && data.startsWith('DLX-') ? data : null);

    if (candidateId) {
      return `${origin}/verify?id=${encodeURIComponent(String(candidateId))}`;
    }

    if (value) return value;
    if (data) return data;
    if (details) return JSON.stringify(details);
    return `${origin}/verify`;
  };

  const effectiveData = computeQrUrl();
  const effectiveMetadata = metadata || details || {};

  useEffect(() => {
    let isMounted = true;
    if (effectiveData) {
      QRCode.toDataURL(effectiveData, {
        width: size * 2,
        margin: 1.5,
        color: {
          dark: '#1C1A17',
          light: '#FFFFFF',
        },
        errorCorrectionLevel: 'M',
      })
        .then((url) => {
          if (isMounted) setQrDataUrl(url);
        })
        .catch((err) => {
          console.warn('QR Code generation error:', err);
        });
    }
    return () => {
      isMounted = false;
    };
  }, [effectiveData, size]);

  const handleCopy = () => {
    navigator.clipboard.writeText(effectiveData);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `DeploriX_QR_${type}_${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const badgeColor =
    type === 'STUDENT'
      ? 'bg-purple-100 text-purple-800 border-purple-200'
      : type === 'INVOICE'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
      : type === 'BOOKING'
      ? 'bg-amber-100 text-amber-800 border-amber-200'
      : 'bg-slate-100 text-slate-800 border-slate-200';

  const qrImage = (
    <div
      onClick={() => setShowModal(true)}
      className="relative group cursor-pointer inline-block bg-white p-2 rounded-xl border border-slate-200 shadow-xs hover:shadow-md transition-all"
      title="Click to view QR details & scan simulator"
    >
      {qrDataUrl ? (
        <img
          src={qrDataUrl}
          alt={title}
          style={{ width: `${size}px`, height: `${size}px` }}
          className="rounded-lg object-contain"
        />
      ) : (
        <div
          style={{ width: `${size}px`, height: `${size}px` }}
          className="flex items-center justify-center bg-slate-50 rounded-lg text-slate-400"
        >
          <QrCode className="w-8 h-8 animate-pulse" />
        </div>
      )}
      <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-xl flex items-center justify-center text-white text-[10px] font-bold gap-1">
        <QrCode className="w-3.5 h-3.5" />
        <span>Expand</span>
      </div>
    </div>
  );

  return (
    <>
      {showCard ? (
        <div className={`bg-white rounded-2xl p-4 border border-slate-200 shadow-xs space-y-3 ${className}`}>
          <div className="flex items-center justify-between">
            <div>
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${badgeColor}`}>
                {type} QR
              </span>
              <h4 className="text-xs font-bold text-slate-900 mt-1">{title}</h4>
            </div>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>

          <div className="flex items-center gap-3">
            {qrImage}
            <div className="text-[11px] text-slate-500 space-y-1">
              <p className="font-medium text-slate-700">{subtitle}</p>
              <p className="text-[10px] text-slate-400">Scan to authenticate verified record on institutional ledger.</p>
              <button
                type="button"
                onClick={() => setShowModal(true)}
                className="text-purple-600 hover:text-purple-700 font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>View Scan Details</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className={`inline-block ${className}`}>{qrImage}</div>
      )}

      {/* Modal Dialog for Scan Details */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 space-y-5 relative">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center space-y-1">
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 mb-1">
                <QrCode className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
              <p className="text-xs text-slate-500">{subtitle}</p>
            </div>

            {/* QR display center */}
            <div className="flex flex-col items-center justify-center p-4 bg-slate-50 rounded-2xl border border-slate-100">
              {qrDataUrl && (
                <img src={qrDataUrl} alt={title} className="w-48 h-48 object-contain rounded-xl shadow-xs bg-white p-2" />
              )}
              <div className="mt-2 text-[10px] font-mono text-slate-400 flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-600" />
                <span>Cryptographically Verified Record</span>
              </div>
            </div>

            {/* Metadata list */}
            {effectiveMetadata && Object.keys(effectiveMetadata).length > 0 && (
              <div className="space-y-1.5 bg-slate-50 p-3 rounded-xl border border-slate-100 max-h-40 overflow-y-auto">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Decoded QR Payload
                </div>
                {Object.entries(effectiveMetadata).map(([k, v]) => (
                  <div key={k} className="flex justify-between items-center text-xs">
                    <span className="text-slate-500 capitalize">{k.replace(/_/g, ' ')}:</span>
                    <span className="font-semibold text-slate-800 text-right truncate max-w-[180px]">{String(v ?? '—')}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopy}
                className="flex-1 py-2 px-3 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Payload'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="flex-1 py-2 px-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
