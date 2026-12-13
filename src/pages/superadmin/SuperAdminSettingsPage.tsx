import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { SystemSettings } from '../../types/index.ts';
import { Settings, CheckCircle2, AlertCircle, RefreshCw, Wifi, Database, Copy, CloudUpload } from 'lucide-react';

export const SuperAdminSettingsPage: React.FC = () => {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [supabaseStatus, setSupabaseStatus] = useState<any | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [isSyncingSupabase, setIsSyncingSupabase] = useState(false);
  const [supabaseNotice, setSupabaseNotice] = useState<string | null>(null);
  const [copiedSchema, setCopiedSchema] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [data, sbStatus] = await Promise.all([
        api.getSettings(),
        api.getSupabaseStatus().catch(() => null),
      ]);
      setSettings(data);
      setSupabaseStatus(sbStatus);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err?.message || 'Failed to load system settings.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefreshSupabase = async () => {
    setSupabaseNotice(null);
    try {
      const status = await api.getSupabaseStatus();
      setSupabaseStatus(status);
      setSupabaseNotice(
        (status.schema_ready ?? status.tables_ready)
          ? 'All Supabase relational tables and snapshot store are active and synchronized.'
          : `${status.active_tables?.length || 0} active table(s), ${status.missing_tables?.length || 0} missing table(s) detected.`
      );
    } catch (err: any) {
      setSupabaseNotice(err?.message || 'Unable to query Supabase status.');
    }
  };

  const handleSyncSupabaseNow = async () => {
    setIsSyncingSupabase(true);
    setSupabaseNotice(null);
    try {
      const res = await api.syncAllToSupabase();
      const status = await api.getSupabaseStatus().catch(() => supabaseStatus);
      setSupabaseStatus(status);
      setSupabaseNotice(res?.message || 'Database synced to Supabase cloud successfully.');
    } catch (err: any) {
      setSupabaseNotice(err?.message || 'Supabase sync failed.');
    } finally {
      setIsSyncingSupabase(false);
    }
  };

  const handleCopySchemaSql = async () => {
    try {
      const { sql } = await api.getSupabaseSchema();
      await navigator.clipboard.writeText(sql);
      setCopiedSchema(true);
      setSupabaseNotice('Complete PostgreSQL schema & zero-state trigger SQL copied to clipboard. Paste it into your Supabase SQL Editor and Run.');
      setTimeout(() => setCopiedSchema(false), 3000);
    } catch (err: any) {
      setSupabaseNotice(err?.message || 'Failed to copy schema SQL.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setIsSaving(true);
    setErrorMessage(null);
    try {
      await api.updateSettings(settings);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2000);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err?.message || 'Failed to save system settings.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleTestIntegration = async (provider: string) => {
    setErrorMessage(null);
    try {
      const res = await api.testIntegration(provider);
      setTestResult(`${provider}: ${res.message} (Latency: ${res.latency_ms}ms)`);
      setTimeout(() => setTestResult(null), 4000);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err?.message || `Failed to test ${provider}.`);
    }
  };

  const handleResetDemoSeed = async () => {
    setErrorMessage(null);
    try {
      const res = await api.resetSeed();
      setConfirmReset(false);
      setResetMessage(res.message);
      setTimeout(() => setResetMessage(null), 3000);
      await fetchSettings();
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err?.message || 'Failed to reset platform data.');
    }
  };

  if (isLoading || !settings) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-3 border-purple-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-semibold text-slate-500">Loading system settings...</p>
      </div>
    );
  }

  const integrationList = [
    { id: 'Razorpay Payment Gateway', key: 'razorpay_configured', active: settings.integrations.razorpay_configured },
    { id: 'Stripe Global Gateway', key: 'stripe_configured', active: settings.integrations.stripe_configured },
    { id: 'Transactional SMTP Email', key: 'smtp_email_configured', active: settings.integrations.smtp_email_configured },
    { id: 'WhatsApp Business Notifications', key: 'whatsapp_configured', active: settings.integrations.whatsapp_configured },
    { id: 'Google Meet Faculty Rooms', key: 'google_meet_configured', active: settings.integrations.google_meet_configured },
    { id: 'GitHub OAuth App', key: 'github_app_configured', active: settings.integrations.github_app_configured },
    { id: 'LinkedIn Social Verify API', key: 'linkedin_app_configured', active: settings.integrations.linkedin_app_configured },
    { id: 'Google Gemini Multimodal AI', key: 'gemini_ai_configured', active: settings.integrations.gemini_ai_configured },
  ];

  const activeCount = supabaseStatus?.active_tables?.length || 0;
  const missingCount = supabaseStatus?.missing_tables?.length || 0;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <Settings className="w-3.5 h-3.5" />
            <span>Infrastructure Governance</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            System & Provider Configurations
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Configure institutional branding, Supabase cloud persistence, and communications providers.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {confirmReset ? (
            <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 px-3 py-1.5 rounded-xl">
              <span className="text-xs font-bold text-rose-700">Confirm system reset?</span>
              <button
                onClick={handleResetDemoSeed}
                className="px-3 py-1 rounded-lg text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 cursor-pointer"
              >
                Reset Now
              </button>
              <button
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1 rounded-lg text-xs font-bold bg-white text-slate-600 border border-slate-200 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmReset(true)}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reset Platform Data</span>
            </button>
          )}
        </div>
      </div>

      {resetMessage && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4" />
          <span>{resetMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 font-bold">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {testResult && (
        <div className="p-3.5 rounded-2xl bg-purple-50 border border-purple-200 text-purple-800 text-xs flex items-center gap-2 font-mono">
          <Wifi className="w-4 h-4 text-purple-600" />
          <span>{testResult}</span>
        </div>
      )}

      {/* Supabase Cloud Persistence & Schema Governance Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-purple-100 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-purple-600" />
              <h3 className="text-base font-bold text-slate-900">Supabase Cloud Persistence &amp; Schema</h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                  supabaseStatus?.tables_ready
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : supabaseStatus?.connected
                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                {supabaseStatus?.tables_ready
                  ? 'Connected · All Tables Active'
                  : supabaseStatus?.connected
                  ? `Connected · ${missingCount} Schema Table(s) Pending`
                  : 'Disconnected / Unconfigured'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Project ID: <span className="font-mono font-bold text-slate-700">{supabaseStatus?.project_id || 'xtgitpxvtpczgyxlyqjd'}</span>
              {' · '}Active Tables: <strong className="text-emerald-700">{activeCount}</strong>
              {' · '}Missing Tables: <strong className={missingCount > 0 ? 'text-amber-700' : 'text-slate-600'}>{missingCount}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefreshSupabase}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh Status</span>
            </button>

            <button
              type="button"
              onClick={handleCopySchemaSql}
              className="px-3.5 py-2 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedSchema ? 'Schema SQL Copied ✓' : 'Copy Schema SQL'}</span>
            </button>

            <button
              type="button"
              onClick={handleSyncSupabaseNow}
              disabled={isSyncingSupabase}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>{isSyncingSupabase ? 'Syncing...' : 'Sync Database Now'}</span>
            </button>
          </div>
        </div>

        {supabaseNotice && (
          <div className="p-3 rounded-2xl bg-purple-50 border border-purple-200 text-purple-900 text-xs font-medium">
            {supabaseNotice}
          </div>
        )}

        {supabaseStatus && !(supabaseStatus.schema_ready ?? supabaseStatus.tables_ready) && Array.isArray(supabaseStatus.missing_tables) && supabaseStatus.missing_tables.length > 0 && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
            <p className="font-bold text-amber-900">
              Action Required in Supabase SQL Editor ({supabaseStatus.missing_tables.length} tables not yet created):
            </p>
            <p className="text-amber-800">
              Click <strong>Copy Schema SQL</strong> above, open your Supabase project SQL Editor, paste and run once. All students, 90-day credentials, courses, offer letters, invoices, and full DB snapshots will immediately sync to PostgreSQL.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1 max-h-24 overflow-y-auto">
              {supabaseStatus.missing_tables.map((tbl: string) => (
                <span key={tbl} className="px-2 py-0.5 rounded bg-white border border-amber-200 font-mono text-[10px] text-amber-900">
                  {tbl}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Brand Settings Form */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
          <h3 className="text-base font-bold text-slate-900">Institutional Identity</h3>
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Platform Brand Name</label>
              <input
                type="text"
                value={settings.branding.app_name}
                onChange={(e) => setSettings({
                  ...settings,
                  branding: { ...settings.branding, app_name: e.target.value }
                })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Platform Tagline</label>
              <input
                type="text"
                value={settings.branding.tagline}
                onChange={(e) => setSettings({
                  ...settings,
                  branding: { ...settings.branding, tagline: e.target.value }
                })}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Primary Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={settings.branding.primary_color}
                    onChange={(e) => setSettings({
                      ...settings,
                      branding: { ...settings.branding, primary_color: e.target.value }
                    })}
                    className="w-10 h-10 rounded-xl border border-slate-200 p-0.5"
                  />
                  <input
                    type="text"
                    value={settings.branding.primary_color}
                    readOnly
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Pass Quiz Minimum %</label>
                <input
                  type="number"
                  value={settings.academic.minimum_quiz_pass_percentage}
                  onChange={(e) => setSettings({
                    ...settings,
                    academic: { ...settings.academic, minimum_quiz_pass_percentage: Number(e.target.value) }
                  })}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={isSaving}
                className="px-6 py-2.5 font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 rounded-xl shadow-xs"
              >
                {isSaving ? 'Saving...' : saveSuccess ? 'Saved ✓' : 'Save System Settings'}
              </button>
            </div>
          </form>
        </div>

        {/* Integration Gateways */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
          <h3 className="text-base font-bold text-slate-900">External Provider Integrations</h3>
          <div className="divide-y divide-slate-100 text-xs">
            {integrationList.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="font-bold text-slate-900 block">{item.id}</span>
                  <span className={`text-[10px] font-bold uppercase ${item.active ? 'text-emerald-700' : 'text-slate-400'}`}>
                    {item.active ? 'Connected & Verified ✓' : 'Not Connected'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleTestIntegration(item.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100"
                >
                  Test Connection
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
