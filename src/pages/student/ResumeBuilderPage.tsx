import React, { useState, useEffect } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { downloadResumePdfFile, ResumePdfSectionKey } from '../../utils/generateResumePdf.ts';
import { LoadingProgressScreen } from '../../components/common/LoadingProgressScreen.tsx';
import {
  FileText,
  Save,
  Printer,
  Plus,
  Trash2,
  Sparkles,
  Download,
  Layout,
  BookOpen,
  Check,
  Target,
  ArrowUpDown,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

export type ResumeTemplateType =
  | 'MODERN_ATS'
  | 'SILICON_VALLEY'
  | 'TWO_COLUMN'
  | 'TECH_MINIMAL'
  | 'ACADEMIC_RESEARCH';

const DEFAULT_SECTION_ORDER: ResumePdfSectionKey[] = [
  'SUMMARY',
  'SKILLS',
  'PROJECTS',
  'EXPERIENCE',
  'EDUCATION',
  'COURSEWORK',
  'CERTIFICATIONS',
];

const DEFAULT_SKILL_ORDER: Array<'languages' | 'frameworks' | 'cloud' | 'databases'> = [
  'languages',
  'frameworks',
  'cloud',
  'databases',
];

const SECTION_LABELS: Record<ResumePdfSectionKey, string> = {
  SUMMARY: 'Summary',
  SKILLS: 'Skills',
  PROJECTS: 'Projects',
  EXPERIENCE: 'Experience',
  EDUCATION: 'Education',
  COURSEWORK: 'Coursework',
  CERTIFICATIONS: 'Certifications',
};

export const ResumeBuilderPage: React.FC = () => {
  const { user } = useAuth();
  const [selectedTemplate, setSelectedTemplate] = useState<ResumeTemplateType>('MODERN_ATS');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [prefillSuccess, setPrefillSuccess] = useState(false);
  const studentHandle = (user?.name || 'student').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'student';

  // Resume form state
  const [personal, setPersonal] = useState({
    name: user?.name || '',
    title: user?.title || 'Software Development Engineer',
    one_line_focus: '',
    course_name: '',
    email: user?.email || '',
    phone: user?.phone || '',
    location: 'Bengaluru, India',
    github_url: '',
    linkedin_url: '',
    portfolio_url: '',
    summary: '',
  });

  // Dynamic JD-driven section & skill ordering
  const [sectionOrder, setSectionOrder] = useState<ResumePdfSectionKey[]>(DEFAULT_SECTION_ORDER);
  const [skillCategoryOrder, setSkillCategoryOrder] = useState<
    Array<'languages' | 'frameworks' | 'cloud' | 'databases'>
  >(DEFAULT_SKILL_ORDER);

  // Job Description tailoring state
  const [isJdModalOpen, setIsJdModalOpen] = useState(false);
  const [jobDescriptionInput, setJobDescriptionInput] = useState('');
  const [targetJobTitle, setTargetJobTitle] = useState('');
  const [targetCompany, setTargetCompany] = useState('');
  const [isTailoring, setIsTailoring] = useState(false);
  const [tailorError, setTailorError] = useState<string | null>(null);
  const [tailorReport, setTailorReport] = useState<{
    ats_match_score: number;
    role_detected: string;
    target_company?: string;
    matched_keywords: string[];
    missing_keywords: string[];
    rearrangement_notes: string;
    engine: string;
    section_order: ResumePdfSectionKey[];
  } | null>(null);

  // Toggles for including contact links
  const [includeContact, setIncludeContact] = useState({
    email: true,
    phone: true,
    location: true,
    github: true,
    linkedin: true,
    portfolio: true,
  });

  const [skills, setSkills] = useState({
    languages: 'TypeScript, JavaScript (ESNext), Python, SQL, Bash',
    frameworks: 'React 19, Node.js, Express, Next.js, Tailwind CSS',
    cloud: 'Docker, AWS (S3, CloudFront), Google Cloud Run, Redis, CI/CD Actions',
    databases: 'PostgreSQL, Supabase, Firebase Firestore, Redis',
  });

  const [education, setEducation] = useState({
    college: 'National Institute of Technology Karnataka',
    degree: 'Bachelor of Technology in Computer Science & Engineering',
    year: 'Graduating 2026',
    cgpa: '8.9 / 10.0',
    includeCgpa: true,
  });

  const [projects, setProjects] = useState([
    {
      id: 'proj_01',
      title: 'DeploriX Multi-Tenant Task & Workflow Engine',
      tech: 'React 19, TypeScript, Express, PostgreSQL, Tailwind CSS',
      description:
        'Architected an end-to-end task collaboration platform with tenant-isolated row policies, optimistic concurrency updates, and real-time activity audit trails.',
      github: '',
      live: '',
      included: true,
    },
    {
      id: 'proj_02',
      title: 'High-Volume Payment & Webhook Reconciliation Engine',
      tech: 'Node.js, Redis, HMAC SHA-256, PostgreSQL, Docker',
      description:
        'Engineered an idempotent payment webhook receiver processing asynchronous provider webhooks with double-entry database transactions and zero replay vulnerability.',
      github: '',
      live: '',
      included: true,
    },
    {
      id: 'proj_03',
      title: 'Distributed Invalidation Cache & Virtualized Grid',
      tech: 'TypeScript Generics, Redis Pub/Sub, React Virtualization',
      description:
        'Implemented a zero-dependency high-throughput data grid rendering 100,000+ rows at 60 FPS with client-side cache invalidation on mutations.',
      github: '',
      live: '',
      included: true,
    },
  ]);

  const [experiences, setExperiences] = useState([
    {
      id: 'exp_01',
      role: 'Cloud Software Engineering Fellow',
      company: 'DeploriX Academy',
      duration: 'Feb 2026 – Present',
      bullets: [
        'Built full-stack microservices and defended architecture solutions before senior faculty staff.',
        'Hardened Docker images through multi-stage Alpine builds, cutting deploy size by 64%.',
        'Authored 25+ automated integration test suites guaranteeing zero race conditions under concurrent load.',
      ],
      included: true,
    },
  ]);

  const [coursework, setCoursework] = useState([
    { name: 'Distributed Systems & Microservices', included: true },
    { name: 'Database Transaction Isolation (ACID & Serializability)', included: true },
    { name: 'Docker Multi-Stage Image Hardening', included: true },
    { name: 'Modern React Reconciliation & Server Components', included: true },
    { name: 'Zero-Trust Authentication & RBAC Security', included: true },
    { name: 'Automated CI/CD Deployment Pipelines', included: true },
  ]);

  const [certifications, setCertifications] = useState([
    {
      title: 'DeploriX Certified Full-Stack Cloud Software Fellow',
      issuer: 'DeploriX Academy Academic Council',
      date: '2026',
      included: true,
    },
  ]);

  useEffect(() => {
    const init = async () => {
      setIsLoading(true);
      try {
        const [stored, profileData] = await Promise.all([
          api.getResume().catch(() => null),
          api.getStudentProfile().catch(() => null),
        ]);

        const enrolledCourseTitle =
          profileData?.student?.course_title || profileData?.course?.title || '';

        if (profileData?.student || profileData?.user) {
          setPersonal((prev) => ({
            ...prev,
            name: profileData?.user?.name || prev.name,
            email: profileData?.user?.email || prev.email,
            phone: profileData?.user?.phone || prev.phone,
            course_name: enrolledCourseTitle || prev.course_name,
            github_url: profileData?.student?.github_url || prev.github_url,
            linkedin_url: profileData?.student?.linkedin_url || prev.linkedin_url,
            portfolio_url: profileData?.student?.portfolio_url || prev.portfolio_url,
          }));
          if (profileData?.student?.college || profileData?.student?.degree) {
            setEducation((prev) => ({
              ...prev,
              college: profileData.student.college || prev.college,
              degree: profileData.student.degree || prev.degree,
              year: profileData.student.year || prev.year,
            }));
          }
        }

        if (stored) {
          if (stored.template_id) {
            setSelectedTemplate(stored.template_id as ResumeTemplateType);
          }
          if (stored.personal) {
            setPersonal((prev) => ({
              ...prev,
              name: stored.personal.name ?? prev.name,
              title: stored.personal.title ?? prev.title,
              one_line_focus: stored.personal.one_line_focus ?? prev.one_line_focus,
              course_name: stored.personal.course_name || enrolledCourseTitle || prev.course_name,
              email: stored.personal.email ?? prev.email,
              phone: stored.personal.phone ?? prev.phone,
              location: stored.personal.location ?? prev.location,
              summary: stored.personal.summary ?? prev.summary,
              github_url: stored.personal.github_url ?? prev.github_url,
              linkedin_url: stored.personal.linkedin_url ?? prev.linkedin_url,
              portfolio_url: stored.personal.portfolio_url ?? prev.portfolio_url,
            }));
          }
          if (Array.isArray(stored.section_order) && stored.section_order.length > 0) {
            setSectionOrder(stored.section_order);
          }
          if (Array.isArray(stored.skill_category_order) && stored.skill_category_order.length > 0) {
            setSkillCategoryOrder(stored.skill_category_order);
          }
          if (stored.jd_tailoring?.target_role) {
            setTargetJobTitle(stored.jd_tailoring.target_role);
            setTargetCompany(stored.jd_tailoring.target_company || '');
            setJobDescriptionInput(stored.jd_tailoring.job_description || '');
            setTailorReport({
              ats_match_score: stored.jd_tailoring.ats_match_score || 0,
              role_detected: stored.jd_tailoring.target_role,
              target_company: stored.jd_tailoring.target_company,
              matched_keywords: stored.jd_tailoring.matched_keywords || [],
              missing_keywords: stored.jd_tailoring.missing_keywords || [],
              rearrangement_notes: stored.jd_tailoring.rearrangement_notes || '',
              engine: stored.jd_tailoring.tailor_engine || 'ATS_RULE_ENGINE',
              section_order: stored.section_order || DEFAULT_SECTION_ORDER,
            });
          }
          if (stored.include_contact && typeof stored.include_contact === 'object') {
            setIncludeContact((prev) => ({ ...prev, ...stored.include_contact }));
          }
          if (stored.skills_sections && !Array.isArray(stored.skills_sections)) {
            setSkills((prev) => ({ ...prev, ...stored.skills_sections }));
          } else if (Array.isArray(stored.skills) && stored.skills.length > 0 && !stored.skills_sections) {
            setSkills((prev) => ({ ...prev, languages: stored.skills.join(', ') }));
          }
          if (Array.isArray(stored.education) && stored.education[0]) {
            const ed = stored.education[0];
            setEducation((prev) => ({
              ...prev,
              college: ed.institution || prev.college,
              degree: ed.degree || prev.degree,
              year: ed.year || ed.end_year || prev.year,
              cgpa: ed.score || ed.grade || prev.cgpa,
              includeCgpa: ed.includeCgpa ?? prev.includeCgpa,
            }));
          }
          if (Array.isArray(stored.raw_projects) && stored.raw_projects.length > 0) {
            setProjects(stored.raw_projects);
          } else if (Array.isArray(stored.projects) && stored.projects.length > 0) {
            setProjects(
              stored.projects.map((p: any, idx: number) => ({
                id: p.id || `proj_${idx}`,
                title: p.title || '',
                tech: Array.isArray(p.technologies || p.tech) ? (p.technologies || p.tech).join(', ') : p.tech || '',
                description: p.description || '',
                github: p.github_url || p.link || '',
                live: p.live_url || '',
                included: p.included ?? true,
              }))
            );
          }
          if (Array.isArray(stored.raw_experiences) && stored.raw_experiences.length > 0) {
            setExperiences(stored.raw_experiences);
          } else if (Array.isArray(stored.experience) && stored.experience.length > 0) {
            setExperiences(
              stored.experience.map((ex: any, idx: number) => ({
                id: ex.id || `exp_${idx}`,
                role: ex.title || ex.role || '',
                company: ex.company || '',
                duration: ex.duration || '',
                bullets:
                  ex.bullets ||
                  (ex.description ? String(ex.description).split(';').map((s: string) => s.trim()).filter(Boolean) : []),
                included: ex.included ?? true,
              }))
            );
          }
          if (Array.isArray(stored.coursework) && stored.coursework.length > 0) {
            if (typeof stored.coursework[0] === 'string') {
              const incSet = new Set(stored.coursework as string[]);
              setCoursework((prev) => prev.map((c) => ({ ...c, included: incSet.has(c.name) })));
            } else {
              setCoursework(stored.coursework);
            }
          }
          if (Array.isArray(stored.certifications) && stored.certifications.length > 0) {
            setCertifications(
              stored.certifications.map((c: any) =>
                typeof c === 'string'
                  ? { title: c, issuer: 'DeploriX Academy', date: '2026', included: true }
                  : { title: c.title || '', issuer: c.issuer || 'DeploriX Academy', date: c.date || '2026', included: c.included ?? true }
              )
            );
          }
        }
      } catch (err) {
        console.error('Failed to load saved resume:', err);
      } finally {
        try {
          const prefillRaw = localStorage.getItem('dlx_prefill_jd');
          if (prefillRaw) {
            localStorage.removeItem('dlx_prefill_jd');
            const parsed = JSON.parse(prefillRaw);
            if (parsed?.target_role) setTargetJobTitle(String(parsed.target_role));
            if (parsed?.target_company) setTargetCompany(String(parsed.target_company));
            if (parsed?.job_description) setJobDescriptionInput(String(parsed.job_description));
            setIsJdModalOpen(true);
          }
        } catch {}
        setIsLoading(false);
      }
    };
    init();
  }, []);

  // Build persistence payload
  const buildResumePayload = (overrides?: Partial<any>) => {
    const activePersonal = overrides?.personal || personal;
    const activeSkills = overrides?.skills_sections || skills;
    const activeProjects = overrides?.raw_projects || projects;
    const activeExperiences = overrides?.raw_experiences || experiences;
    const activeCoursework = overrides?.coursework || coursework;
    const activeCerts = overrides?.certifications || certifications;
    const activeSectionOrder = overrides?.section_order || sectionOrder;
    const activeSkillOrder = overrides?.skill_category_order || skillCategoryOrder;
    const activeTailoring = overrides?.jd_tailoring !== undefined ? overrides.jd_tailoring : (
      tailorReport
        ? {
            target_role: tailorReport.role_detected,
            target_company: tailorReport.target_company,
            job_description: jobDescriptionInput,
            ats_match_score: tailorReport.ats_match_score,
            matched_keywords: tailorReport.matched_keywords,
            missing_keywords: tailorReport.missing_keywords,
            rearrangement_notes: tailorReport.rearrangement_notes,
            tailor_engine: tailorReport.engine,
            tailored_at: new Date().toISOString(),
          }
        : undefined
    );

    return {
      student_id: user?.id || '',
      template_id: selectedTemplate,
      include_contact: includeContact,
      personal: activePersonal,
      section_order: activeSectionOrder,
      skill_category_order: activeSkillOrder,
      skills: [
        ...String(activeSkills.languages || '').split(',').map((s) => s.trim()),
        ...String(activeSkills.frameworks || '').split(',').map((s) => s.trim()),
        ...String(activeSkills.cloud || '').split(',').map((s) => s.trim()),
        ...String(activeSkills.databases || '').split(',').map((s) => s.trim()),
      ].filter(Boolean),
      skills_sections: activeSkills,
      coursework: activeCoursework,
      certifications: activeCerts,
      raw_experiences: activeExperiences,
      experience: activeExperiences
        .filter((e: any) => e.included)
        .map((e: any) => ({
          title: e.role,
          role: e.role,
          company: e.company,
          duration: e.duration,
          description: Array.isArray(e.bullets) ? e.bullets.join('; ') : (e.description || ''),
        })),
      education: [
        {
          degree: education.degree,
          institution: education.college,
          year: education.year,
          end_year: education.year,
          score: education.cgpa,
          grade: education.cgpa,
          includeCgpa: education.includeCgpa,
        },
      ],
      raw_projects: activeProjects,
      projects: activeProjects
        .filter((p: any) => p.included)
        .map((p: any) => ({
          title: p.title,
          description: p.description,
          technologies: String(p.tech || '').split(',').map((t: string) => t.trim()).filter(Boolean),
          github_url: p.github,
          live_url: p.live,
        })),
      jd_tailoring: activeTailoring,
      is_published: true,
      updated_at: new Date().toISOString(),
    };
  };

  // Pre-fill from DeploriX Academics
  const handlePrefillFromAcademics = async () => {
    setIsLoading(true);
    setSaveError(null);
    try {
      const [profileData, projData, certsData] = await Promise.all([
        api.getStudentProfile().catch(() => null),
        api.getProjects().catch(() => null),
        api.getCertificates().catch(() => null),
      ]);

      if (profileData?.student || profileData?.user) {
        setPersonal((prev) => ({
          ...prev,
          name: profileData.user?.name || prev.name,
          email: profileData.user?.email || prev.email,
          phone: profileData.user?.phone || prev.phone,
          course_name: profileData.student?.course_title || profileData.course?.title || prev.course_name,
          title: profileData.student?.career_goal || prev.title,
          github_url: profileData.student?.github_url || prev.github_url,
          linkedin_url: profileData.student?.linkedin_url || prev.linkedin_url,
          portfolio_url: profileData.student?.portfolio_url || prev.portfolio_url,
        }));
        setEducation((prev) => ({
          ...prev,
          college: profileData.student?.college || prev.college,
          degree: profileData.student?.degree || prev.degree,
          year: profileData.student?.year || prev.year,
        }));
      }

      if (Array.isArray(projData) && projData.length > 0) {
        const mapped = projData.map((p: any, idx: number) => ({
          id: p.id || `proj_${idx}`,
          title: p.title,
          tech: Array.isArray(p.technology) ? p.technology.join(', ') : 'TypeScript, Node.js, PostgreSQL',
          description: p.description,
          github: p.submission?.github_url || `https://github.com/${studentHandle}/${p.id}`,
          live: p.submission?.live_url || `https://${p.id}.deplorix.app`,
          included: true,
        }));
        setProjects(mapped);
      }

      if (Array.isArray(certsData) && certsData.length > 0) {
        setCertifications(
          certsData.map((c: any) => ({
            title: `${c.course_name || 'Verified Program'} Certificate (${c.certificate_id || 'DLX'})`,
            issuer: 'DeploriX Academy',
            date: c.issue_date || '2026',
            included: true,
          }))
        );
      }

      setPrefillSuccess(true);
      setTimeout(() => setPrefillSuccess(false), 2500);
    } catch (err: any) {
      console.error(err);
      setSaveError(err?.message || 'Failed to pre-fill from academic records.');
    } finally {
      setIsLoading(false);
    }
  };

  // Real Backend AI & ATS JD Tailoring + Section Rearrangement
  const handleTailorResumeWithJD = async () => {
    if (!jobDescriptionInput.trim() && !targetJobTitle.trim()) return;
    setIsTailoring(true);
    setTailorError(null);
    try {
      const currentPayload = buildResumePayload();
      const res = await api.aiTailorResume({
        target_role: targetJobTitle.trim() || undefined,
        target_company: targetCompany.trim() || undefined,
        job_description: jobDescriptionInput.trim(),
        resume: currentPayload,
      });

      const updatedPersonal = {
        ...personal,
        title: res.target_title || personal.title,
        one_line_focus: (res.one_line_focus || personal.one_line_focus || '').replace(/\r?\n/g, ' '),
        summary: res.tailored_summary || personal.summary,
      };
      const updatedSkills = res.skills_sections
        ? {
            languages: res.skills_sections.languages ?? skills.languages,
            frameworks: res.skills_sections.frameworks ?? skills.frameworks,
            cloud: res.skills_sections.cloud ?? skills.cloud,
            databases: res.skills_sections.databases ?? skills.databases,
          }
        : skills;

      const updatedProjects = Array.isArray(res.projects) && res.projects.length > 0
        ? res.projects.map((p: any) => ({
            id: p.id,
            title: p.title,
            tech: p.tech || '',
            description: p.description || '',
            github: p.github || '',
            live: p.live || '',
            included: p.included !== false,
          }))
        : projects;

      const updatedExperiences = Array.isArray(res.experiences) && res.experiences.length > 0
        ? res.experiences.map((ex: any) => ({
            id: ex.id,
            role: ex.role || '',
            company: ex.company || '',
            duration: ex.duration || '',
            bullets: String(ex.description || '')
              .split(/\s*;\s*|\n+/)
              .map((b) => b.trim())
              .filter(Boolean),
            included: ex.included !== false,
          }))
        : experiences;

      const updatedCoursework = Array.isArray(res.coursework) && res.coursework.length > 0
        ? res.coursework
        : coursework;

      const updatedCerts = Array.isArray(res.certifications) && res.certifications.length > 0
        ? res.certifications.map((c: any) => ({
            title: c.title || '',
            issuer: c.issuer || 'DeploriX Academy',
            date: c.date || '2026',
            included: c.included !== false,
          }))
        : certifications;

      const nextSectionOrder: ResumePdfSectionKey[] =
        Array.isArray(res.section_order) && res.section_order.length > 0
          ? res.section_order
          : DEFAULT_SECTION_ORDER;

      const nextSkillOrder =
        Array.isArray(res.skill_category_order) && res.skill_category_order.length > 0
          ? res.skill_category_order
          : DEFAULT_SKILL_ORDER;

      const nextReport = {
        ats_match_score: res.ats_match_score ?? 82,
        role_detected: res.role_detected || res.target_title || targetJobTitle,
        target_company: res.target_company || targetCompany || undefined,
        matched_keywords: res.matched_keywords || [],
        missing_keywords: res.missing_keywords || [],
        rearrangement_notes: res.rearrangement_notes || 'Resume sections rearranged for maximum role impact.',
        engine: res.engine || 'ATS_RULE_ENGINE',
        section_order: nextSectionOrder,
      };

      setPersonal(updatedPersonal);
      setSkills(updatedSkills);
      setProjects(updatedProjects);
      setExperiences(updatedExperiences);
      setCoursework(updatedCoursework);
      setCertifications(updatedCerts);
      setSectionOrder(nextSectionOrder);
      setSkillCategoryOrder(nextSkillOrder);
      setTailorReport(nextReport);

      // Persist immediately so reload retains the tailored & rearranged resume
      await api.updateResume(
        buildResumePayload({
          personal: updatedPersonal,
          skills_sections: updatedSkills,
          raw_projects: updatedProjects,
          raw_experiences: updatedExperiences,
          coursework: updatedCoursework,
          certifications: updatedCerts,
          section_order: nextSectionOrder,
          skill_category_order: nextSkillOrder,
          jd_tailoring: {
            target_role: nextReport.role_detected,
            target_company: nextReport.target_company,
            job_description: jobDescriptionInput.trim(),
            ats_match_score: nextReport.ats_match_score,
            matched_keywords: nextReport.matched_keywords,
            missing_keywords: nextReport.missing_keywords,
            rearrangement_notes: nextReport.rearrangement_notes,
            tailor_engine: nextReport.engine,
            tailored_at: new Date().toISOString(),
          },
        })
      );

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
      setIsJdModalOpen(false);
    } catch (err: any) {
      setTailorError(err?.message || 'Failed to tailor resume for the job description.');
    } finally {
      setIsTailoring(false);
    }
  };

  const handleAddMissingKeyword = (kw: string) => {
    const clean = kw.trim();
    if (!clean) return;
    setSkills((prev) => {
      const existing = prev.frameworks ? `${prev.frameworks}, ${clean}` : clean;
      return { ...prev, frameworks: existing };
    });
    if (tailorReport) {
      setTailorReport({
        ...tailorReport,
        matched_keywords: Array.from(new Set([...tailorReport.matched_keywords, clean])),
        missing_keywords: tailorReport.missing_keywords.filter((k) => k !== kw),
        ats_match_score: Math.min(99, tailorReport.ats_match_score + 4),
      });
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    setSaveError(null);
    try {
      await api.updateResume(buildResumePayload());
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
    } catch (err: any) {
      console.error(err);
      setSaveError(err?.message || 'Failed to save resume to database.');
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = () => {
    const resumeEl = document.getElementById('printable-resume');
    if (!resumeEl) {
      window.print();
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${(personal.name || 'Student').replace(/\s+/g, '_')}_Resume</title>
          <meta charset="utf-8" />
          <style>
            * { box-sizing: border-box; margin: 0; padding: 0; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
              color: #0f172a;
              background: #ffffff;
              padding: 24px 28px;
              font-size: 11px;
              line-height: 1.45;
            }
            @page { size: A4 portrait; margin: 10mm; }
            a { color: #6d28d9; text-decoration: none; }
            h1 { font-size: 22px; font-weight: 800; margin-bottom: 4px; text-transform: uppercase; color: #0f172a; }
            h2, h3, h4 { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; margin-top: 12px; margin-bottom: 6px; padding-bottom: 3px; border-bottom: 1px solid #cbd5e1; color: #0f172a; }
            ul { margin-left: 16px; margin-top: 4px; }
            li { margin-bottom: 3px; }
          </style>
        </head>
        <body>${resumeEl.innerHTML}</body>
      </html>
    `);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1500);
    }, 300);
  };

  const handleDownloadPdf = () => {
    downloadResumePdfFile({
      personal: {
        ...personal,
        email: includeContact.email ? personal.email : undefined,
        phone: includeContact.phone ? personal.phone : undefined,
        location: includeContact.location ? personal.location : undefined,
        github_url: includeContact.github ? personal.github_url : undefined,
        linkedin_url: includeContact.linkedin ? personal.linkedin_url : undefined,
        portfolio_url: includeContact.portfolio ? personal.portfolio_url : undefined,
      },
      skills,
      skill_category_order: skillCategoryOrder,
      section_order: sectionOrder,
      education: {
        institution: education.college,
        degree: education.degree,
        year: education.year,
        score: education.includeCgpa ? education.cgpa : undefined,
      },
      projects: projects
        .filter((p) => p.included)
        .map((p) => ({
          title: p.title,
          tech: p.tech,
          description: p.description,
          github: p.github,
          live: p.live,
        })),
      experiences: experiences
        .filter((e) => e.included)
        .map((e) => ({
          role: e.role,
          company: e.company,
          duration: e.duration,
          bullets: e.bullets,
        })),
      coursework,
      certifications: certifications
        .filter((c) => c.included)
        .map((c) => ({
          title: c.title,
          issuer: c.issuer,
          date: c.date,
        })),
      template: selectedTemplate,
    });
  };

  const handleDownloadStandaloneResume = () => {
    const resumeEl = document.getElementById('printable-resume');
    if (!resumeEl) return;
    const cleanHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${personal.name} - ATS Resume</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #111827;
      background: #ffffff;
      max-width: 820px;
      margin: 24px auto;
      padding: 32px;
      line-height: 1.5;
      font-size: 12px;
    }
    h1 { font-size: 22px; font-weight: 800; margin-bottom: 4px; text-transform: uppercase; color: #111827; }
    h2, h3, h4 { font-size: 11px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; margin-top: 14px; margin-bottom: 6px; padding-bottom: 3px; border-bottom: 1px solid #d1d5db; color: #111827; }
    p { margin-bottom: 6px; }
    ul { margin: 6px 0 10px 18px; }
    li { margin-bottom: 4px; }
    a { color: #6d28d9; text-decoration: none; }
    @media print { body { margin: 0; padding: 0; max-width: 100%; } @page { size: A4 portrait; margin: 10mm; } }
  </style>
</head>
<body>${resumeEl.innerHTML}</body>
</html>`;

    const blob = new Blob([cleanHtml], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(personal.name || 'Student').replace(/\s+/g, '_')}_Verified_ATS_Resume.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const toggleProject = (id: string) => {
    setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, included: !p.included } : p)));
  };

  const handleAddProject = () => {
    setProjects((prev) => [
      ...prev,
      {
        id: 'proj_' + Date.now().toString(36),
        title: 'New Capstone Project',
        tech: 'React, TypeScript, Node.js',
        description: 'Built and deployed production feature with automated tests.',
        github: '',
        live: '',
        included: true,
      },
    ]);
  };

  const handleAddExperience = () => {
    setExperiences((prev) => [
      ...prev,
      {
        id: 'exp_' + Date.now().toString(36),
        role: 'Software Engineering Intern',
        company: 'Company Name',
        duration: '2026',
        bullets: ['Delivered key module and collaborated across engineering sprints.'],
        included: true,
      },
    ]);
  };

  const toggleCoursework = (name: string) => {
    setCoursework((prev) => prev.map((c) => (c.name === name ? { ...c, included: !c.included } : c)));
  };

  const toggleExperience = (id: string) => {
    setExperiences((prev) => prev.map((e) => (e.id === id ? { ...e, included: !e.included } : e)));
  };

  const moveSection = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= sectionOrder.length) return;
    const next = [...sectionOrder];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    setSectionOrder(next);
  };

  if (isLoading) {
    return (
      <LoadingProgressScreen
        title="Loading Resume Builder & ATS Tailor"
        subtitle="Preparing executive resume templates & JD matcher..."
      />
    );
  }

  const templates: { id: ResumeTemplateType; label: string; tag: string; description: string }[] = [
    {
      id: 'MODERN_ATS',
      label: 'Template 1: Modern Tech ATS',
      tag: 'ATS Score 99/100',
      description: 'Single-column monochrome layout optimized for automated recruiter parsers.',
    },
    {
      id: 'SILICON_VALLEY',
      label: 'Template 2: Silicon Valley Executive',
      tag: 'FAANG / Tier-1',
      description: 'Deep royal purple accents, timeline indicators, and quantified metric callouts.',
    },
    {
      id: 'TWO_COLUMN',
      label: 'Template 3: Full-Stack Architect',
      tag: 'Two-Column Grid',
      description: 'Left rail for technical proficiencies & contact; right column for ordered sections.',
    },
    {
      id: 'TECH_MINIMAL',
      label: 'Template 4: Minimalist Engineering',
      tag: 'Clean & Dense',
      description: 'Monochrome high-information-density layout with monospace code tags.',
    },
    {
      id: 'ACADEMIC_RESEARCH',
      label: 'Template 5: Academic & Research',
      tag: 'Formal Editorial',
      description: 'Classic serif typography emphasizing coursework, degree honors, and capstones.',
    },
  ];

  // Dynamic Preview Section Renderer (renders sections cleanly in JD-arranged order)
  const renderOrderedSectionPreview = (key: ResumePdfSectionKey, variant: 'MODERN' | 'PURPLE' | 'TECH' | 'ACADEMIC') => {
    const headingCls =
      variant === 'PURPLE'
        ? 'text-xs font-black uppercase text-purple-900 border-b border-purple-200 pb-0.5 flex items-center gap-1.5'
        : variant === 'TECH'
        ? 'text-xs font-bold uppercase bg-slate-100 px-1.5 py-0.5 text-slate-900'
        : variant === 'ACADEMIC'
        ? 'text-xs font-bold font-sans uppercase tracking-wider text-slate-900 border-b border-slate-300 pb-0.5'
        : 'text-xs font-black uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-0.5';

    const skillMeta: Record<'languages' | 'frameworks' | 'cloud' | 'databases', { label: string; val: string }> = {
      languages: { label: 'Languages', val: skills.languages },
      frameworks: { label: 'Frameworks & Libraries', val: skills.frameworks },
      cloud: { label: 'Cloud & DevOps', val: skills.cloud },
      databases: { label: 'Databases', val: skills.databases },
    };

    switch (key) {
      case 'SUMMARY':
        if (!personal.summary) return null;
        return (
          <div key={key} className="space-y-1">
            <h3 className={headingCls}>Professional Summary</h3>
            <p className="text-[11px] text-slate-700 leading-relaxed pt-1">{personal.summary}</p>
          </div>
        );

      case 'SKILLS':
        return (
          <div key={key} className="space-y-1">
            <h3 className={headingCls}>Technical Proficiencies</h3>
            <div className="text-[11px] space-y-1 pt-1">
              {skillCategoryOrder.map((sk) => {
                const item = skillMeta[sk];
                if (!item?.val) return null;
                return (
                  <div key={sk}>
                    <strong className="text-slate-900">{item.label}: </strong>
                    <span className="text-slate-700">{item.val}</span>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'PROJECTS': {
        const incProj = projects.filter((p) => p.included);
        if (incProj.length === 0) return null;
        return (
          <div key={key} className="space-y-2">
            <h3 className={headingCls}>Featured Capstones & Projects</h3>
            <div className="space-y-2.5 pt-1">
              {incProj.map((p) => (
                <div key={p.id} className={variant === 'PURPLE' ? 'border-l-2 border-purple-400 pl-3' : ''}>
                  <div className="flex justify-between items-baseline font-bold text-[11px] text-slate-900 gap-2">
                    <span>{p.title}</span>
                    <span className="text-purple-700 font-mono text-[10px] shrink-0">{p.tech}</span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">{p.description}</p>
                  {(p.github || p.live) && (
                    <div className="flex flex-wrap gap-3 text-[10px] text-purple-700 font-mono mt-0.5">
                      {p.github && <span>GitHub: {p.github}</span>}
                      {p.live && <span>Live: {p.live}</span>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'EXPERIENCE': {
        const incExp = experiences.filter((e) => e.included);
        if (incExp.length === 0) return null;
        return (
          <div key={key} className="space-y-2">
            <h3 className={headingCls}>Experience &amp; Residency</h3>
            <div className="space-y-2.5 pt-1">
              {incExp.map((e) => (
                <div key={e.id} className={variant === 'PURPLE' ? 'border-l-2 border-purple-400 pl-3' : ''}>
                  <div className="flex justify-between items-baseline font-bold text-[11px] text-slate-900">
                    <span>
                      {e.role} — {e.company}
                    </span>
                    <span className="text-slate-500 text-[10px] font-normal">{e.duration}</span>
                  </div>
                  <ul className="list-disc list-inside text-[11px] text-slate-600 space-y-0.5 mt-1 leading-relaxed">
                    {e.bullets.map((b, bIdx) => (
                      <li key={bIdx}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'EDUCATION':
        return (
          <div key={key} className="space-y-1">
            <h3 className={headingCls}>Academic Education</h3>
            <div className="pt-1 flex justify-between items-baseline text-[11px]">
              <div>
                <strong className="text-slate-900">{education.college}</strong>
                <div className="text-slate-600">{education.degree}</div>
              </div>
              <div className="text-right text-[10px] text-slate-500">
                <div>{education.year}</div>
                {education.includeCgpa && <div className="font-bold text-slate-800">CGPA: {education.cgpa}</div>}
              </div>
            </div>
          </div>
        );

      case 'COURSEWORK': {
        const incCw = coursework.filter((c) => c.included);
        if (incCw.length === 0) return null;
        return (
          <div key={key} className="space-y-1">
            <h3 className={headingCls}>Relevant Coursework</h3>
            <p className="text-[11px] text-slate-700 leading-relaxed pt-1">
              {incCw.map((c) => c.name).join(' · ')}
            </p>
          </div>
        );
      }

      case 'CERTIFICATIONS': {
        const incCert = certifications.filter((c) => c.included);
        if (incCert.length === 0) return null;
        return (
          <div key={key} className="space-y-1">
            <h3 className={headingCls}>Verified Certifications</h3>
            <ul className="list-disc list-inside text-[11px] text-slate-700 space-y-0.5 pt-1">
              {incCert.map((c, idx) => (
                <li key={idx}>
                  <strong>{c.title}</strong>
                  {(c.issuer || c.date) && (
                    <span className="text-slate-500"> — {[c.issuer, c.date].filter(Boolean).join(' · ')}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      }
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold mb-2">
            <FileText className="w-3.5 h-3.5" />
            <span>AI Job-Description Rearranger &amp; 5-Template ATS Studio</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            ATS Resume Builder &amp; Role Tailor
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Keep one sharp focus line at the top, paste any exact Job Description, and automatically rearrange your sections &amp; projects for that role.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setTailorError(null);
              setIsJdModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors flex items-center gap-2 cursor-pointer shadow-sm"
          >
            <Sparkles className="w-4 h-4" />
            <span>Tailor &amp; Rearrange with JD</span>
          </button>

          <button
            onClick={handlePrefillFromAcademics}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors flex items-center gap-2 border border-purple-200 cursor-pointer"
          >
            <BookOpen className="w-4 h-4 text-purple-600" />
            <span>{prefillSuccess ? 'Pre-filled! ✓' : 'Pre-fill from Academics'}</span>
          </button>

          <button
            onClick={handleDownloadPdf}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Download ATS PDF</span>
          </button>

          <button
            onClick={handlePrint}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center gap-2 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print</span>
          </button>

          <button
            onClick={handleDownloadStandaloneResume}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 transition-colors flex items-center gap-2 border border-purple-200 cursor-pointer"
          >
            <FileText className="w-4 h-4 text-purple-600" />
            <span>HTML</span>
          </button>

          <button
            onClick={handleSave}
            disabled={isSaving}
            className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 disabled:opacity-50 transition-all flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving...' : saveSuccess ? 'Saved ✓' : 'Save Changes'}</span>
          </button>
        </div>
      </div>

      {saveError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between">
          <span>{saveError}</span>
          <button onClick={() => setSaveError(null)} className="text-rose-600 hover:text-rose-900">
            Dismiss
          </button>
        </div>
      )}

      {/* AI JD Tailoring & Rearrangement Summary Card */}
      {tailorReport && (
        <div className="bg-gradient-to-r from-indigo-50 via-purple-50 to-white rounded-3xl p-5 border border-indigo-200/80 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black">
                <Target className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Tailored for: {tailorReport.role_detected}
                    {tailorReport.target_company ? ` @ ${tailorReport.target_company}` : ''}
                  </h3>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                    {tailorReport.engine === 'GEMINI_AI' ? 'Gemini AI' : 'ATS Engine'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 mt-0.5">{tailorReport.rearrangement_notes}</p>
              </div>
            </div>

            <div className="px-4 py-2 rounded-2xl bg-white border border-indigo-200 text-center">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">ATS Match</span>
              <span className="text-lg font-black text-emerald-600 tabular-nums">
                {tailorReport.ats_match_score}%
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="font-bold text-slate-600 mr-1 flex items-center gap-1">
              <ArrowUpDown className="w-3.5 h-3.5 text-indigo-600" />
              Rearranged Section Order:
            </span>
            {sectionOrder.map((sec, idx) => (
              <span
                key={sec}
                className="px-2 py-0.5 rounded-lg bg-white border border-indigo-200 text-indigo-800 font-semibold text-[10px]"
              >
                {idx + 1}. {SECTION_LABELS[sec]}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            {tailorReport.matched_keywords.length > 0 && (
              <div className="bg-white/80 rounded-2xl p-3 border border-emerald-100">
                <span className="text-[10px] font-bold uppercase text-emerald-700 flex items-center gap-1 mb-1.5">
                  <CheckCircle2 className="w-3 h-3" />
                  Matched JD Keywords ({tailorReport.matched_keywords.length})
                </span>
                <div className="flex flex-wrap gap-1">
                  {tailorReport.matched_keywords.map((kw) => (
                    <span
                      key={kw}
                      className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-semibold"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {tailorReport.missing_keywords.length > 0 && (
              <div className="bg-white/80 rounded-2xl p-3 border border-amber-100">
                <span className="text-[10px] font-bold uppercase text-amber-700 flex items-center gap-1 mb-1.5">
                  <AlertCircle className="w-3 h-3" />
                  Click to Add Missing JD Keywords ({tailorReport.missing_keywords.length})
                </span>
                <div className="flex flex-wrap gap-1">
                  {tailorReport.missing_keywords.map((kw) => (
                    <button
                      key={kw}
                      type="button"
                      onClick={() => handleAddMissingKeyword(kw)}
                      className="px-2 py-0.5 rounded-md bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-[10px] font-semibold cursor-pointer transition"
                      title="Click to include in your skills"
                    >
                      + {kw}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Template Selector Bar */}
      <div className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Layout className="w-3.5 h-3.5 text-purple-600" />
            <span>Choose from 5 Industry Resume Templates</span>
          </span>
          <span className="text-[11px] font-semibold text-purple-600">
            Selected: {templates.find((t) => t.id === selectedTemplate)?.label}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {templates.map((t) => {
            const isSelected = selectedTemplate === t.id;
            return (
              <div
                key={t.id}
                onClick={() => setSelectedTemplate(t.id)}
                className={`p-3.5 rounded-2xl border text-left cursor-pointer transition-all ${
                  isSelected
                    ? 'border-purple-600 bg-purple-50/70 shadow-xs ring-2 ring-purple-600/20'
                    : 'border-slate-200 hover:border-purple-300 hover:bg-slate-50/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span
                    className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                      isSelected ? 'bg-purple-600 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {t.tag}
                  </span>
                  {isSelected && <Check className="w-4 h-4 text-purple-600 font-bold" />}
                </div>
                <h4 className="text-xs font-bold text-slate-900 leading-tight">{t.label.split(':')[1] || t.label}</h4>
                <p className="text-[10px] text-slate-500 mt-1 line-clamp-2 leading-snug">{t.description}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Main Grid: Form Editor (Left) & Live Ordered Preview (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left Column: Rich Form */}
        <div className="resume-details-editor xl:col-span-6 bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Resume Details, One-Line Focus &amp; Section Order</h3>
              <p className="text-xs text-slate-500">All updates save cleanly to the database and sync into PDF export.</p>
            </div>
            <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-full">
              Live Synced
            </span>
          </div>

          {/* Section 1: Personal & Contact Details */}
          <div className="space-y-3 text-xs">
            <span className="font-extrabold text-slate-900 text-xs block">1. Personal Details &amp; Course</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Full Name</label>
                <input
                  type="text"
                  value={personal.name}
                  onChange={(e) => setPersonal({ ...personal, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Target Role Title</label>
                <input
                  type="text"
                  value={personal.title}
                  onChange={(e) => setPersonal({ ...personal, title: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Enrolled Course / Track</label>
                <input
                  type="text"
                  value={personal.course_name}
                  onChange={(e) => setPersonal({ ...personal, course_name: e.target.value })}
                  placeholder="e.g. Full-Stack Java / Python AI / UI-UX"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Location</label>
                <input
                  type="text"
                  value={personal.location}
                  onChange={(e) => setPersonal({ ...personal, location: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            {/* ONE LINE THAT KEEPS ONE THING */}
            <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200/80 space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-extrabold text-purple-900 block">
                  One-Line Role Focus (Keep One Thing Clear)
                </label>
                <span className="text-[10px] font-mono text-purple-600">
                  {personal.one_line_focus.length}/120
                </span>
              </div>
              <input
                type="text"
                maxLength={120}
                value={personal.one_line_focus}
                onChange={(e) =>
                  setPersonal({ ...personal, one_line_focus: e.target.value.replace(/\r?\n/g, ' ') })
                }
                placeholder="e.g. Backend Java & Spring Boot Developer building low-latency microservices."
                className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Email ID</label>
                <input
                  type="email"
                  value={personal.email}
                  onChange={(e) => setPersonal({ ...personal, email: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600 block mb-1">Phone Number</label>
                <input
                  type="text"
                  value={personal.phone}
                  onChange={(e) => setPersonal({ ...personal, phone: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={personal.github_url}
                onChange={(e) => setPersonal({ ...personal, github_url: e.target.value })}
                placeholder="https://github.com/username"
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-mono"
              />
              <input
                type="text"
                value={personal.linkedin_url}
                onChange={(e) => setPersonal({ ...personal, linkedin_url: e.target.value })}
                placeholder="https://linkedin.com/in/username"
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-mono"
              />
              <input
                type="text"
                value={personal.portfolio_url}
                onChange={(e) => setPersonal({ ...personal, portfolio_url: e.target.value })}
                placeholder="https://portfolio.site"
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-[11px] font-mono"
              />
            </div>

            <div className="p-3 bg-slate-50 rounded-2xl flex flex-wrap gap-4 border border-slate-100">
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                <input
                  type="checkbox"
                  checked={includeContact.github}
                  onChange={(e) => setIncludeContact({ ...includeContact, github: e.target.checked })}
                  className="rounded text-purple-600"
                />
                <span>Show GitHub</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                <input
                  type="checkbox"
                  checked={includeContact.linkedin}
                  onChange={(e) => setIncludeContact({ ...includeContact, linkedin: e.target.checked })}
                  className="rounded text-purple-600"
                />
                <span>Show LinkedIn</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-[11px]">
                <input
                  type="checkbox"
                  checked={includeContact.portfolio}
                  onChange={(e) => setIncludeContact({ ...includeContact, portfolio: e.target.checked })}
                  className="rounded text-purple-600"
                />
                <span>Show Portfolio</span>
              </label>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Executive Summary</label>
              <textarea
                rows={3}
                value={personal.summary}
                onChange={(e) => setPersonal({ ...personal, summary: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs leading-relaxed"
              />
            </div>
          </div>

          {/* Section Order Adjuster */}
          <div className="space-y-2 text-xs pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-900 text-xs">Resume Section Order (Auto-Arranged by JD)</span>
              <button
                type="button"
                onClick={() => setSectionOrder(DEFAULT_SECTION_ORDER)}
                className="text-[11px] font-bold text-purple-600 hover:underline cursor-pointer"
              >
                Reset Order
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {sectionOrder.map((sec, idx) => (
                <div
                  key={sec}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-semibold text-slate-700"
                >
                  <span>
                    {idx + 1}. {SECTION_LABELS[sec]}
                  </span>
                  <button
                    type="button"
                    onClick={() => moveSection(idx, -1)}
                    disabled={idx === 0}
                    className="text-slate-400 hover:text-purple-700 disabled:opacity-30 cursor-pointer"
                    title="Move earlier"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => moveSection(idx, 1)}
                    disabled={idx === sectionOrder.length - 1}
                    className="text-slate-400 hover:text-purple-700 disabled:opacity-30 cursor-pointer"
                    title="Move later"
                  >
                    ↓
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Section 2: Education */}
          <div className="space-y-3 text-xs pt-4 border-t border-slate-100">
            <span className="font-extrabold text-slate-900 text-xs block">2. Academic Education</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={education.college}
                onChange={(e) => setEducation({ ...education, college: e.target.value })}
                placeholder="University / Institute"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
              <input
                type="text"
                value={education.degree}
                onChange={(e) => setEducation({ ...education, degree: e.target.value })}
                placeholder="Degree Program"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={education.year}
                onChange={(e) => setEducation({ ...education, year: e.target.value })}
                placeholder="Graduation Year"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
              <input
                type="text"
                value={education.cgpa}
                onChange={(e) => setEducation({ ...education, cgpa: e.target.value })}
                placeholder="CGPA / Score"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
              <label className="flex items-center gap-2 cursor-pointer px-2">
                <input
                  type="checkbox"
                  checked={education.includeCgpa}
                  onChange={(e) => setEducation({ ...education, includeCgpa: e.target.checked })}
                  className="rounded text-purple-600"
                />
                <span className="text-[11px] text-slate-700 font-semibold">Display CGPA</span>
              </label>
            </div>
          </div>

          {/* Section 3: Technical Skills Taxonomy */}
          <div className="space-y-2.5 text-xs pt-4 border-t border-slate-100">
            <span className="font-extrabold text-slate-900 text-xs block">3. Technical Proficiencies</span>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Languages</label>
              <input
                type="text"
                value={skills.languages}
                onChange={(e) => setSkills({ ...skills, languages: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Frameworks &amp; Libraries</label>
              <input
                type="text"
                value={skills.frameworks}
                onChange={(e) => setSkills({ ...skills, frameworks: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Cloud, DevOps &amp; Tooling</label>
              <input
                type="text"
                value={skills.cloud}
                onChange={(e) => setSkills({ ...skills, cloud: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-slate-600 block mb-1">Databases &amp; Architecture</label>
              <input
                type="text"
                value={skills.databases}
                onChange={(e) => setSkills({ ...skills, databases: e.target.value })}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
              />
            </div>
          </div>

          {/* Section 4: Projects */}
          <div className="space-y-3 text-xs pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-900 text-xs">
                4. Projects ({projects.filter((p) => p.included).length}/{projects.length})
              </span>
              <button
                type="button"
                onClick={handleAddProject}
                className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-bold text-[11px] hover:bg-purple-100 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Project
              </button>
            </div>

            <div className="space-y-3">
              {projects.map((proj) => (
                <div
                  key={proj.id}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    proj.included ? 'border-purple-200 bg-purple-50/30' : 'border-slate-200 bg-slate-50 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex items-center gap-2 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={proj.included}
                        onChange={() => toggleProject(proj.id)}
                        className="rounded text-purple-600"
                      />
                      <input
                        type="text"
                        value={proj.title}
                        onChange={(e) => {
                          const val = e.target.value;
                          setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, title: val } : p)));
                        }}
                        className="font-bold text-slate-900 text-xs bg-transparent border-b border-transparent focus:border-purple-300 focus:outline-none w-full"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setProjects((prev) => prev.filter((p) => p.id !== proj.id))}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      title="Remove project"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {proj.included && (
                    <div className="mt-2 space-y-2">
                      <input
                        type="text"
                        value={proj.tech}
                        onChange={(e) => {
                          const val = e.target.value;
                          setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, tech: val } : p)));
                        }}
                        placeholder="Tech stack"
                        className="w-full px-2.5 py-1 bg-white border border-slate-200 rounded-lg font-mono text-[10px]"
                      />
                      <textarea
                        rows={2}
                        value={proj.description}
                        onChange={(e) => {
                          const val = e.target.value;
                          setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, description: val } : p)));
                        }}
                        className="w-full p-2 bg-white border border-slate-200 rounded-xl text-[11px]"
                      />
                      <div className="grid grid-cols-2 gap-2 text-[10px]">
                        <input
                          type="text"
                          value={proj.github}
                          onChange={(e) => {
                            const val = e.target.value;
                            setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, github: val } : p)));
                          }}
                          placeholder="GitHub URL"
                          className="px-2 py-1 bg-white border border-slate-200 rounded-lg font-mono"
                        />
                        <input
                          type="text"
                          value={proj.live}
                          onChange={(e) => {
                            const val = e.target.value;
                            setProjects((prev) => prev.map((p) => (p.id === proj.id ? { ...p, live: val } : p)));
                          }}
                          placeholder="Live Demo URL"
                          className="px-2 py-1 bg-white border border-slate-200 rounded-lg font-mono"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Section 5: Experience */}
          <div className="space-y-3 text-xs pt-4 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="font-extrabold text-slate-900 text-xs">
                5. Experience &amp; Internships ({experiences.filter((e) => e.included).length})
              </span>
              <button
                type="button"
                onClick={handleAddExperience}
                className="px-2.5 py-1 rounded-lg bg-purple-50 text-purple-700 font-bold text-[11px] hover:bg-purple-100 flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Experience
              </button>
            </div>
            {experiences.map((exp) => (
              <div
                key={exp.id}
                className={`p-3.5 rounded-2xl border space-y-2 ${
                  exp.included ? 'border-slate-200 bg-slate-50/70' : 'border-slate-200 bg-slate-50 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={exp.included}
                      onChange={() => toggleExperience(exp.id)}
                      className="rounded text-purple-600"
                    />
                    <span className="font-bold text-slate-800">{exp.role} — {exp.company}</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setExperiences((prev) => prev.filter((x) => x.id !== exp.id))}
                    className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {exp.included && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={exp.role}
                      onChange={(e) =>
                        setExperiences((prev) =>
                          prev.map((x) => (x.id === exp.id ? { ...x, role: e.target.value } : x))
                        )
                      }
                      placeholder="Role"
                      className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-[11px]"
                    />
                    <input
                      type="text"
                      value={exp.company}
                      onChange={(e) =>
                        setExperiences((prev) =>
                          prev.map((x) => (x.id === exp.id ? { ...x, company: e.target.value } : x))
                        )
                      }
                      placeholder="Company"
                      className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-[11px]"
                    />
                    <input
                      type="text"
                      value={exp.duration}
                      onChange={(e) =>
                        setExperiences((prev) =>
                          prev.map((x) => (x.id === exp.id ? { ...x, duration: e.target.value } : x))
                        )
                      }
                      placeholder="Duration"
                      className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-[11px]"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Section 6: Coursework */}
          <div className="space-y-3 text-xs pt-4 border-t border-slate-100">
            <span className="font-extrabold text-slate-900 text-xs block">
              6. Verified Coursework
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {coursework.map((c) => (
                <label key={c.name} className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={c.included}
                    onChange={() => toggleCoursework(c.name)}
                    className="rounded text-purple-600"
                  />
                  <span className="text-[11px] text-slate-800 font-medium leading-snug">{c.name}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Live Paper Sheet Preview */}
        <div className="xl:col-span-6 space-y-4">
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-bold text-slate-700">Live Paper Sheet Preview</span>
            </div>
            <span className="text-[11px] font-mono text-slate-400">Standard A4 Layout · JD-Ordered</span>
          </div>

          <div
            id="printable-resume"
            className="bg-white rounded-3xl p-8 sm:p-10 shadow-xl border border-slate-200/90 text-slate-900 text-xs font-sans print:shadow-none print:border-none print:p-0 print:m-0 print:w-full min-h-[750px] transition-all"
          >
            {selectedTemplate === 'TWO_COLUMN' ? (
              <div className="grid grid-cols-12 gap-6">
                <div className="col-span-4 bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-4 text-[11px]">
                  <div>
                    <h2 className="text-base font-black text-slate-900 leading-tight">{personal.name}</h2>
                    <p className="text-[10px] font-bold text-purple-700 mt-0.5">{personal.title}</p>
                    {personal.one_line_focus && (
                      <p className="text-[10px] italic text-slate-600 mt-1 leading-snug">{personal.one_line_focus}</p>
                    )}
                  </div>
                  <div className="space-y-1 border-t border-slate-200 pt-3">
                    <span className="font-bold uppercase tracking-wider text-[9px] text-slate-400 block">Contact</span>
                    {includeContact.email && <div className="truncate text-slate-700">{personal.email}</div>}
                    {includeContact.phone && <div className="text-slate-700">{personal.phone}</div>}
                    {includeContact.location && <div className="text-slate-700">{personal.location}</div>}
                    {includeContact.github && personal.github_url && (
                      <div className="text-purple-700 font-mono text-[10px] truncate">{personal.github_url}</div>
                    )}
                    {includeContact.linkedin && personal.linkedin_url && (
                      <div className="text-purple-700 font-mono text-[10px] truncate">{personal.linkedin_url}</div>
                    )}
                  </div>
                  {renderOrderedSectionPreview('SKILLS', 'MODERN')}
                  {renderOrderedSectionPreview('EDUCATION', 'MODERN')}
                </div>
                <div className="col-span-8 space-y-4">
                  {sectionOrder
                    .filter((s) => s !== 'SKILLS' && s !== 'EDUCATION')
                    .map((sec) => renderOrderedSectionPreview(sec, 'MODERN'))}
                </div>
              </div>
            ) : (
              <div
                className={`space-y-4 ${
                  selectedTemplate === 'TECH_MINIMAL'
                    ? 'font-mono'
                    : selectedTemplate === 'ACADEMIC_RESEARCH'
                    ? 'font-serif'
                    : 'font-sans'
                }`}
              >
                {/* Header */}
                <div
                  className={`pb-3.5 space-y-1 ${
                    selectedTemplate === 'SILICON_VALLEY'
                      ? 'border-b-2 border-purple-600'
                      : selectedTemplate === 'TECH_MINIMAL'
                      ? 'border-b border-slate-900'
                      : 'text-center border-b border-slate-300'
                  }`}
                >
                  <h1
                    className={`text-2xl font-black uppercase tracking-tight ${
                      selectedTemplate === 'SILICON_VALLEY' ? 'text-purple-950' : 'text-slate-900'
                    }`}
                  >
                    {selectedTemplate === 'TECH_MINIMAL' ? `> ${personal.name}` : personal.name}
                  </h1>
                  <p
                    className={`text-xs font-bold ${
                      selectedTemplate === 'SILICON_VALLEY' ? 'text-purple-700 uppercase' : 'text-slate-700'
                    }`}
                  >
                    {personal.title}
                    {personal.course_name ? `  ·  ${personal.course_name}` : ''}
                  </p>
                  {personal.one_line_focus && (
                    <p className="text-[11px] italic font-medium text-slate-700 pt-0.5">
                      {personal.one_line_focus}
                    </p>
                  )}
                  <div
                    className={`flex flex-wrap items-center gap-2.5 text-[10.5px] text-slate-600 font-medium pt-1 ${
                      selectedTemplate === 'MODERN_ATS' || selectedTemplate === 'ACADEMIC_RESEARCH'
                        ? 'justify-center'
                        : ''
                    }`}
                  >
                    {includeContact.email && personal.email && <span>{personal.email}</span>}
                    {includeContact.phone && personal.phone && <span>· {personal.phone}</span>}
                    {includeContact.location && personal.location && <span>· {personal.location}</span>}
                    {includeContact.github && personal.github_url && (
                      <span className="text-purple-700 font-mono">
                        · {personal.github_url.replace(/^https?:\/\//, '')}
                      </span>
                    )}
                    {includeContact.linkedin && personal.linkedin_url && (
                      <span className="text-purple-700 font-mono">
                        · {personal.linkedin_url.replace(/^https?:\/\//, '')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Dynamically Ordered Body Sections */}
                {sectionOrder.map((sec) =>
                  renderOrderedSectionPreview(
                    sec,
                    selectedTemplate === 'SILICON_VALLEY'
                      ? 'PURPLE'
                      : selectedTemplate === 'TECH_MINIMAL'
                      ? 'TECH'
                      : selectedTemplate === 'ACADEMIC_RESEARCH'
                      ? 'ACADEMIC'
                      : 'MODERN'
                  )
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tailor Resume with Job Description Modal */}
      {isJdModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-black">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    Tailor &amp; Rearrange Resume for Exact Job Description
                  </h3>
                  <p className="text-xs text-slate-500">
                    Generates your one-line role focus, optimizes keywords, and reorders sections/projects automatically.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsJdModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {tailorError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                {tailorError}
              </div>
            )}

            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Target Job Title (Optional)
                  </label>
                  <input
                    type="text"
                    value={targetJobTitle}
                    onChange={(e) => setTargetJobTitle(e.target.value)}
                    placeholder="Auto-detected if left blank"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Target Company (Optional)
                  </label>
                  <input
                    type="text"
                    value={targetCompany}
                    onChange={(e) => setTargetCompany(e.target.value)}
                    placeholder="e.g. Razorpay, Swiggy, Infosys"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Paste Exact Job Description (JD) *
                </label>
                <textarea
                  rows={7}
                  value={jobDescriptionInput}
                  onChange={(e) => setJobDescriptionInput(e.target.value)}
                  placeholder="Paste the complete job description, required skills, and role responsibilities here..."
                  className="w-full p-3 text-xs rounded-2xl bg-slate-50 border border-slate-200 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed font-mono"
                  required
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setIsJdModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={(!jobDescriptionInput.trim() && !targetJobTitle.trim()) || isTailoring}
                  onClick={handleTailorResumeWithJD}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 transition flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{isTailoring ? 'Analyzing & Rearranging...' : 'Tailor & Rearrange Resume'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
