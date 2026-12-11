import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { api, getAuthToken } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { useRealtimeRefresh } from '../../hooks/useRealtimeRefresh.ts';
import { CourseMaterial, Batch, Course } from '../../types/index.ts';
import { Modal } from '../common/Modal.tsx';
import { PdfPreviewModal } from '../common/PdfPreviewModal.tsx';
import { LoadingProgressScreen } from '../common/LoadingProgressScreen.tsx';
import { openExternalUrl } from '../../utils/safeLinks.ts';
import { formatExactDateTime } from '../../utils/dateTime.ts';
import {
  isValidGoogleDriveUrl,
  buildDeploriXGoogleDrivePreviewUrl,
  buildDeploriXGoogleDriveDownloadUrl,
} from '../../utils/youtube.ts';
import {
  FolderGit2,
  FileText,
  Presentation,
  Download,
  Plus,
  Search,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Share2,
  Clock,
  User,
  Check,
  UploadCloud,
  Lock,
  FileCode2,
  Eye,
} from 'lucide-react';

interface CourseMaterialsRepositoryProps {
  onNavigate?: (path: string) => void;
  defaultBatchFilter?: string;
  allowUpload?: boolean;
}

const MAX_UPLOAD_BYTES = 7 * 1024 * 1024; // 7 MB limit

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function inferMaterialType(filename: string): 'PDF' | 'SLIDE_DECK' | 'CODE_LAB' | 'DOCUMENT' {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return 'PDF';
  if (lower.endsWith('.ppt') || lower.endsWith('.pptx') || lower.endsWith('.key')) return 'SLIDE_DECK';
  if (
    lower.endsWith('.zip') ||
    lower.endsWith('.tar') ||
    lower.endsWith('.gz') ||
    lower.endsWith('.py') ||
    lower.endsWith('.java') ||
    lower.endsWith('.js') ||
    lower.endsWith('.ts') ||
    lower.endsWith('.ipynb')
  ) {
    return 'CODE_LAB';
  }
  return 'DOCUMENT';
}

function isPreviewablePdf(mat: CourseMaterial): boolean {
  if (mat.file_type === 'PDF') return true;
  if (mat.mime_type?.toLowerCase().includes('pdf')) return true;
  if (mat.file_name?.toLowerCase().endsWith('.pdf')) return true;
  if (mat.file_url?.toLowerCase().includes('.pdf')) return true;
  if (mat.file_url && isValidGoogleDriveUrl(mat.file_url)) return true;
  return false;
}

