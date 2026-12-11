import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useNotification } from '../../context/NotificationContext.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  UserCheck,
  Plus,
  CheckCircle2,
  Star,
  Search,
  Edit,
  BookOpen,
  Users,
  Clock,
  DollarSign
} from 'lucide-react';

export const AdminMentorsPage: React.FC = () => {
  const { error: notifyError } = useNotification();
  const [mentors, setMentors] = useState<any[]>([]);
  const [students, setStudents] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ASSIGNED' | 'UNASSIGNED'>('ALL');
  const [viewMode, setViewMode] = useState<'CARDS' | 'TABLE'>('CARDS');

  // Create Mentor Modal
  const [isCreateModal, setIsCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [experience, setExperience] = useState('8+ Years Senior Architect');
  const [expertise, setExpertise] = useState('TypeScript, React, Node.js, Distributed DBs');
  const [createdInfo, setCreatedInfo] = useState<any | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Manage / Edit Faculty Modal
  const [selectedMentor, setSelectedMentor] = useState<any | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editExperience, setEditExperience] = useState('');
  const [editExpertise, setEditExpertise] = useState('');
  const [editAvailability, setEditAvailability] = useState('');
  const [editRating, setEditRating] = useState('5.0');
  const [editHonorarium, setEditHonorarium] = useState('45000');
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [saveSuccessNotice, setSaveSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const [mentorData, stuData, courseData, batchData] = await Promise.all([
        api.getMentors().catch(() => []),
        api.getStudents({}).catch(() => []),
        api.getCourses().catch(() => []),
        api.getBatches().catch(() => []),
      ]);
      setMentors(mentorData || []);
      setStudents(stuData || []);
      setCourses(courseData || []);
      setBatches(batchData || []);
    } catch (err) {
      console.error('Failed to load faculty directory:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const openManageModal = (mentor: any) => {
    setSelectedMentor(mentor);
    setEditName(mentor.name || '');
    setEditEmail(mentor.email || '');
    setEditPhone(mentor.phone || '');
    setEditExperience(mentor.experience || '');
    setEditExpertise(Array.isArray(mentor.expertise) ? mentor.expertise.join(', ') : mentor.expertise || '');
    setEditAvailability(mentor.availability || 'Mon - Fri · 06:00 PM - 09:00 PM');
    setEditRating(String(mentor.rating || 5.0));
    setEditHonorarium(String(mentor.honorarium_rate || 45000));
    setSaveSuccessNotice(null);
  };

  const handleUpdateMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMentor) return;

    setIsSavingEdit(true);
    try {
      const updated = await api.updateMentor(selectedMentor.id, {
        name: editName.trim(),
        email: editEmail.trim(),
        phone: editPhone.trim(),
        experience: editExperience.trim(),
        expertise: editExpertise.split(',').map((s) => s.trim()).filter(Boolean),
        availability: editAvailability.trim(),
        rating: Number(editRating) || 5.0,
        honorarium_rate: Number(editHonorarium) || 45000,
      });

      setSaveSuccessNotice('Faculty mentor details and honorarium updated successfully.');
      setTimeout(() => {
        setSaveSuccessNotice(null);
        setSelectedMentor(null);
      }, 1200);

      await fetchData();
    } catch (err: any) {
      notifyError(err.message || 'Failed to update faculty mentor.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const getMentorStudents = (mentor: any) =>
    students.filter((s: any) => s.mentor_id === mentor.user_id || s.mentor_id === mentor.id);

  const getMentorBatches = (mentor: any) =>
    batches.filter(
      (b: any) =>
        b.mentor_id === mentor.user_id ||
        b.mentor_id === mentor.id ||
        (Array.isArray(mentor.assigned_batch_ids) && mentor.assigned_batch_ids.includes(b.id))
    );

  const handleCreateMentor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await api.createMentor({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        experience: experience.trim(),
        expertise: expertise.split(',').map((s) => s.trim()).filter(Boolean),
      });
      setCreatedInfo(res);
      await fetchData();
    } catch (err: any) {
      console.error(err);
      notifyError(err.message || 'Failed to create mentor.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered mentors
  const filteredMentors = mentors.filter((m) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !search ||
      m.name?.toLowerCase().includes(q) ||
      m.email?.toLowerCase().includes(q) ||
      m.deplorix_id?.toLowerCase().includes(q) ||
      (Array.isArray(m.expertise) && m.expertise.some((e: string) => e.toLowerCase().includes(q)));

    const assignedCount = getMentorStudents(m).length;
    const matchesStatus =
      statusFilter === 'ALL' ||
      (statusFilter === 'ASSIGNED' && assignedCount > 0) ||
      (statusFilter === 'UNASSIGNED' && assignedCount === 0);

    return matchesSearch && matchesStatus;
  });

  // Summary Metrics
  const totalFaculty = mentors.length;
  const activeCoursesCount = courses.length;
  const avgRating = totalFaculty > 0 ? (mentors.reduce((acc, m) => acc + (Number(m.rating) || 5.0), 0) / totalFaculty).toFixed(1) : '5.0';
  const totalClasses = mentors.reduce((acc, m) => acc + (Number(m.classes_taken) || 0), 0);

  if (isLoading && mentors.length === 0) {
    return (
      <LoadingProgressScreen
        title="Loading Academic Faculty Directory"
        subtitle="Syncing mentor assignments, classes & student rosters..."
      />
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <UserCheck className="w-3.5 h-3.5" />
            <span>Academic Faculty Administration</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Faculty Mentors & Instructors
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Oversee technical instructors, track individually assigned students, supervise sessions, and manage faculty compensation.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => {
              setCreatedInfo(null);
              setName('');
              setEmail('');
              setPhone('');
              setIsCreateModal(true);
            }}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-md shadow-purple-600/25 flex items-center gap-2 cursor-pointer transition-all"
          >
            <Plus className="w-4 h-4" />
            <span>Onboard New Faculty</span>
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Faculty</span>
            <Users className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">{totalFaculty}</div>
          <div className="text-[11px] font-semibold text-emerald-600">100% Active Mentors</div>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Mentored Students</span>
            <BookOpen className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">{students.length}</div>
          <div className="text-[11px] font-semibold text-blue-600">{activeCoursesCount} Active Courses</div>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Avg Student Rating</span>
            <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">{avgRating} / 5.0</div>
          <div className="text-[11px] font-semibold text-amber-600">Student Evaluations</div>
        </div>

        <div className="bg-white rounded-3xl p-5 shadow-xs border border-slate-100 space-y-1">
          <div className="flex items-center justify-between text-slate-400">
            <span className="text-[11px] font-bold uppercase tracking-wider">Classes Delivered</span>
            <Clock className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 tabular-nums">{totalClasses}</div>
          <div className="text-[11px] font-semibold text-emerald-600">Live Lectures Completed</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-3xl p-4 shadow-xs border border-slate-100 flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search faculty by name, ID, or tech..."
            className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-between md:justify-end">
          <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === 'ALL' ? 'bg-white text-purple-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({mentors.length})
            </button>
            <button
              onClick={() => setStatusFilter('ASSIGNED')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === 'ASSIGNED' ? 'bg-white text-purple-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Active Mentees
            </button>
            <button
              onClick={() => setStatusFilter('UNASSIGNED')}
              className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                statusFilter === 'UNASSIGNED' ? 'bg-white text-purple-700 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Available
            </button>
          </div>

          <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setViewMode('CARDS')}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                viewMode === 'CARDS' ? 'bg-white text-purple-700 shadow-2xs' : 'text-slate-500'
              }`}
            >
              Cards
            </button>
            <button
              onClick={() => setViewMode('TABLE')}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                viewMode === 'TABLE' ? 'bg-white text-purple-700 shadow-2xs' : 'text-slate-500'
              }`}
            >
              Table
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {viewMode === 'CARDS' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMentors.map((m) => {
            const menteeCount = getMentorStudents(m).length;
            return (
              <div
                key={m.id}
                className="bg-white rounded-3xl p-6 shadow-xs border border-slate-100 space-y-4 hover:border-purple-200 transition-all flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={m.avatar || '/src/assets/images/avatar_mentor_lead_1790700055705.jpg'}
                        alt={m.name}
                        className="w-12 h-12 rounded-full object-cover border border-purple-100 shadow-xs"
                      />
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{m.name}</h3>
                        <span className="font-mono text-[10px] text-purple-600 font-semibold block">
                          {m.deplorix_id}
                        </span>
                        <span className="text-[11px] text-amber-600 font-bold flex items-center gap-1">
                          <Star className="w-3 h-3 fill-amber-500" /> {m.rating} Rating
                        </span>
                      </div>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                        menteeCount > 0
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {menteeCount > 0 ? `${menteeCount} Students` : 'Available'}
                    </span>
                  </div>

                  <div className="space-y-2 text-xs text-slate-600">
                    <p className="text-[11px] text-slate-500 font-medium leading-relaxed">{m.experience}</p>
                    <div className="flex flex-wrap gap-1">
                      {(m.expertise || []).map((exp: string) => (
                        <span key={exp} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold">
                          {exp}
                        </span>
                      ))}
                    </div>

                    <div className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100 text-[11px] space-y-1">
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="flex items-center gap-1"><BookOpen className="w-3 h-3" /> Study Plan Batches:</span>
                        <span className="font-bold text-purple-700 truncate max-w-[160px]">
                          {getMentorBatches(m).length > 0
                            ? getMentorBatches(m).map((b: any) => b.code).join(', ')
                            : 'Auto-Sync Ready'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Schedule:</span>
                        <span className="font-medium text-slate-700 truncate max-w-[160px]">{m.availability || 'Mon–Fri 6PM–9PM'}</span>
                      </div>
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="flex items-center gap-1"><DollarSign className="w-3 h-3" /> Monthly Payout:</span>
                        <span className="font-bold text-slate-900 font-mono">₹{m.honorarium_rate || 45000}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <div className="text-[11px] text-slate-400 font-medium">
                    <span>{m.classes_taken || 0} Classes</span> · <span>{m.projects_reviewed || 0} Reviews</span>
                  </div>

                  <button
                    onClick={() => openManageModal(m)}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 flex items-center gap-1.5 cursor-pointer transition-all"
                  >
                    <Edit className="w-3.5 h-3.5" />
                    <span>Manage</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Detailed Table View */
        <div className="bg-white rounded-3xl shadow-xs border border-slate-100 overflow-hidden text-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100">
                <tr>
                  <th className="py-3.5 px-5">Faculty Mentor</th>
                  <th className="py-3.5 px-4">Contact Details</th>
                  <th className="py-3.5 px-4">Expertise</th>
                  <th className="py-3.5 px-4">Mentored Students</th>
                  <th className="py-3.5 px-4">Rating & Activity</th>
                  <th className="py-3.5 px-4">Honorarium</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMentors.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <img
                          src={m.avatar || '/src/assets/images/avatar_mentor_lead_1790700055705.jpg'}
                          alt={m.name}
                          className="w-9 h-9 rounded-full object-cover border border-purple-100"
                        />
                        <div>
                          <div className="font-bold text-slate-900">{m.name}</div>
                          <div className="font-mono text-[10px] text-purple-600">{m.deplorix_id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-medium">
                      <div>{m.email}</div>
                      <div className="text-slate-400 font-mono text-[11px]">{m.phone || '—'}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {(m.expertise || []).slice(0, 2).map((exp: string) => (
                          <span key={exp} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[10px] font-semibold">
                            {exp}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                        {getMentorStudents(m).length} Individual Students
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1 font-bold text-amber-600">
                        <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                        <span>{m.rating}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-medium">{m.classes_taken || 0} classes</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                      ₹{m.honorarium_rate || 45000}
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <button
                        onClick={() => openManageModal(m)}
                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 cursor-pointer transition-all"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Manage Faculty Modal */}
      {selectedMentor && (
        <Modal
          isOpen={!!selectedMentor}
          onClose={() => setSelectedMentor(null)}
          title={`Faculty Oversight: ${selectedMentor.name}`}
          subtitle={`DeploriX ID: ${selectedMentor.deplorix_id} · Individual mentorship tracking & compensation`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-5 text-xs">
            {saveSuccessNotice && (
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center gap-2 font-medium">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{saveSuccessNotice}</span>
              </div>
            )}

            {/* Bound Study Plan Batches & Assigned Students Section */}
            <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-100 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-extrabold text-purple-950 text-sm">Bound Study Plan Batches &amp; Students</h4>
                  <p className="text-[11px] text-purple-700">
                    Students are automatically bound to this mentor via their Study Plan and Cohort Batch.
                  </p>
                </div>
                <span className="text-[11px] font-bold text-purple-700 bg-purple-100 px-2.5 py-1 rounded-lg">
                  {getMentorStudents(selectedMentor).length} Assigned
                </span>
              </div>

              {getMentorBatches(selectedMentor).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {getMentorBatches(selectedMentor).map((bat: any) => (
                    <span
                      key={bat.id}
                      className="px-2.5 py-1 rounded-lg bg-white border border-purple-200 text-[10px] font-bold text-purple-800"
                    >
                      {bat.code} · {bat.name}
                    </span>
                  ))}
                </div>
              )}

              {getMentorStudents(selectedMentor).length === 0 ? (
                <div className="p-3 rounded-xl bg-white border border-slate-200 text-slate-500 text-center">
                  No students currently assigned to this mentor.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-h-48 overflow-y-auto">
                  {getMentorStudents(selectedMentor).map((stu: any) => (
                    <div key={stu.id} className="p-3 rounded-xl border bg-white border-slate-200 space-y-0.5">
                      <div className="font-bold text-xs text-slate-900">{stu.name}</div>
                      <div className="text-[10px] font-mono text-purple-700">
                        {stu.deplorix_id} · {stu.batch_code || stu.course_name || 'Study Plan'}
                      </div>
                      <div className="text-[10px] text-slate-500">Progress: {stu.course_progress ?? 0}%</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Edit Faculty Details Form */}
            <form onSubmit={handleUpdateMentor} className="space-y-3 pt-2">
              <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px]">Faculty Profile & Honorarium</h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Phone Number</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Monthly Honorarium (INR)</label>
                  <input
                    type="number"
                    value={editHonorarium}
                    onChange={(e) => setEditHonorarium(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Weekly Availability Window</label>
                <input
                  type="text"
                  value={editAvailability}
                  onChange={(e) => setEditAvailability(e.target.value)}
                  placeholder="e.g. Mon - Fri · 06:00 PM - 09:00 PM"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Experience & Background</label>
                <input
                  type="text"
                  value={editExperience}
                  onChange={(e) => setEditExperience(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Core Tech Expertise (Comma separated)</label>
                <input
                  type="text"
                  value={editExpertise}
                  onChange={(e) => setEditExpertise(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>

              <div className="pt-3 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedMentor(null)}
                  className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingEdit}
                  className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSavingEdit ? 'Saving...' : 'Save Faculty Updates'}
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}

      {/* Onboard New Faculty Modal */}
      <Modal
        isOpen={isCreateModal}
        onClose={() => setIsCreateModal(false)}
        title="Onboard Faculty Mentor"
        subtitle="Generates unique DLX-MNT ID and temporary access password."
        maxWidth="max-w-md"
      >
        {createdInfo ? (
          <div className="p-6 rounded-3xl bg-emerald-50/80 border border-emerald-200 text-center space-y-3 text-xs">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-bold text-slate-900">Faculty Account Created</h4>
            <div className="p-3 bg-white rounded-xl border border-emerald-100 font-mono text-left space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-400">DeploriX ID:</span>
                <span className="font-bold text-purple-700">{createdInfo.mentor?.deplorix_id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Temporary Password:</span>
                <span className="font-bold text-slate-900">{createdInfo.temporaryPassword}</span>
              </div>
            </div>
            <div className="pt-2">
              <button
                onClick={() => setIsCreateModal(false)}
                className="px-6 py-2 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateMentor} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Mentor Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Dr. Anand Varma"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="mentor@deplorix.com"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 97000 00000"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Experience Summary</label>
              <input
                type="text"
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                placeholder="10+ Years Cloud Infrastructure Architect"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Core Expertise (Comma separated)</label>
              <input
                type="text"
                value={expertise}
                onChange={(e) => setExpertise(e.target.value)}
                placeholder="TypeScript, Microservices, Kubernetes"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none"
              />
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsCreateModal(false)}
                className="px-4 py-2 font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl cursor-pointer"
              >
                {isSubmitting ? 'Onboarding...' : 'Onboard Faculty'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
