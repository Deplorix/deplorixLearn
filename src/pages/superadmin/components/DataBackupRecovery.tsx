import React, { useState, useEffect } from 'react';
import { api } from '../../../services/api.ts';
import { useAuth } from '../../../context/AuthContext.tsx';
import {
  Database,
  Download,
  Upload,
  FileText,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ShieldCheck,
  RefreshCw,
  Copy,
  Check,
  ArrowRight,
  HardDrive,
  Users,
  BookOpen,
  Archive,
  History,
} from 'lucide-react';

interface DataBackupRecoveryProps {
  onNavigate?: (path: string) => void;
  standalone?: boolean;
}

export const DataBackupRecovery: React.FC<DataBackupRecoveryProps> = ({
  onNavigate,
  standalone = false,
}) => {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'export' | 'import' | 'audit'>('export');

  // Export State
  const [exportEntity, setExportEntity] = useState<'users' | 'courses' | 'all'>('users');
  const [exportFormat, setExportFormat] = useState<'json' | 'csv'>('json');
  const [isExporting, setIsExporting] = useState(false);
  const [exportPreview, setExportPreview] = useState<any>(null);
  const [isCopied, setIsCopied] = useState(false);

  // Import State
  const [importEntity, setImportEntity] = useState<'users' | 'courses'>('users');
  const [importFormat, setImportFormat] = useState<'json' | 'csv'>('json');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [rawData, setRawData] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [importResult, setImportResult] = useState<any>(null);
  const [importError, setImportError] = useState<string | null>(null);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const fetchLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const logs = await api.getBackupLogs();
      setAuditLogs(logs);
    } catch {
      // quiet
    } finally {
      setIsLoadingLogs(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  // Handle Export Operation
  const handleExport = async (downloadToFile = true) => {
    setIsExporting(true);
    setExportPreview(null);
    try {
      if (downloadToFile) {
        // Direct browser file download
        const url = `/api/backup/export?type=${exportEntity}&format=${exportFormat}&download=true`;
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `deplorix_backup_${exportEntity}_${Date.now()}.${exportFormat}`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        showToast(`Disaster recovery backup for ${exportEntity.toUpperCase()} initiated successfully.`);
      }

      // Also fetch payload to show live metadata preview
      const previewData = await api.exportBackup(exportEntity, exportFormat);
      setExportPreview(previewData);
      fetchLogs();
    } catch (err: any) {
      showToast(err.message || 'Failed to export backup data.');
    } finally {
      setIsExporting(false);
    }
  };

  // Handle Copy to Clipboard
  const handleCopyPreview = () => {
    if (!exportPreview) return;
    const textToCopy = typeof exportPreview === 'string'
      ? exportPreview
      : JSON.stringify(exportPreview, null, 2);
    navigator.clipboard.writeText(textToCopy);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
    showToast('Export payload copied to clipboard.');
  };

  // File Upload Handling
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.name.endsWith('.csv')) {
      setImportFormat('csv');
    } else if (file.name.endsWith('.json')) {
      setImportFormat('json');
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setRawData(content || '');
      setImportResult(null);
      setImportError(null);
    };
    reader.readAsText(file);
  };

  // Handle Import Operation
  const handleImport = async () => {
    if (!rawData.trim()) {
      setImportError('Please upload a file or paste backup data before proceeding.');
      return;
    }

    setIsImporting(true);
    setImportError(null);
    setImportResult(null);

    try {
      const res = await api.importBackup({
        type: importEntity,
        format: importFormat,
        mode: importMode,
        rawData: rawData.trim(),
      });
      setImportResult(res);
      showToast(res.message || 'Data imported and redundancy ledger updated!');
      fetchLogs();
    } catch (err: any) {
      setImportError(err.message || 'Import failed. Check format and required fields.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className={`space-y-6 ${standalone ? 'max-w-6xl mx-auto' : ''}`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 border border-slate-700 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative overflow-hidden">
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Administrator Disaster Recovery & Data Redundancy</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            Secure Data Backup & Recovery Studio
          </h1>
          <p className="text-xs text-slate-500 max-w-2xl leading-relaxed">
            Generate verifiable JSON and CSV database archives for student cohorts, mentors, staff, and curriculum LMS catalogs. All operations are rate-limited, cryptographically hashed, and audited.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 relative z-10">
          <div className="p-3 px-4 rounded-2xl bg-emerald-50 border border-emerald-200/60 text-center">
            <span className="text-[10px] font-bold uppercase text-emerald-700 block">Redundancy Status</span>
            <span className="text-xs font-extrabold text-emerald-800 flex items-center justify-center gap-1.5 mt-0.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              100% Synced
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          onClick={() => setActiveTab('export')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'export'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Download className="w-4 h-4" />
          <span>Export Backup Archive</span>
        </button>

        <button
          onClick={() => setActiveTab('import')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'import'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Upload className="w-4 h-4" />
          <span>Import & Disaster Recovery</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('audit');
            fetchLogs();
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'audit'
              ? 'bg-purple-600 text-white shadow-xs'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Backup Audit Stream ({auditLogs.length})</span>
        </button>
      </div>

      {/* TAB 1: EXPORT */}
      {activeTab === 'export' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-6">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Database className="w-4 h-4 text-purple-600" />
              <span>Configure Export Target</span>
            </h3>

            {/* Entity Selection */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
                Target Entity
              </label>
              <div className="space-y-2">
                {[
                  { id: 'users', label: 'Users & Profiles', desc: 'Students, Mentors, BDEs, Admins', icon: Users },
                  { id: 'courses', label: 'Course Catalog & LMS', desc: 'Curriculum, modules & prices', icon: BookOpen },
                  { id: 'all', label: 'Full System Snapshot', desc: 'Composite JSON of all collections', icon: Archive },
                ].map((item) => (
                  <div
                    key={item.id}
                    onClick={() => {
                      setExportEntity(item.id as any);
                      if (item.id === 'all') setExportFormat('json');
                    }}
                    className={`p-3.5 rounded-2xl border cursor-pointer transition-all flex items-start gap-3 ${
                      exportEntity === item.id
                        ? 'border-purple-600 bg-purple-50/50 text-purple-900 ring-2 ring-purple-600/20'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    <item.icon className={`w-5 h-5 shrink-0 mt-0.5 ${exportEntity === item.id ? 'text-purple-600' : 'text-slate-400'}`} />
                    <div>
                      <h4 className="text-xs font-bold">{item.label}</h4>
                      <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Format Selection */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
                Archive Format
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setExportFormat('json')}
                  className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
                    exportFormat === 'json'
                      ? 'border-purple-600 bg-purple-50/60 text-purple-900 font-bold'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <FileText className="w-5 h-5 text-purple-600" />
                  <span className="text-xs">JSON Backup</span>
                </button>

                <button
                  type="button"
                  disabled={exportEntity === 'all'}
                  onClick={() => setExportFormat('csv')}
                  className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
                    exportFormat === 'csv'
                      ? 'border-emerald-600 bg-emerald-50/60 text-emerald-900 font-bold'
                      : exportEntity === 'all'
                      ? 'opacity-40 cursor-not-allowed border-slate-200'
                      : 'border-slate-200 hover:border-slate-300 text-slate-600'
                  }`}
                >
                  <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                  <span className="text-xs">CSV Spreadsheet</span>
                </button>
              </div>
            </div>

            {/* Export Action Buttons */}
            <div className="space-y-2.5 pt-2">
              <button
                type="button"
                onClick={() => handleExport(true)}
                disabled={isExporting}
                className="w-full py-3 px-4 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 active:bg-purple-800 transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isExporting ? 'Generating Archive...' : 'Download Backup File'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleExport(false)}
                disabled={isExporting}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <HardDrive className="w-4 h-4 text-slate-500" />
                <span>Inspect Redundancy Preview</span>
              </button>
            </div>
          </div>

          {/* Right Col: Live Export Preview & Checksum Verification */}
          <div className="lg:col-span-2 bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4 flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Archive Inspection & Tamper Checksum</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Verify cryptographic integrity before saving to cold storage.
                </p>
              </div>

              {exportPreview && (
                <button
                  onClick={handleCopyPreview}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isCopied ? 'Copied!' : 'Copy Payload'}</span>
                </button>
              )}
            </div>

            {exportPreview ? (
              <div className="space-y-3 flex-1 flex flex-col">
                {/* Envelope Metadata Pills */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Records Count</span>
                    <span className="text-sm font-bold text-slate-800">
                      {exportPreview.records_count || (Array.isArray(exportPreview) ? exportPreview.length : 'N/A')}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Format</span>
                    <span className="text-sm font-bold text-slate-800 uppercase">{exportFormat}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 col-span-2">
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">SHA-256 Checksum</span>
                    <span className="text-[11px] font-mono font-bold text-purple-700 truncate block">
                      {exportPreview.checksum || 'Computed on transmission'}
                    </span>
                  </div>
                </div>

                {/* Raw Code Preview */}
                <div className="flex-1 min-h-[300px] max-h-[460px] overflow-auto bg-slate-900 text-slate-200 rounded-2xl p-4 font-mono text-xs leading-relaxed border border-slate-800">
                  <pre>
                    {typeof exportPreview === 'string'
                      ? exportPreview
                      : JSON.stringify(exportPreview, null, 2)}
                  </pre>
                </div>
              </div>
            ) : (
              <div className="flex-1 min-h-[350px] flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-slate-100 rounded-2xl space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center">
                  <Archive className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-slate-700">No Export Preview Loaded</h4>
                  <p className="text-xs text-slate-400 max-w-sm mt-1">
                    Click "Download Backup File" or "Inspect Redundancy Preview" to fetch an authenticated snapshot.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: IMPORT & DISASTER RECOVERY */}
      {activeTab === 'import' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1 bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-6">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Upload className="w-4 h-4 text-purple-600" />
              <span>Import & Restoration Controls</span>
            </h3>

            {/* Target Collection */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
                Target Entity
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImportEntity('users')}
                  className={`p-3 rounded-2xl border text-center transition-all ${
                    importEntity === 'users'
                      ? 'border-purple-600 bg-purple-50/60 text-purple-900 font-bold'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <span className="text-xs">Users Directory</span>
                </button>
                <button
                  type="button"
                  onClick={() => setImportEntity('courses')}
                  className={`p-3 rounded-2xl border text-center transition-all ${
                    importEntity === 'courses'
                      ? 'border-purple-600 bg-purple-50/60 text-purple-900 font-bold'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  <span className="text-xs">Courses Catalog</span>
                </button>
              </div>
            </div>

            {/* Format Selection */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
                Source Format
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setImportFormat('json')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold ${
                    importFormat === 'json'
                      ? 'border-purple-600 bg-purple-50 text-purple-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  JSON Payload
                </button>
                <button
                  type="button"
                  onClick={() => setImportFormat('csv')}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold ${
                    importFormat === 'csv'
                      ? 'border-purple-600 bg-purple-50 text-purple-800'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  CSV Format
                </button>
              </div>
            </div>

            {/* Collision & Recovery Mode */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
                Restoration Strategy
              </label>
              <div className="space-y-2 text-xs">
                <label className="p-3 rounded-xl border border-slate-200 flex items-start gap-2.5 cursor-pointer hover:bg-slate-50">
                  <input
                    type="radio"
                    name="importMode"
                    value="merge"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                    className="mt-0.5 text-purple-600"
                  />
                  <div>
                    <strong className="block text-slate-800">Incremental Merge (Safe)</strong>
                    <span className="text-slate-500 text-[11px]">Updates existing IDs, inserts new rows, retains other records.</span>
                  </div>
                </label>

                <label className="p-3 rounded-xl border border-amber-200 bg-amber-50/30 flex items-start gap-2.5 cursor-pointer hover:bg-amber-50/60">
                  <input
                    type="radio"
                    name="importMode"
                    value="replace"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                    className="mt-0.5 text-purple-600"
                  />
                  <div>
                    <strong className="block text-amber-900">Synchronized Upsert</strong>
                    <span className="text-amber-800 text-[11px]">Replaces collection instances matching imported data set.</span>
                  </div>
                </label>
              </div>
            </div>

            {/* File Input */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block">
                Upload Backup File
              </label>
              <input
                type="file"
                accept=".json,.csv"
                onChange={handleFileUpload}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-purple-50 file:text-purple-700 hover:file:bg-purple-100 cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={handleImport}
              disabled={isImporting}
              className="w-full py-3 px-4 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{isImporting ? 'Validating & Restoring...' : 'Commit Database Import'}</span>
            </button>
          </div>

          {/* Right Col: Raw Data Editor & Validation Summary */}
          <div className="lg:col-span-2 bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4 flex flex-col">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Paste / Edit Raw Backup Data</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Paste JSON array or CSV text, or review the file uploaded above before executing restoration.
              </p>
            </div>

            {/* Error Banner */}
            {importError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <strong>Validation Alert:</strong> {importError}
                </div>
              </div>
            )}

            {/* Success Summary Banner */}
            {importResult && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-2">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>{importResult.message}</span>
                </div>
                <div className="flex items-center gap-4 text-[11px] text-emerald-800 font-medium">
                  <span>Processed: <strong>{importResult.total_processed}</strong></span>
                  <span>Added: <strong>{importResult.added}</strong></span>
                  <span>Updated: <strong>{importResult.updated}</strong></span>
                </div>
              </div>
            )}

            <div className="flex-1 min-h-[300px]">
              <textarea
                value={rawData}
                onChange={(e) => {
                  setRawData(e.target.value);
                  setImportError(null);
                }}
                placeholder={
                  importFormat === 'json'
                    ? '[\n  {\n    "id": "usr_01",\n    "name": "Alex Vance",\n    "email": "alex@deplorix.edu",\n    "role": "STUDENT"\n  }\n]'
                    : 'id,name,email,role\nusr_01,"Alex Vance",alex@deplorix.edu,STUDENT'
                }
                className="w-full h-80 p-4 font-mono text-xs bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:border-purple-600 focus:outline-none transition-all resize-y"
              />
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BACKUP AUDIT STREAM */}
      {activeTab === 'audit' && (
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Backup & Disaster Recovery Audit Stream</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Immutable record of all export downloads, imports, and redundancy sync operations.
              </p>
            </div>

            <button
              onClick={fetchLogs}
              disabled={isLoadingLogs}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoadingLogs ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-y border-slate-100">
                <tr>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Admin Operator</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-400">
                      No disaster recovery log entries recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-purple-50 text-purple-700 border border-purple-200">
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-800">
                        {log.actor_name} ({log.actor_role})
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {log.details}
                      </td>
                      <td className="py-3 px-4 text-slate-400 whitespace-nowrap">
                        {new Date(log.timestamp).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
