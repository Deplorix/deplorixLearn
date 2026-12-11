import React, { useState, useEffect, useMemo } from 'react';
import { api } from '../../services/api.ts';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import {
  Send,
  CheckCircle2,
  MessageSquare,
  CheckCheck,
  ShieldCheck,
  Sliders,
} from 'lucide-react';

interface TemplateVarSchema {
  key: string;
  label: string;
  defaultValue: string;
}

interface WhatsAppTemplateItem {
  id: string;
  name: string;
  category: string;
  description: string;
  meta_template_name: string;
  language_code: string;
  variables: TemplateVarSchema[];
  body_pattern: string;
}

export const SuperAdminWhatsAppPage: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [templates, setTemplates] = useState<WhatsAppTemplateItem[]>([]);
  const [gatewayStatus, setGatewayStatus] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Dispatch Form State
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [templateType, setTemplateType] = useState<string>('CLASS_REMINDER');
  const [templateVars, setTemplateVars] = useState<Record<string, string>>({});
  const [customText, setCustomText] = useState('');
  const [useMetaTemplate, setUseMetaTemplate] = useState(false);
  const [serverPreview, setServerPreview] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  useRealtimeRefresh(() => {
    fetchData();
  }, ['WHATSAPP', 'STUDENT', 'LEAD']);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [logsData, studentsData, leadsData, templatesData, statusData] = await Promise.all([
        api.getWhatsAppLogs().catch(() => []),
        api.getStudents().catch(() => []),
        api.getLeads().catch(() => []),
        api.getWhatsAppTemplates().catch(() => []),
        api.getWhatsAppStatus().catch(() => null),
      ]);
      setLogs(logsData || []);
      setStudents(studentsData || []);
      setLeads(leadsData || []);
      setTemplates(templatesData || []);
      setGatewayStatus(statusData);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === templateType) || templates[0],
    [templates, templateType]
  );

  // Hydrate preview from backend template engine whenever template, student, name, or variables change
  useEffect(() => {
    let active = true;
    if (customText.trim()) {
      setServerPreview(customText.trim());
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await api.previewWhatsAppTemplate({
          template_type: templateType,
          student_id: selectedStudentId || undefined,
          to_name: recipientName || undefined,
          variables: templateVars,
        });
        if (active && res?.rendered_text) {
          setServerPreview(res.rendered_text);
        }
      } catch {
        // fallback handled locally below
      }
    }, 120);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [templateType, selectedStudentId, recipientName, templateVars, customText]);

  const localFallbackPreview = useMemo(() => {
    if (customText.trim()) return customText.trim();
    if (!activeTemplate) {
      return `Hello ${recipientName || 'Fellow'}, this is an official broadcast from DeploriX Academy (+91 9945831090).`;
    }
    let text = activeTemplate.body_pattern;
    for (const v of activeTemplate.variables) {
      const val =
        templateVars[v.key] ??
        (v.key === 'student_name' && recipientName ? recipientName : v.defaultValue);
      text = text.replace(new RegExp(`\\{\\{\\s*${v.key}\\s*\\}\\}`, 'g'), val);
    }
    return text.replace(/\{\{[^}]+\}\}/g, '');
  }, [activeTemplate, templateVars, recipientName, customText]);

  const currentPreviewMessage = customText.trim() || serverPreview || localFallbackPreview;

  const handleSelectStudent = async (stu: any) => {
    const id = stu.user_id || stu.id;
    setSelectedStudentId(id);
    setRecipientName(stu.name || '');
    setRecipientPhone(stu.phone || stu.mobile || '');
    try {
      const res = await api.previewWhatsAppTemplate({
        template_type: templateType,
        student_id: id,
        to_name: stu.name || '',
      });
      if (res?.variables) {
        setTemplateVars(res.variables);
      }
      if (res?.rendered_text) {
        setServerPreview(res.rendered_text);
      }
    } catch {}
  };

  const handleSelectLead = (lead: any) => {
    setSelectedStudentId('');
    setRecipientName(lead.name || '');
    setRecipientPhone(lead.phone || lead.mobile || lead.whatsapp_number || '');
    setTemplateVars((prev) => ({
      ...prev,
      student_name: lead.name || prev.student_name || 'Fellow',
      course_title: lead.course_interest || prev.course_title || 'DeploriX Program',
    }));
  };

  const handleTemplateChange = async (newType: string) => {
    setTemplateType(newType);
    setCustomText('');
    try {
      const res = await api.previewWhatsAppTemplate({
        template_type: newType,
        student_id: selectedStudentId || undefined,
        to_name: recipientName || undefined,
      });
      if (res?.variables) {
        setTemplateVars(res.variables);
      }
      if (res?.rendered_text) {
        setServerPreview(res.rendered_text);
      }
    } catch {}
  };

  const handleDispatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientPhone.trim()) return;

    setIsSending(true);
    setSendError(null);
    try {
      await api.dispatchWhatsAppMessage({
        to_phone: recipientPhone.trim(),
        to_name: recipientName.trim() || 'Fellow',
        template_type: templateType,
        student_id: selectedStudentId || undefined,
        variables: templateVars,
        message: customText.trim() || undefined,
        use_meta_template: useMetaTemplate,
      });

      setSendSuccess(`WhatsApp message dispatched from +91 9945831090 to ${recipientPhone}!`);
      setTimeout(() => setSendSuccess(null), 4000);
      setCustomText('');
      await fetchData();
    } catch (err: any) {
      setSendError(err?.message || 'Failed to dispatch WhatsApp message.');
    } finally {
      setIsSending(false);
    }
  };

  if (isLoading) {
    return (
      <div className="py-24 text-center">
        <div className="w-10 h-10 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-xs font-semibold text-slate-500">Loading WhatsApp Business Cloud Gateway...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Header Card */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-[#128C7E] text-xs font-bold mb-2">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>WhatsApp Business Cloud API · Template Engine</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            WhatsApp Dispatch & Standardized Template Engine
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Official Company Number: <strong className="text-emerald-700 font-mono">{gatewayStatus?.sender_display || '+91 9945831090'}</strong> · Cloud API {gatewayStatus?.api_version || 'v21.0'} ({gatewayStatus?.cloud_api_configured ? 'Live Meta Cloud API Connected' : 'Local Queue + Audit Ready'})
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className={`p-3 px-4 rounded-2xl border text-left ${gatewayStatus?.cloud_api_configured ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-50 border-slate-200'}`}>
            <span className="text-[10px] font-bold text-slate-500 uppercase flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-600" />
              Cloud Gateway
            </span>
            <span className="text-xs font-black text-slate-900 block mt-0.5">
              {gatewayStatus?.cloud_api_configured ? 'META CLOUD ACTIVE' : 'QUEUE + LOG ACTIVE'}
            </span>
          </div>
          <div className="p-3 px-5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80 text-right">
            <span className="text-[10px] font-bold text-emerald-800 uppercase block">Dispatched Logs</span>
            <span className="text-2xl font-black text-emerald-700 tabular-nums">
              {logs.length} Sent
            </span>
          </div>
        </div>
      </div>

      {/* Main Split: Dispatcher Form Left, Live WhatsApp Bubble Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Dispatch Controls (6 Cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <Send className="w-4 h-4 text-emerald-600" />
              <span>Configure Standardized WhatsApp Broadcast</span>
            </h3>

            {sendSuccess && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{sendSuccess}</span>
              </div>
            )}

            {sendError && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 font-bold text-xs">
                {sendError}
              </div>
            )}

            <form onSubmit={handleDispatch} className="space-y-4 text-xs">
              {/* Template Type Selector */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Standardized Message Template ({templates.length || 8} Scenarios)
                </label>
                <div className="grid grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                  {(templates.length > 0
                    ? templates
                    : [
                        { id: 'CLASS_REMINDER', name: '10-Minute Live Class Reminder', description: 'Live Meet link & topic', category: 'ACADEMICS' },
                        { id: 'CREDENTIALS_INVOICE', name: 'Credentials & Admission Welcome', description: 'ID, password & receipt', category: 'ONBOARDING' },
                        { id: 'PROGRESS_UPDATE', name: 'Student Progress & Analytics Update', description: 'Live % progress, XP & streak', category: 'ACADEMICS' },
                        { id: 'ATTENDANCE_ALERT', name: 'Attendance Compliance Warning', description: 'Attendance regularization alert', category: 'ATTENDANCE' },
                        { id: 'MILESTONE_POST', name: '3-Day & Coding Milestone Alert', description: 'Streak & achievement alert', category: 'ACHIEVEMENT' },
                        { id: 'ASSESSMENT_RESULT', name: 'Technical Assessment Evaluation', description: 'Score & mentor feedback', category: 'ACADEMICS' },
                        { id: 'COURSE_COMPLETION', name: 'Course Completion & Certificate', description: 'Certificate ID & QR verify URL', category: 'ACHIEVEMENT' },
                        { id: 'CUSTOM', name: 'Official Admin Broadcast', description: 'Custom stamped notice', category: 'GENERAL' },
                      ] as any[]
                  ).map((tmpl) => (
                    <button
                      key={tmpl.id}
                      type="button"
                      onClick={() => handleTemplateChange(tmpl.id)}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        templateType === tmpl.id
                          ? 'bg-emerald-50 border-[#25D366] ring-1 ring-[#25D366] text-emerald-950 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="block text-[11px] font-bold truncate">{tmpl.name}</span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/80 text-slate-500">
                          {tmpl.category}
                        </span>
                      </div>
                      <span className="block text-[10px] text-slate-500 font-normal mt-0.5 line-clamp-1">
                        {tmpl.description}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Select Student / Lead */}
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
                  Auto-Hydrate Student Metrics & Phone:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {students.slice(0, 6).map((stu) => {
                    const sid = stu.user_id || stu.id;
                    const isSelected = selectedStudentId === sid;
                    return (
                      <button
                        key={stu.id}
                        type="button"
                        onClick={() => handleSelectStudent(stu)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-600 text-white font-bold'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                        }`}
                      >
                        {stu.name} ({stu.deplorix_id})
                      </button>
                    );
                  })}
                  {leads.slice(0, 3).map((lead) => (
                    <button
                      key={lead.id}
                      type="button"
                      onClick={() => handleSelectLead(lead)}
                      className="px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 text-[11px] font-medium transition-colors cursor-pointer"
                    >
                      {lead.name} (Lead)
                    </button>
                  ))}
                  {students.length === 0 && leads.length === 0 && (
                    <span className="text-xs text-slate-400 italic">No students or leads created yet. Enter details below.</span>
                  )}
                </div>
              </div>

              {/* Recipient Details */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Recipient Name</label>
                  <input
                    type="text"
                    value={recipientName}
                    onChange={(e) => {
                      setRecipientName(e.target.value);
                      setTemplateVars((p) => ({ ...p, student_name: e.target.value }));
                    }}
                    placeholder="e.g. Aarav Sharma"
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white text-xs font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">WhatsApp Phone Number</label>
                  <input
                    type="text"
                    value={recipientPhone}
                    onChange={(e) => setRecipientPhone(e.target.value)}
                    placeholder="+91 9876543210"
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white text-xs font-mono font-bold"
                  />
                </div>
              </div>

              {/* Dynamic Template Variables */}
              {activeTemplate && activeTemplate.variables.length > 0 && !customText.trim() && (
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-emerald-600" />
                      Template Parameters ({activeTemplate.meta_template_name})
                    </span>
                    <label className="flex items-center gap-1.5 text-[10px] font-semibold text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={useMetaTemplate}
                        onChange={(e) => setUseMetaTemplate(e.target.checked)}
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      Send as Approved Meta HSM Template
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {activeTemplate.variables
                      .filter((v) => v.key !== 'student_name')
                      .map((v) => (
                        <div key={v.key}>
                          <label className="block text-[10px] font-semibold text-slate-500 mb-0.5">{v.label}</label>
                          <input
                            type="text"
                            value={templateVars[v.key] ?? ''}
                            onChange={(e) =>
                              setTemplateVars((prev) => ({
                                ...prev,
                                [v.key]: e.target.value,
                              }))
                            }
                            placeholder={v.defaultValue}
                            className="w-full px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-medium"
                          />
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* Custom Override Text */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Custom Message Override (Optional)
                </label>
                <textarea
                  value={customText}
                  onChange={(e) => setCustomText(e.target.value)}
                  rows={2}
                  placeholder="Leave empty to transmit the rendered standardized template above..."
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white text-xs leading-relaxed"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSending}
                  className="w-full py-3 rounded-xl font-bold text-xs text-white bg-[#25D366] hover:bg-[#128C7E] transition-all flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>{isSending ? 'Transmitting via Cloud API (+91 9945831090)...' : 'Dispatch WhatsApp Notification'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Right Column: Live WhatsApp Bubble Simulator (6 Cols) */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-white rounded-3xl p-6 sm:p-7 shadow-sm border border-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-[#25D366] animate-pulse" />
                <h3 className="text-sm font-extrabold text-slate-900">Live WhatsApp Cloud Preview</h3>
              </div>
              <span className="text-[10px] font-mono text-slate-500 bg-slate-50 px-2 py-0.5 rounded">
                From: +91 9945831090 → {recipientPhone || 'Select recipient'}
              </span>
            </div>

            {/* Simulated Phone Container */}
            <div className="rounded-2xl overflow-hidden border border-slate-300 shadow-md">
              {/* WhatsApp App Header */}
              <div className="px-4 py-3 bg-[#075E54] text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-[#128C7E] flex items-center justify-center font-bold text-xs">
                    {(recipientName || 'D').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold leading-tight">{recipientName || 'Student Recipient'}</h4>
                    <span className="text-[10px] text-emerald-200">
                      Sender: +91 9945831090 · {activeTemplate?.meta_template_name || 'deplorix_official'}
                    </span>
                  </div>
                </div>
                <div className="text-[10px] text-emerald-200 font-mono">Cloud API v21.0</div>
              </div>

              {/* Chat Canvas */}
              <div className="p-4 sm:p-6 bg-[#EFEAE2] min-h-[340px] flex flex-col justify-end">
                <div className="max-w-md ml-auto bg-[#DCF8C6] rounded-2xl rounded-tr-none p-3.5 shadow-xs text-xs space-y-2 text-slate-900 font-sans border border-[#c1e7a5]">
                  <p className="whitespace-pre-line leading-relaxed text-[11px]">{currentPreviewMessage}</p>
                  <div className="flex items-center justify-end gap-1 text-[9px] text-slate-500 pt-1 font-mono">
                    <span>{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    <span className="text-blue-600 font-bold flex items-center">
                      <CheckCheck className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Dispatched WhatsApp Messages Audit Log Table */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">Historical Dispatched WhatsApp Messages Log</h3>
            <p className="text-xs text-slate-500">Every message dispatched from +91 9945831090 is audited locally and mirrored to Supabase.</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider text-[10px] font-bold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Phone Number</th>
                <th className="py-3 px-4">Template Scenario</th>
                <th className="py-3 px-4">Message Snippet</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4 text-right">Delivery Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="py-3.5 px-4 font-bold text-slate-900">{log.to_name}</td>
                  <td className="py-3.5 px-4 font-mono text-slate-700">{log.to_phone}</td>
                  <td className="py-3.5 px-4">
                    <span className="text-[10px] font-mono font-bold bg-slate-100 px-2 py-0.5 rounded text-slate-700">
                      {log.template_type}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-600 max-w-xs truncate">{log.message}</td>
                  <td className="py-3.5 px-4">
                    <span className="text-[10px] font-mono text-slate-500">
                      {log.delivery_mode || 'LOCAL_QUEUE'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-slate-400 text-[10px]">
                    {new Date(log.dispatched_at).toLocaleString()}
                  </td>
                  <td className="py-3.5 px-4 text-right">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md inline-flex items-center gap-1 ${
                        log.status === 'READ'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      <CheckCheck className="w-3 h-3" />
                      <span>{log.status}</span>
                    </span>
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                    No WhatsApp messages dispatched yet. Select a template and send your first notification above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
