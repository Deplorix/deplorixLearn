import React, { useState } from 'react';
import { ShieldCheck, Check, Save } from 'lucide-react';
import { Role } from '../../types/index.ts';

export const SuperAdminPermissionsPage: React.FC = () => {
  const [permissions, setPermissions] = useState<Record<Role, string[]>>({
    SUPER_ADMIN: [
      'users.view', 'users.create', 'users.edit', 'users.suspend', 'users.delete',
      'roles.manage', 'permissions.manage',
      'students.view', 'students.create', 'students.edit', 'students.suspend',
      'mentors.view', 'mentors.create', 'mentors.edit', 'mentors.suspend',
      'courses.view', 'courses.create', 'courses.edit', 'courses.publish',
      'batches.view', 'batches.create', 'batches.edit',
      'crm.view', 'crm.manage', 'crm.reassign',
      'payments.view', 'payments.create', 'payments.refund',
      'finance.view', 'finance.export',
      'projects.review', 'certificates.issue', 'certificates.revoke',
      'reports.view', 'reports.export',
      'audit.view', 'settings.manage'
    ],
    ADMIN: [
      'students.view', 'students.create', 'students.edit', 'students.suspend',
      'mentors.view', 'mentors.create', 'mentors.edit', 'mentors.suspend',
      'courses.view', 'courses.create', 'courses.edit', 'courses.publish',
      'batches.view', 'batches.create', 'batches.edit',
      'classes.schedule', 'attendance.view',
      'projects.view', 'certificates.issue',
      'payments.view', 'reports.view', 'reports.export'
    ],
    MENTOR: [
      'students.assigned_view', 'classes.view', 'classes.create', 'classes.start',
      'attendance.mark', 'assignments.review', 'assessments.review',
      'projects.review', 'messages.send', 'meetings.schedule'
    ],
    BDE: [
      'crm.leads_view', 'crm.claim', 'crm.create', 'crm.update',
      'counselling.log', 'payments.create_link', 'payments.view_own'
    ],
    STUDENT: [
      'courses.view_enrolled', 'modules.view', 'lessons.complete',
      'quizzes.attempt', 'assignments.submit', 'assessments.attempt',
      'projects.submit', 'attendance.view_own', 'career.manage_resume',
      'career.manage_portfolio', 'certificates.view_own',
      'messages.send_mentor', 'meetings.attend', 'ai.learn'
    ]
  });

  const [saved, setSaved] = useState(false);

  const permissionList = [
    { cat: 'Identity & Access', keys: ['users.view', 'users.create', 'users.edit', 'users.suspend', 'roles.manage'] },
    { cat: 'Academic Management', keys: ['students.view', 'students.create', 'mentors.view', 'mentors.create', 'courses.create', 'batches.create'] },
    { cat: 'Faculty & Reviews', keys: ['classes.create', 'attendance.mark', 'assignments.review', 'projects.review', 'certificates.issue'] },
    { cat: 'Admissions & CRM', keys: ['crm.leads_view', 'crm.claim', 'counselling.log', 'payments.create_link', 'payments.view'] },
    { cat: 'Finance & Compliance', keys: ['finance.view', 'finance.export', 'audit.view', 'settings.manage'] },
  ];

  const toggle = (role: Role, key: string) => {
    if (role === 'SUPER_ADMIN') return; // Super admin always has all
    setPermissions(prev => {
      const current = prev[role] || [];
      const updated = current.includes(key)
        ? current.filter(k => k !== key)
        : [...current, key];
      return { ...prev, [role]: updated };
    });
  };

  const roles: Role[] = ['SUPER_ADMIN', 'ADMIN', 'MENTOR', 'BDE', 'STUDENT'];

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Access Control Matrix</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Role-Based Authorization Matrix (RBAC)
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Enforce granular principle of least privilege across endpoints and UI actions.
          </p>
        </div>

        <button
          onClick={() => {
            setSaved(true);
            setTimeout(() => setSaved(false), 2000);
          }}
          className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-xs flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          <span>{saved ? 'Saved to Security Policy ✓' : 'Save Policies'}</span>
        </button>
      </div>

      <div className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 overflow-x-auto">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="py-3 px-4 font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                Operation / Domain Action
              </th>
              {roles.map((r) => (
                <th key={r} className="py-3 px-4 text-center font-bold text-slate-900 uppercase tracking-wider text-[11px]">
                  {r.replace('_', ' ')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {permissionList.map((cat) => (
              <React.Fragment key={cat.cat}>
                <tr className="bg-slate-50/70">
                  <td colSpan={6} className="py-2.5 px-4 font-bold text-purple-900 text-xs uppercase tracking-wider">
                    {cat.cat}
                  </td>
                </tr>
                {cat.keys.map((perm) => (
                  <tr key={perm} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                      {perm}
                    </td>
                    {roles.map((r) => {
                      const hasPerm = (permissions[r] || []).includes(perm) || r === 'SUPER_ADMIN';
                      return (
                        <td key={r} className="py-3 px-4 text-center">
                          <button
                            type="button"
                            disabled={r === 'SUPER_ADMIN'}
                            onClick={() => toggle(r, perm)}
                            className={`w-6 h-6 rounded-lg inline-flex items-center justify-center transition-all ${
                              hasPerm
                                ? 'bg-purple-600 text-white'
                                : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
                            }`}
                          >
                            {hasPerm && <Check className="w-3.5 h-3.5" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