export const CourseMaterialsRepository: React.FC<CourseMaterialsRepositoryProps> = ({
  defaultBatchFilter = 'ALL',
  allowUpload = true,
}) => {
  const { user, roleData } = useAuth();
  const isPrivileged = user?.role === 'SUPER_ADMIN' || user?.role === 'ADMIN' || user?.role === 'MENTOR';

  const [materials, setMaterials] = useState<CourseMaterial[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filters & Search
  const initialCourseQuery =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('courseId') || 'ALL'
      : 'ALL';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>(initialCourseQuery);
  const [selectedBatchFilter, setSelectedBatchFilter] = useState(defaultBatchFilter);
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<'ALL' | 'PDF' | 'SLIDE_DECK' | 'CODE_LAB' | 'DOCUMENT'>('ALL');
  const [courseModules, setCourseModules] = useState<any[]>([]);

  // Modals state
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedMaterial, setSelectedMaterial] = useState<CourseMaterial | null>(null);
  const [previewMaterial, setPreviewMaterial] = useState<CourseMaterial | null>(null);

  // Form state
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    file_type: 'PDF' as 'PDF' | 'SLIDE_DECK' | 'CODE_LAB' | 'DOCUMENT',
    file_url: '',
    file_data_url: '',
    file_name: '',
    mime_type: '',
    file_size: '',
    course_id: '',
    module_id: '',
    target_batch_id: 'ALL',
    tags: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showToast = (type: 'success' | 'error', text: string) => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 4500);
  };

  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [matData, batData, crsData] = await Promise.all([
        api.getMaterials({
          batch_id: selectedBatchFilter,
          course_id: isPrivileged ? selectedCourseFilter : undefined,
        }),
        api.getBatches().catch(() => []),
        api.getCourses().catch(() => []),
      ]);
      setMaterials(matData || []);
      setBatches(batData || []);
      setCourses(crsData || []);
    } catch (err: any) {
      console.error('Failed to load course materials:', err);
      showToast('error', err?.message || 'Failed to retrieve course materials.');
    } finally {
      setIsLoading(false);
    }
  }, [selectedBatchFilter, selectedCourseFilter, isPrivileged]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    if (!formData.course_id || (!isUploadModalOpen && !isEditModalOpen)) {
      setCourseModules([]);
      return;
    }
    api
      .getCourseById(formData.course_id)
      .then((res) => setCourseModules(Array.isArray(res?.modules) ? res.modules : []))
      .catch(() => setCourseModules([]));
  }, [formData.course_id, isUploadModalOpen, isEditModalOpen]);

  useRealtimeRefresh(fetchData, ['MATERIAL', 'COURSE']);

  const handleOpenUpload = () => {
    const preselectedCourse =
      selectedCourseFilter !== 'ALL'
        ? selectedCourseFilter
        : courses[0]?.id || 'crs_02';
    setFormData({
      title: '',
      description: '',
      file_type: 'PDF',
      file_url: '',
      file_data_url: '',
      file_name: '',
      mime_type: '',
      file_size: '',
      course_id: preselectedCourse,
      module_id: '',
      target_batch_id: selectedBatchFilter !== 'ALL' ? selectedBatchFilter : 'ALL',
      tags: '',
    });
    setIsUploadModalOpen(true);
  };

  const handleOpenEdit = (mat: CourseMaterial) => {
    setSelectedMaterial(mat);
    setFormData({
      title: mat.title,
      description: mat.description,
      file_type: mat.file_type,
      file_url: mat.file_url?.startsWith('/api/materials/') ? '' : mat.file_url || '',
      file_data_url: '',
      file_name: mat.file_name || '',
      mime_type: mat.mime_type || '',
      file_size: mat.file_size || '',
      course_id: mat.course_id,
      module_id: mat.module_id || '',
      target_batch_id: mat.target_batch_id,
      tags: (mat.tags || []).join(', '),
    });
    setIsEditModalOpen(true);
  };

  const handleOpenDelete = (mat: CourseMaterial) => {
    setSelectedMaterial(mat);
    setIsDeleteModalOpen(true);
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      showToast('error', `File exceeds 7 MB limit (${formatFileSize(file.size)}). Upload a smaller file or provide a cloud link.`);
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const inferredType = inferMaterialType(file.name);
      const baseTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      setFormData((prev) => ({
        ...prev,
        title: prev.title.trim() ? prev.title : baseTitle,
        file_type: inferredType,
        file_data_url: dataUrl,
        file_name: file.name,
        mime_type: file.type || 'application/octet-stream',
        file_size: formatFileSize(file.size),
        file_url: '',
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      showToast('error', 'Material title is required.');
      return;
    }
    if (!formData.course_id) {
      showToast('error', 'Select the target course so materials remain separated per course.');
      return;
    }
    const hasUploadedFile = Boolean(formData.file_data_url);
    const trimmedUrl = formData.file_url.trim();
    if (!hasUploadedFile && !trimmedUrl) {
      showToast('error', 'Please upload a file from your computer or enter an https:// resource URL.');
      return;
    }
    if (!hasUploadedFile && !/^https?:\/\//i.test(trimmedUrl)) {
      showToast('error', 'External resource URL must begin with http:// or https://.');
      return;
    }

    setIsSubmitting(true);
    try {
      const tagsArray = formData.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const selectedCourseObj = courses.find((c) => c.id === formData.course_id);
      const selectedModObj = courseModules.find((m) => m.id === formData.module_id);

      await api.createMaterial({
        title: formData.title.trim(),
        description: formData.description.trim(),
        file_type: formData.file_type,
        file_url: hasUploadedFile ? undefined : trimmedUrl,
        file_data_url: hasUploadedFile ? formData.file_data_url : undefined,
        file_name: formData.file_name || undefined,
        mime_type: formData.mime_type || undefined,
        file_size: formData.file_size || '1.0 MB',
        course_id: formData.course_id,
        module_id: formData.module_id || undefined,
        module_title: selectedModObj?.title || undefined,
        target_batch_id: formData.target_batch_id,
        tags: tagsArray.length > 0 ? tagsArray : [selectedCourseObj?.title?.split(' ')[0] || 'Course', formData.file_type],
      });

      await fetchData();
      setIsUploadModalOpen(false);
      showToast('success', `Published "${formData.title}" exclusively for ${selectedCourseObj?.title || 'selected course'}.`);
    } catch (err: any) {
      console.error(err);
      showToast('error', err?.message || 'Failed to publish material.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMaterial) return;

    const hasNewFile = Boolean(formData.file_data_url);
    const trimmedUrl = formData.file_url.trim();
    if (!hasNewFile && trimmedUrl && !/^https?:\/\//i.test(trimmedUrl)) {
      showToast('error', 'External resource URL must begin with http:// or https://.');
      return;
    }

    setIsSubmitting(true);
    try {
      const tagsArray = formData.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      const selectedModObj = courseModules.find((m) => m.id === formData.module_id);

      await api.updateMaterial(selectedMaterial.id, {
        title: formData.title.trim(),
        description: formData.description.trim(),
        file_type: formData.file_type,
        file_url: hasNewFile ? undefined : (trimmedUrl || selectedMaterial.file_url),
        file_data_url: hasNewFile ? formData.file_data_url : undefined,
        file_name: hasNewFile ? formData.file_name : undefined,
        mime_type: hasNewFile ? formData.mime_type : undefined,
        file_size: formData.file_size || selectedMaterial.file_size,
        course_id: formData.course_id,
        module_id: formData.module_id || undefined,
        module_title: selectedModObj?.title || undefined,
        target_batch_id: formData.target_batch_id,
        tags: tagsArray,
      });

      await fetchData();
      setIsEditModalOpen(false);
      setSelectedMaterial(null);
      showToast('success', 'Course material updated successfully.');
    } catch (err: any) {
      console.error(err);
      showToast('error', err?.message || 'Failed to update material.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteSubmit = async () => {
    if (!selectedMaterial) return;

    setIsSubmitting(true);
    try {
      await api.deleteMaterial(selectedMaterial.id);
      await fetchData();
      setIsDeleteModalOpen(false);
      setSelectedMaterial(null);
      showToast('success', 'Material removed from course repository.');
    } catch (err: any) {
      console.error(err);
      showToast('error', err?.message || 'Failed to delete material.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDownload = async (mat: CourseMaterial) => {
    setDownloadingId(mat.id);
    try {
      const res = await api.downloadMaterial(mat.id);
      setMaterials((prev) =>
        prev.map((m) => (m.id === mat.id ? { ...m, downloads_count: res?.downloads_count ?? (m.downloads_count || 0) + 1 } : m))
      );

      const downloadUrl: string = res?.download_url || mat.file_url;
      if (res?.has_uploaded_file || downloadUrl.startsWith('/api/')) {
        const token = getAuthToken();
        const apiResp = await fetch(downloadUrl, {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!apiResp.ok) {
          throw new Error('Unable to download uploaded file from server.');
        }
        const blob = await apiResp.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = res?.file_name || mat.file_name || `${mat.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        showToast('success', `Downloaded "${mat.title}" (${mat.file_size || 'File'}).`);
      } else if (downloadUrl) {
        const finalUrl = isValidGoogleDriveUrl(downloadUrl)
          ? buildDeploriXGoogleDriveDownloadUrl(downloadUrl) || downloadUrl
          : downloadUrl;
        openExternalUrl(finalUrl);
        showToast('success', `Opening "${mat.title}" download link.`);
      }
    } catch (err: any) {
      showToast('error', err?.message || 'Failed to download material.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleCopyLink = (mat: CourseMaterial) => {
    const resolved = mat.file_url?.startsWith('/')
      ? `${window.location.origin}${mat.file_url}`
      : mat.file_url;
    navigator.clipboard.writeText(resolved || '');
    setCopiedId(mat.id);
    setTimeout(() => setCopiedId(null), 2000);
    showToast('success', 'Material link copied to clipboard.');
  };

  // Filtered list
  const filteredMaterials = useMemo(() => {
    return materials.filter((m) => {
      const matchesSearch =
        !searchQuery.trim() ||
        m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.course_title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.target_batch_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.tags || []).some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesBatch =
        selectedBatchFilter === 'ALL' || m.target_batch_id === selectedBatchFilter || m.target_batch_id === 'ALL';

      const matchesType = selectedTypeFilter === 'ALL' || m.file_type === selectedTypeFilter;

      return matchesSearch && matchesBatch && matchesType;
    });
  }, [materials, searchQuery, selectedBatchFilter, selectedTypeFilter]);

  // Aggregate statistics
  const totalPdfCount = filteredMaterials.filter((m) => m.file_type === 'PDF').length;
  const totalSlideCount = filteredMaterials.filter((m) => m.file_type === 'SLIDE_DECK').length;
  const totalDownloads = filteredMaterials.reduce((acc, m) => acc + (m.downloads_count || 0), 0);

  const studentCourseName =
    roleData?.course_title ||
    courses.find((c) => c.id === roleData?.course_id)?.title ||
    'Your Enrolled Course';

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Feedback */}
      {toastMessage && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 shadow-md border ${
            toastMessage.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-800 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{toastMessage.text}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-slate-500 hover:text-slate-900 font-bold cursor-pointer">
            ×
          </button>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-purple-700 dark:text-purple-300 text-xs font-bold mb-1.5">
            <FolderGit2 className="w-4 h-4" />
            <span>{isPrivileged ? 'Course-Separated Material Publishing' : `Enrolled Program · ${studentCourseName}`}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            {isPrivileged ? 'Course Materials & Batch File Repository' : 'My Course Materials'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
            {isPrivileged
              ? 'Upload PDFs, slide decks, and code archives strictly per course (Java, Python, UI/UX, etc.). Students only see materials uploaded for their enrolled course.'
              : `Viewing faculty-uploaded PDFs, lecture slides, and lab archives exclusively for ${studentCourseName}. Materials from other tracks remain isolated.`}
          </p>
        </div>

        {isPrivileged && allowUpload && (
          <button
            onClick={handleOpenUpload}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 shadow-sm flex items-center gap-2 cursor-pointer transition-all active:scale-95 shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>Upload Course Material</span>
          </button>
        )}
      </div>

      {/* Course Separation Tabs for Admin/Mentor OR Course Isolation Notice for Students */}
      {isPrivileged && courses.length > 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-2.5 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider px-2">
            Course Track:
          </span>
          <button
            onClick={() => setSelectedCourseFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              selectedCourseFilter === 'ALL'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
            }`}
          >
            All Courses
          </button>
          {courses.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedCourseFilter(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                selectedCourseFilter === c.id
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
              }`}
            >
              {c.title}
            </button>
          ))}
        </div>
      ) : (
        <div className="bg-purple-50/70 dark:bg-purple-950/20 border border-purple-200/80 dark:border-purple-900/40 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-purple-900 dark:text-purple-200 font-medium">
            <Lock className="w-4 h-4 text-purple-600 shrink-0" />
            <span>
              Course Isolation Active: Displaying only admin & mentor uploads assigned to{' '}
              <strong className="font-bold">{studentCourseName}</strong>.
            </span>
          </div>
          <span className="text-[11px] font-mono font-bold text-purple-700 dark:text-purple-300 shrink-0">
            {materials.length} File{materials.length === 1 ? '' : 's'}
          </span>
        </div>
      )}

      {/* Overview Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Available Files</span>
            <FolderGit2 className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">{filteredMaterials.length}</div>
          <span className="text-[10px] text-purple-600 font-semibold">
            {selectedCourseFilter === 'ALL'
              ? isPrivileged ? 'Across selected filter' : studentCourseName
              : courses.find((c) => c.id === selectedCourseFilter)?.title || 'Selected Course'}
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Slide Decks</span>
            <Presentation className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-black text-amber-500 tabular-nums">{totalSlideCount}</div>
          <span className="text-[10px] text-slate-500">Lecture presentations</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">PDF Handbooks</span>
            <FileText className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-2xl font-black text-rose-500 tabular-nums">{totalPdfCount}</div>
          <span className="text-[10px] text-slate-500">Reference guides</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-3xl p-5 border border-slate-100 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Downloads</span>
            <Download className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">{totalDownloads}</div>
          <span className="text-[10px] text-emerald-600 font-semibold">Student access events</span>
        </div>
      </div>

      {/* Filters and Search Bar */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-4 sm:p-5 border border-slate-100 dark:border-slate-800 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search materials by title, topic, or tags..."
            className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPrivileged && (
            <select
              value={selectedBatchFilter}
              onChange={(e) => setSelectedBatchFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 rounded-2xl text-slate-700 dark:text-slate-300 font-semibold focus:outline-none"
            >
              <option value="ALL">All Batches</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} · {b.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1 bg-slate-50 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200/80 dark:border-slate-700">
            {(['ALL', 'PDF', 'SLIDE_DECK', 'CODE_LAB'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setSelectedTypeFilter(t)}
                className={`px-3 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer whitespace-nowrap ${
                  selectedTypeFilter === t
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t === 'ALL' ? 'All Formats' : t === 'SLIDE_DECK' ? 'Slides' : t === 'CODE_LAB' ? 'Code Labs' : 'PDFs'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Materials Grid */}
      {isLoading ? (
        <LoadingProgressScreen
          title="Loading course materials..."
          subtitle="Syncing faculty PDFs, slides, and Google Drive study files"
        />
      ) : filteredMaterials.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-3xl p-12 text-center border border-slate-100 dark:border-slate-800 space-y-3">
          <FolderGit2 className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            {isPrivileged
              ? 'No Materials Uploaded For This Selection Yet'
              : `No Materials Uploaded For ${studentCourseName} Yet`}
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            {isPrivileged
              ? 'Upload PDFs, slide decks, or starter code files for a specific course. Only students enrolled in that course will see them.'
              : 'Your admin or faculty mentor has not uploaded study files for your enrolled course yet. Check back soon or refresh.'}
          </p>
          {isPrivileged && allowUpload && (
            <button
              onClick={handleOpenUpload}
              className="px-4 py-2 bg-purple-600 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Upload Course Material</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredMaterials.map((mat) => {
            const isSlide = mat.file_type === 'SLIDE_DECK';
            const isCode = mat.file_type === 'CODE_LAB';
            return (
              <div
                key={mat.id}
                className="bg-white dark:bg-slate-900 rounded-3xl p-6 shadow-sm border border-slate-100 dark:border-slate-800 flex flex-col justify-between space-y-4 hover:border-purple-300 dark:hover:border-purple-700 transition-all group"
              >
                <div className="space-y-3">
                  {/* Top Metadata Line */}
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-bold text-purple-700 dark:text-purple-300 flex items-center gap-1.5">
                      {isSlide ? (
                        <Presentation className="w-3.5 h-3.5 text-amber-500" />
                      ) : isCode ? (
                        <FileCode2 className="w-3.5 h-3.5 text-blue-500" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-rose-500" />
                      )}
                      <span>{mat.file_type.replace('_', ' ')}</span>
                    </span>

                    <span className="font-mono text-[10px] font-bold text-slate-500 truncate max-w-[160px]">
                      {mat.target_batch_name}
                    </span>
                  </div>

                  {/* Title & Description */}
                  <div>
                    {isPreviewablePdf(mat) ? (
                      <button
                        type="button"
                        onClick={() => setPreviewMaterial(mat)}
                        className="text-left font-extrabold text-slate-900 dark:text-white text-sm leading-snug group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors cursor-pointer hover:underline"
                      >
                        {mat.title}
                      </button>
                    ) : (
                      <h3 className="font-extrabold text-slate-900 dark:text-white text-sm leading-snug group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">
                        {mat.title}
                      </h3>
                    )}
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                      {mat.description}
                    </p>
                  </div>

                  {/* Tags */}
                  {mat.tags && mat.tags.length > 0 && (
                    <div className="text-[11px] text-slate-500 font-medium truncate">
                      {mat.tags.slice(0, 3).map((t) => `#${t}`).join(' · ')}
                    </div>
                  )}

                  {/* Meta Details */}
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-100 dark:border-slate-800/80 space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <BookOpen className="w-3 h-3 text-purple-600" />
                        <span>Course:</span>
                      </span>
                      <span className="font-bold text-purple-700 dark:text-purple-300 truncate max-w-[155px]">
                        {mat.course_title}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <User className="w-3 h-3 text-purple-600" />
                        <span>Uploaded by:</span>
                      </span>
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate max-w-[155px]">
                        {mat.uploaded_by_name}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3 h-3 text-purple-600" />
                        <span>Uploaded At:</span>
                      </span>
                      <span className="font-medium text-slate-700 dark:text-slate-300 tabular-nums truncate max-w-[175px]">
                        {formatExactDateTime(mat.updated_at || mat.created_at)}
                      </span>
                    </div>

                    {mat.module_title && (
                      <div className="flex items-center justify-between text-slate-500">
                        <span>Module:</span>
                        <span className="font-semibold text-purple-700 dark:text-purple-300 truncate max-w-[175px]">
                          {mat.module_title}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-slate-500">
                      <span>Format / Size:</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 truncate max-w-[155px]">
                        {mat.file_name || mat.file_size || 'Document'} · {mat.file_size || 'Ready'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {isPreviewablePdf(mat) && (
                      <button
                        type="button"
                        onClick={() => setPreviewMaterial(mat)}
                        className="px-3 py-1.5 bg-slate-100 hover:bg-purple-50 dark:bg-slate-800 dark:hover:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-slate-200/80 dark:border-slate-700 font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                        title="Preview PDF before downloading"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                    )}

                    <button
                      onClick={() => handleDownload(mat)}
                      disabled={downloadingId === mat.id}
                      className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors whitespace-nowrap disabled:opacity-60"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{downloadingId === mat.id ? 'Downloading...' : 'Download'}</span>
                    </button>

                    <button
                      onClick={() => handleCopyLink(mat)}
                      className="p-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-xl cursor-pointer transition-colors"
                      title="Copy resource link"
                    >
                      {copiedId === mat.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {isPrivileged && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEdit(mat)}
                        className="p-1.5 bg-slate-100 hover:bg-blue-50 dark:bg-slate-800 dark:hover:bg-blue-950/40 text-blue-600 rounded-xl cursor-pointer transition-colors"
                        title="Edit material"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => handleOpenDelete(mat)}
                        className="p-1.5 bg-slate-100 hover:bg-rose-50 dark:bg-slate-800 dark:hover:bg-rose-950/40 text-rose-600 rounded-xl cursor-pointer transition-colors"
                        title="Delete material"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* UPLOAD COURSE MATERIAL MODAL */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Upload Course Material"
        subtitle="Publish a file or link strictly to a single course so Java, Python, and other tracks remain separate."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUploadSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Target Course (Required)
              </label>
              <select
                value={formData.course_id}
                onChange={(e) => setFormData({ ...formData, course_id: e.target.value, module_id: '' })}
                required
                className="w-full px-3.5 py-2.5 bg-purple-50/70 dark:bg-slate-800 border border-purple-200 dark:border-slate-700 rounded-xl focus:outline-none font-bold text-purple-900 dark:text-purple-200"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                Module Tag (Optional)
              </label>
              <select
                value={formData.module_id}
                onChange={(e) => setFormData({ ...formData, module_id: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
              >
                <option value="">General Course Material</option>
                {courseModules.map((m: any) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Material Title</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
              placeholder="e.g. Python Day 01–05 OOP & Data Structures Notes"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Asset Format</label>
              <select
                value={formData.file_type}
                onChange={(e) => setFormData({ ...formData, file_type: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
              >
                <option value="PDF">PDF Handbook / Notes</option>
                <option value="SLIDE_DECK">Slide Deck (PPT/PDF)</option>
                <option value="CODE_LAB">Code Lab Archive (.zip/.py/.java)</option>
                <option value="DOCUMENT">Documentation / Spec</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Target Cohort / Batch</label>
              <select
                value={formData.target_batch_id}
                onChange={(e) => setFormData({ ...formData, target_batch_id: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
              >
                <option value="ALL">All Students in This Course</option>
                {batches
                  .filter((b) => !formData.course_id || b.course_id === formData.course_id)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.code} · {b.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          {/* Direct File Upload Picker */}
          <div className="p-3.5 rounded-2xl border-2 border-dashed border-purple-200 dark:border-purple-800 bg-purple-50/40 dark:bg-slate-800/50 space-y-2">
            <label className="block font-bold text-purple-900 dark:text-purple-200">
              Upload Study File Directly (PDF, PPTX, DOCX, ZIP, PY, JAVA · Max 7 MB)
            </label>
            <input
              type="file"
              accept=".pdf,.ppt,.pptx,.doc,.docx,.zip,.py,.java,.txt,.md,.csv,.ipynb"
              onChange={handleFilePicked}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-purple-600 file:text-white hover:file:bg-purple-700 cursor-pointer"
            />
            {formData.file_data_url && (
              <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                <UploadCloud className="w-3.5 h-3.5" />
                <span>Attached: {formData.file_name} ({formData.file_size})</span>
              </div>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              Or External Resource URL {formData.file_data_url ? '(Optional — local file attached)' : '(Required if no file uploaded)'}
            </label>
            <input
              type="url"
              value={formData.file_url}
              onChange={(e) => setFormData({ ...formData, file_url: e.target.value, file_data_url: '' })}
              placeholder="https://drive.google.com/file/d/.../view or https://github.com/..."
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-[11px] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">File Size</label>
              <input
                type="text"
                value={formData.file_size}
                onChange={(e) => setFormData({ ...formData, file_size: e.target.value })}
                placeholder="e.g. 4.2 MB"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-medium"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Tags (Comma Separated)</label>
              <input
                type="text"
                value={formData.tags}
                onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                placeholder="e.g. Python, OOP, Day 1"
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Description & Learning Objectives</label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Brief explanation of the slides, notes, or lab files..."
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none resize-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsUploadModalOpen(false)}
              className="px-4 py-2.5 font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Publishing...' : 'Publish Material'}
            </button>
          </div>
        </form>
      </Modal>

      {/* EDIT COURSE MATERIAL MODAL */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedMaterial(null);
        }}
        title="Edit Course Material"
        subtitle={`Update course assignment, file, or details for ${selectedMaterial?.title}.`}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleEditSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Assigned Course</label>
              <select
                value={formData.course_id}
                onChange={(e) => setFormData({ ...formData, course_id: e.target.value, module_id: '' })}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Module Tag (Optional)</label>
              <select
                value={formData.module_id}
                onChange={(e) => setFormData({ ...formData, module_id: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
              >
                <option value="">General Course Material</option>
                {courseModules.map((m: any) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Material Title</label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Asset Format</label>
              <select
                value={formData.file_type}
                onChange={(e) => setFormData({ ...formData, file_type: e.target.value as any })}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
              >
                <option value="PDF">PDF Handbook / Notes</option>
                <option value="SLIDE_DECK">Slide Presentation Deck</option>
                <option value="CODE_LAB">Code Lab Archive</option>
                <option value="DOCUMENT">Documentation Spec</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Target Student Batch</label>
              <select
                value={formData.target_batch_id}
                onChange={(e) => setFormData({ ...formData, target_batch_id: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-semibold"
              >
                <option value="ALL">All Students in This Course</option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} · {b.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40 space-y-1.5">
            <label className="block font-bold text-slate-700 dark:text-slate-300">
              Replace Uploaded File (Optional · Max 7 MB)
            </label>
            <input
              type="file"
              accept=".pdf,.ppt,.pptx,.doc,.docx,.zip,.py,.java,.txt,.md,.csv,.ipynb"
              onChange={handleFilePicked}
              className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-purple-600 file:text-white hover:file:bg-purple-700 cursor-pointer"
            />
            {formData.file_data_url && (
              <span className="text-[11px] font-bold text-emerald-700 block">
                New file ready: {formData.file_name} ({formData.file_size})
              </span>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
              External Download URL (Optional if file uploaded)
            </label>
            <input
              type="url"
              value={formData.file_url}
              onChange={(e) => setFormData({ ...formData, file_url: e.target.value, file_data_url: '' })}
              placeholder="https://..."
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-[11px] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">File Size</label>
              <input
                type="text"
                value={formData.file_size}
                onChange={(e) => setFormData({ ...formData, file_size: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none font-medium"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Topics & Tags</label>
              <input
                type="text"
                value={formData.tags}
                onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">Description</label>
            <textarea
              rows={3}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none resize-none"
            />
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setIsEditModalOpen(false);
                setSelectedMaterial(null);
              }}
              className="px-4 py-2.5 font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Saving...' : 'Save Updates'}
            </button>
          </div>
        </form>
      </Modal>

      {/* DELETE CONFIRMATION MODAL */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setSelectedMaterial(null);
        }}
        title="Confirm Delete Material"
        subtitle={`Remove ${selectedMaterial?.title} from course repository?`}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-rose-800 dark:text-rose-300 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              This material will no longer be accessible to students in {selectedMaterial?.course_title}.
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-3">
            <button
              onClick={() => {
                setIsDeleteModalOpen(false);
                setSelectedMaterial(null);
              }}
              className="px-4 py-2 font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleDeleteSubmit}
              disabled={isSubmitting}
              className="px-5 py-2 font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Deleting...' : 'Delete Material'}
            </button>
          </div>
        </div>
      </Modal>

      {/* REUSABLE PDF PREVIEW MODAL OVERLAY */}
      <PdfPreviewModal
        isOpen={Boolean(previewMaterial)}
        onClose={() => setPreviewMaterial(null)}
        title={previewMaterial?.title || 'Document Preview'}
        subtitle={
          previewMaterial
            ? `${previewMaterial.description || ''} · Uploaded ${formatExactDateTime(previewMaterial.created_at)}`
            : undefined
        }
        fileUrl={
          previewMaterial
            ? previewMaterial.has_uploaded_file
              ? `/api/materials/${previewMaterial.id}/file`
              : previewMaterial.file_url && isValidGoogleDriveUrl(previewMaterial.file_url)
              ? buildDeploriXGoogleDrivePreviewUrl(previewMaterial.file_url) || previewMaterial.file_url
              : previewMaterial.file_url
            : undefined
        }
        fileName={previewMaterial?.file_name}
        fileSize={previewMaterial?.file_size}
        courseTitle={previewMaterial?.course_title}
        uploadedBy={previewMaterial?.uploaded_by_name}
        isDownloading={Boolean(previewMaterial && downloadingId === previewMaterial.id)}
        onDownload={previewMaterial ? () => handleDownload(previewMaterial) : undefined}
      />
    </div>
  );
};
