import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { AuditLog } from '../../types/index.ts';
import { Activity, ShieldCheck, Search, Clock } from 'lucide-react';

export const SuperAdminAuditLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchLogs();
  }, []);

  const fetchLogs = async () => {
    setIsLoading(true);
    try {
      const data = await api.getAuditLogs();
      setLogs(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const filtered = logs.filter(l =>
    l.action.toLowerCase().includes(search.toLowerCase()) ||
    l.user_name.toLowerCase().includes(search.toLowerCase()) ||
    l.deplorix_id.toLowerCase().includes(search.toLowerCase()) ||
    l.details.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <Activity className="w-3.5 h-3.5" />
            <span>Compliance Telemetry</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Security & Operations Audit Trail
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Immutable log recording logins, password changes, approvals, payments, and permission modifications.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search action or ID..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 overflow-hidden">
        <div className="divide-y divide-slate-100 text-xs">
          {filtered.map((log) => (
            <div key={log.id} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 p-2 rounded-xl">
              <div className="space-y-1 max-w-xl">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{log.action}</span>
                  <span className="font-mono text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded font-semibold">
                    {log.deplorix_id}
                  </span>
                  <span className="text-[10px] text-slate-500 font-semibold uppercase bg-slate-100 px-2 py-0.5 rounded">
                    {log.entity}
                  </span>
                </div>
                <p className="text-slate-600 text-[11px] leading-relaxed">{log.details}</p>
                <div className="text-[10px] text-slate-400 font-medium">
                  Actor: <strong className="text-slate-700">{log.user_name}</strong> ({log.role}) · IP: {log.ip_address}
                </div>
              </div>

              <div className="text-right text-[11px] text-slate-400 font-mono shrink-0">
                <div>{new Date(log.created_at).toLocaleTimeString()}</div>
                <div>{new Date(log.created_at).toLocaleDateString()}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
