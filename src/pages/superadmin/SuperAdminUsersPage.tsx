import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../services/api.ts';
import { useNotification } from '../../context/NotificationContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { User, Role } from '../../types/index.ts';
import { StatusBadge } from '../../components/common/StatusBadge.tsx';
import { Modal } from '../../components/common/Modal.tsx';
import {
  Users,
  Search,
  KeyRound,
  CheckCircle2,
  Eye,
  BookOpen,
  Phone,
  Mail,
  Trash2,
  Edit2,
  UserPlus,
} from 'lucide-react';

export const SuperAdminUsersPage: React.FC = () => {
  const { success, error: toastError } = useNotification();
  const [users, setUsers] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');

  const [inspectedUser, setInspectedUser] = useState<any | null>(null);
  const [isDossierOpen, setIsDossierOpen] = useState(false);

  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isResetModal, setIsResetModal] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);

  // Create User Modal
  const [isCreateModal, setIsCreateModal] = useState(false);
  const [isSavingUser, setIsSavingUser] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'STUDENT' as Role,
    password: '',
    course_id: 'crs_02',
    college: '',
    title: '',
  });
  const [createdCredentials, setCreatedCredentials] = useState<any | null>(null);

  // Edit User Modal
  const [isEditModal, setIsEditModal] = useState(false);
  const [editUserTarget, setEditUserTarget] = useState<any | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'STUDENT' as Role,
    status: 'ACTIVE',
    title: '',
    password: '',
  });

  const fetchDirectory = useCallback(async () => {
    setIsLoading(true);
    try {
      const [directoryUsers, students, courseList] = await Promise.all([
        api.getUsers().catch(() => []),
        api.getStudents().catch(() => []),
        api.getCourses().catch(() => []),
      ]);
      const studentByUserId = new Map((students || []).map((s: any) => [s.user_id || s.id, s]));
      const merged = (directoryUsers || []).map((u: any) => {
        const s = studentByUserId.get(u.id);
        return {
          ...u,
          college: s?.college || u.college || '',
          degree: s?.degree || '',
          course_title: s?.course_title || '',
          current_module: s?.current_module || '',
          overall_progress: s?.course_progress ?? 0,
          attendance: s?.attendance_percentage ?? 0,
          eesp_score: s?.career_readiness_score ?? 0,
          mentor_name: s?.mentor_name || 'Assigned Mentor',
          valid_until: s?.valid_until || u.access_expires_at || '',
        };
      });
      setUsers(merged);
      setCourses(courseList || []);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDirectory();
  }, [fetchDirectory]);

  useRealtimeRefresh(fetchDirectory, ['USER', 'STUDENT', 'PAYMENT']);

  const handleOpenCreate = () => {
    setCreatedCredentials(null);
    setCreateForm({
      name: '',
      email: '',
      phone: '',
      role: 'STUDENT',
      password: `DLX#${Math.floor(1000 + Math.random() * 9000)}@${new Date().getFullYear()}`,
      course_id: courses[0]?.id || 'crs_02',
      college: '',
      title: '',
    });
    setIsCreateModal(true);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.name.trim() || !createForm.email.trim()) return;
    setIsSavingUser(true);
    try {
      const res = await api.createUser({
        name: createForm.name.trim(),
        email: createForm.email.trim(),
        phone: createForm.phone.trim(),
        role: createForm.role,
        password: createForm.password.trim() || undefined,
        course_id: createForm.role === 'STUDENT' ? createForm.course_id : undefined,
        college: createForm.college.trim() || undefined,
        title: createForm.title.trim() || undefined,
      });
      setCreatedCredentials(res.credentials || { deplorix_id: res.deplorix_id, email: createForm.email, password: createForm.password });
      success(`Created ${createForm.role} (${res.deplorix_id}) and persisted to database.`);
      await fetchDirectory();
    } catch (err: any) {
      toastError(err?.message || 'Failed to create user.');
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleOpenEdit = (u: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditUserTarget(u);
    setEditForm({
      name: u.name || '',
      email: u.email || '',
      phone: u.phone || '',
      role: (u.role || 'STUDENT') as Role,
      status: u.status || 'ACTIVE',
      title: u.title || '',
      password: '',
    });
    setIsEditModal(true);
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUserTarget) return;
    setIsSavingUser(true);
    try {
      await api.updateUser(editUserTarget.id, {
        name: editForm.name.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim(),
        role: editForm.role,
        status: editForm.status,
        title: editForm.title.trim(),
        ...(editForm.password.trim() ? { password: editForm.password.trim() } : {}),
      });
      success(`Updated user ${editForm.name.trim()} (${editUserTarget.deplorix_id}).`);
      setIsEditModal(false);
      await fetchDirectory();
    } catch (err: any) {
      toastError(err?.message || 'Failed to update user.');
    } finally {
      setIsSavingUser(false);
    }
  };

  const handleDeleteUser = async (u: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (u.role === 'SUPER_ADMIN') {
      toastError('Root Super Admin account cannot be deleted.');
      return;
    }
    setIsDeleting(true);
    try {
      await api.deleteUser(u.id);
      success(`Deleted user ${u.name}`);
      setConfirmDeleteUserId(null);
      await fetchDirectory();
    } catch (err: any) {
      toastError(err.message || 'Failed to delete user.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleOpenReset = (u: User, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedUser(u);
    setResetMessage(null);
    setIsResetModal(true);
  };

  const handleExecuteReset = async () => {
    if (!selectedUser) return;
    try {
      if (selectedUser.role === 'STUDENT') {
        const res = await api.resetStudentPassword(selectedUser.id);
        setResetMessage(res.message);
      } else {
        const newPass = `DLX#${Math.floor(1000 + Math.random() * 9000)}@${new Date().getFullYear()}`;
        await api.updateUser(selectedUser.id, { password: newPass });
        setResetMessage(`Temporary password updated to: ${newPass}`);
      }
      success(`Password reset saved for ${selectedUser.name}`);
    } catch (err: any) {
      toastError(err.message || 'Password reset failed');
    }
  };

  let filtered = users;
  if (roleFilter !== 'ALL') {
    filtered = filtered.filter((u) => u.role === roleFilter);
  }
  if (search.trim()) {
    const q = search.toLowerCase();
    filtered = filtered.filter(
      (u) =>
        (u.name || '').toLowerCase().includes(q) ||
        (u.deplorix_id || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone && u.phone.includes(q))
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <Users className="w-3.5 h-3.5" />
            <span>Master User &amp; Student Directory</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Organization User Directory
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            Full live CRUD directory across Super Admin, Admin, Mentor, BDE, and Students. Every change persists across sessions.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="p-3 px-4 rounded-2xl bg-purple-50/70 border border-purple-100 text-center">
            <span className="text-[10px] font-bold uppercase text-purple-700 block">Total Directory</span>
            <span className="text-sm font-black text-purple-900">{users.length} Active</span>
          </div>
          <button
            onClick={handleOpenCreate}
            className="px-4 py-3 rounded-2xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 transition-all flex items-center gap-2 shadow-sm cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create User</span>
          </button>
        </div>
      </div>

      {/* Filter bar & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl overflow-x-auto">
          {['ALL', 'STUDENT', 'MENTOR', 'BDE', 'ADMIN', 'SUPER_ADMIN'].map((r) => (
            <button
              key={r}
              onClick={() => setRoleFilter(r)}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer ${
                roleFilter === r ? 'bg-white text-purple-700 shadow-2xs' : 'text-slate-600'
              }`}
            >
              {r.replace('_', ' ')}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, phone, email..."
            className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-purple-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
        </div>
      </div>

      {/* Directory Table */}
      <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 overflow-hidden">
        {isLoading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading directory...</div>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {filtered.length === 0 ? (
              <div className="py-16 text-center text-slate-400">No users found matching your search.</div>
            ) : (
              filtered.map((u: any) => (
                <div
                  key={u.id}
                  onClick={() => {
                    setInspectedUser(u);
                    setIsDossierOpen(true);
                  }}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-purple-50/40 p-3 rounded-2xl transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-black text-sm shrink-0">
                      {(u.name || 'U').charAt(0)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900">{u.name}</span>
                        <span className="font-mono text-[10px] text-purple-700 bg-purple-50 px-2 py-0.5 rounded font-bold">
                          {u.deplorix_id}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500 uppercase bg-slate-100 px-2 py-0.5 rounded">
                          {String(u.role || '').replace('_', ' ')}
                        </span>
                      </div>
                      <span className="text-slate-500 text-[11px] block mt-0.5">
                        {u.email} · {u.phone || 'No phone'}
                      </span>
                      {u.role === 'STUDENT' && (
                        <div className="flex items-center gap-3 text-[10px] text-slate-500 pt-1">
                          <span>Course: <strong className="text-slate-700">{u.course_title || 'Unassigned'}</strong></span>
                          <span>·</span>
                          <span>Mentor: <strong className="text-purple-700">{u.mentor_name}</strong></span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={u.status || 'ACTIVE'} />

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectedUser(u);
                        setIsDossierOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>

                    <button
                      onClick={(e) => handleOpenEdit(u, e)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-slate-500" />
                      <span>Edit</span>
                    </button>

                    <button
                      onClick={(e) => handleOpenReset(u, e)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 text-slate-400" />
                      <span>Reset</span>
                    </button>

                    {u.role !== 'SUPER_ADMIN' && (
                      confirmDeleteUserId === u.id ? (
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={(e) => handleDeleteUser(u, e)}
                            disabled={isDeleting}
                            className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-rose-600 text-white cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteUserId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-100 text-slate-600 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirmDeleteUserId(u.id);
                          }}
                          disabled={isDeleting}
                          className="p-1.5 rounded-lg text-rose-500 hover:text-rose-700 hover:bg-rose-50 border border-slate-200 cursor-pointer"
                          title="Delete User"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Create User Modal */}
      <Modal
        isOpen={isCreateModal}
        onClose={() => setIsCreateModal(false)}
        title="Provision New Organization User"
        subtitle="Creates active credentials & persists immediately to database"
        maxWidth="max-w-lg"
      >
        {createdCredentials ? (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-emerald-900">
              <div className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Account Provisioned &amp; Persisted</span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-emerald-100 font-mono space-y-1">
                <div>DeploriX ID: <strong>{createdCredentials.deplorix_id}</strong></div>
                <div>Email: <strong>{createdCredentials.email}</strong></div>
                <div>Password: <strong>{createdCredentials.password}</strong></div>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setIsCreateModal(false)}
                className="px-5 py-2 rounded-xl font-bold text-white bg-purple-600 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleCreateUser} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={createForm.name}
                  onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Role *</label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as Role })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <option value="STUDENT">STUDENT (90-day validity)</option>
                  <option value="MENTOR">MENTOR</option>
                  <option value="BDE">BDE</option>
                  <option value="ADMIN">ADMIN</option>
                  <option value="SUPER_ADMIN">SUPER ADMIN</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Mobile Number</label>
                <input
                  type="tel"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Initial Password</label>
                <input
                  type="text"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
              {createForm.role === 'STUDENT' ? (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Assigned Course</label>
                  <select
                    value={createForm.course_id}
                    onChange={(e) => setCreateForm({ ...createForm, course_id: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Designation / Title</label>
                  <input
                    type="text"
                    value={createForm.title}
                    onChange={(e) => setCreateForm({ ...createForm, title: e.target.value })}
                    placeholder="e.g. Senior Faculty Mentor"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCreateModal(false)}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingUser}
                className="px-5 py-2 rounded-xl font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 cursor-pointer"
              >
                {isSavingUser ? 'Saving...' : 'Create User'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit User Modal */}
      {editUserTarget && (
        <Modal
          isOpen={isEditModal}
          onClose={() => setIsEditModal(false)}
          title={`Edit User: ${editUserTarget.name}`}
          subtitle={`${editUserTarget.deplorix_id} · Persist updates to database & Supabase`}
          maxWidth="max-w-lg"
        >
          <form onSubmit={handleSaveEditUser} className="space-y-3.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Status</label>
                <select
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="DEACTIVATED">DEACTIVATED</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Phone</label>
                <input
                  type="tel"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-bold text-slate-700 block mb-1">Designation / Title</label>
                <input
                  type="text"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 block mb-1">Set New Password (Optional)</label>
                <input
                  type="text"
                  value={editForm.password}
                  onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  placeholder="Leave blank to keep current"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditModal(false)}
                className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingUser}
                className="px-5 py-2 rounded-xl font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 cursor-pointer"
              >
                {isSavingUser ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* User Dossier Modal */}
      {inspectedUser && (
        <Modal
          isOpen={isDossierOpen}
          onClose={() => setIsDossierOpen(false)}
          title={`User Dossier: ${inspectedUser.name}`}
          subtitle={`${inspectedUser.deplorix_id} · ${String(inspectedUser.role).replace('_', ' ')}`}
          maxWidth="max-w-2xl"
        >
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-black text-slate-900">{inspectedUser.name}</h3>
                <StatusBadge status={inspectedUser.status || 'ACTIVE'} />
              </div>
              <div className="flex flex-wrap items-center gap-4 text-slate-600">
                <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5 text-purple-600" /> {inspectedUser.phone || '—'}</span>
                <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5 text-purple-600" /> {inspectedUser.email || '—'}</span>
              </div>
            </div>

            {inspectedUser.role === 'STUDENT' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100">
                  <span className="text-[10px] font-bold uppercase text-purple-700 flex items-center gap-1">
                    <BookOpen className="w-3 h-3" /> Enrolled Course
                  </span>
                  <p className="font-bold text-slate-900 mt-1">{inspectedUser.course_title || '—'}</p>
                  <p className="text-purple-700 mt-0.5">Progress: {inspectedUser.overall_progress ?? 0}%</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-white border border-slate-100">
                  <span className="text-[10px] font-bold uppercase text-slate-400">College &amp; Mentor</span>
                  <p className="font-bold text-slate-800 mt-1">{inspectedUser.college || '—'}</p>
                  <p className="text-slate-500 mt-0.5">Mentor: {inspectedUser.mentor_name}</p>
                </div>
                <div className="p-3.5 rounded-2xl bg-white border border-slate-100">
                  <span className="text-[10px] font-bold uppercase text-slate-400">90-Day Validity</span>
                  <p className="font-bold text-emerald-700 mt-1">
                    {inspectedUser.valid_until ? new Date(inspectedUser.valid_until).toLocaleDateString() : '90 Days'}
                  </p>
                  <p className="text-slate-500 mt-0.5">Attendance: {inspectedUser.attendance ?? 0}%</p>
                </div>
              </div>
            )}

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setIsDossierOpen(false)}
                className="px-5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Reset Password Modal */}
      {selectedUser && (
        <Modal
          isOpen={isResetModal}
          onClose={() => setIsResetModal(false)}
          title={`Reset Credentials: ${selectedUser.name}`}
          subtitle={`${selectedUser.deplorix_id} · ${selectedUser.role}`}
          maxWidth="max-w-md"
        >
          <div className="space-y-4 text-xs">
            {resetMessage ? (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 space-y-2">
                <div className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Password Reset Verified</span>
                </div>
                <p className="font-mono text-[11px] bg-white p-2 rounded-lg border border-emerald-100">
                  {resetMessage}
                </p>
                <div className="pt-2 text-right">
                  <button
                    onClick={() => setIsResetModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-slate-600">
                  Reset password for <strong>{selectedUser.name}</strong> ({selectedUser.deplorix_id})?
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    onClick={() => setIsResetModal(false)}
                    className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleExecuteReset}
                    className="px-5 py-2 rounded-xl font-bold text-white bg-purple-600 cursor-pointer"
                  >
                    Confirm Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
};
export default SuperAdminUsersPage;
