import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { ProgressBar } from '../../components/common/ProgressBar.tsx';
import { StudentLifecycleModal } from '../../components/StudentLifecycleModal.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import { Users, Search, AlertTriangle, ArrowRight, BookOpen, Calendar, Award, Sparkles } from 'lucide-react';

export const MentorStudentsPage: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [isDetailModal, setIsDetailModal] = useState(false);

  useEffect(() => {
    fetchStudents();
  }, [search]);

  const fetchStudents = async () => {
    setIsLoading(true);
    try {
      const data = await api.getStudents({ search });
      setStudents(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenStudent = (stu: any) => {
    setSelectedStudentId(stu.user_id || stu.id);
    setIsDetailModal(true);
  };

  if (isLoading && students.length === 0) {
    return (
      <LoadingProgressScreen
        title="Loading Student Roster"
        subtitle="Fetching assigned student profiles & progress telemetry..."
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <Users className="w-3.5 h-3.5" />
            <span>Individually Mentored Students</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Assigned Students Roster
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Track each student individually across progress, attendance, projects, and milestones.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full sm:w-64">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student or ID..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {students.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-slate-100 text-xs text-slate-400">
          No students matched or assigned yet. Students enrolled by Super Admin will appear here for individual mentor tracking.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {students.map((stu) => {
            const isAtRisk = (stu.attendance_percentage ?? 0) < 75 || (stu.course_progress ?? 0) < 40;
            return (
              <div
                key={stu.id}
                onClick={() => handleOpenStudent(stu)}
                className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 space-y-4 hover:border-purple-300 hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={stu.avatar || '/src/assets/images/avatar_student_lead_1790700069051.jpg'}
                      alt={stu.name}
                      className="w-11 h-11 rounded-full object-cover border border-purple-100 shadow-xs"
                    />
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-purple-700 transition-colors">
                        {stu.name}
                      </h3>
                      <span className="font-mono text-[10px] text-purple-600 font-semibold block">
                        {stu.deplorix_id}
                      </span>
                      {stu.course_name && (
                        <span className="text-[10px] font-semibold text-indigo-600 block">
                          {stu.course_name}
                          {stu.batch_code ? ` · ${stu.batch_code}` : ''}
                        </span>
                      )}
                    </div>
                  </div>

                  {isAtRisk ? (
                    <span className="text-[10px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md flex items-center gap-1 border border-rose-200">
                      <AlertTriangle className="w-3 h-3" /> Risk
                    </span>
                  ) : (
                    <StatusBadge status={stu.status} />
                  )}
                </div>

                {stu.batch_name && (
                  <div className="px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-100 text-[10px] text-slate-600 flex items-center justify-between gap-2">
                    <span className="font-semibold truncate">{stu.batch_name}</span>
                    {typeof stu.absent_days_count === 'number' && (
                      <span className={stu.absent_days_count > 0 ? 'text-rose-600 font-bold shrink-0' : 'text-emerald-600 font-bold shrink-0'}>
                        {stu.absent_days_count} Absent
                      </span>
                    )}
                  </div>
                )}

                <div className="space-y-2 pt-1 text-xs">
                  <div>
                    <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                      <span>Course Progress</span>
                      <span className="font-bold text-slate-800 tabular-nums">{stu.course_progress ?? 0}%</span>
                    </div>
                    <ProgressBar value={stu.course_progress ?? 0} height="h-1.5" color="bg-purple-600" />
                  </div>

                  <div>
                    <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                      <span>Attendance Rate</span>
                      <span className="font-bold text-slate-800 tabular-nums">{stu.attendance_percentage ?? 0}%</span>
                    </div>
                    <ProgressBar
                      value={stu.attendance_percentage ?? 0}
                      height="h-1.5"
                      color={(stu.attendance_percentage ?? 0) < 75 ? 'bg-rose-500' : 'bg-emerald-500'}
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                  <span>{stu.college || 'Engineering College'}</span>
                  <span className="text-purple-600 font-semibold flex items-center gap-1 group-hover:translate-x-0.5 transition-all">
                    Profile <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Complete Student Lifecycle Dossier Modal */}
      {selectedStudentId && (
        <StudentLifecycleModal
          isOpen={isDetailModal}
          onClose={() => {
            setIsDetailModal(false);
            setSelectedStudentId(null);
            fetchStudents();
          }}
          studentId={selectedStudentId}
        />
      )}
    </div>
  );
};
