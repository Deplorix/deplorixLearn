import { jsPDF } from 'jspdf';

export type ResumePdfSectionKey =
  | 'SUMMARY'
  | 'SKILLS'
  | 'PROJECTS'
  | 'EXPERIENCE'
  | 'EDUCATION'
  | 'COURSEWORK'
  | 'CERTIFICATIONS';

export interface ResumePdfData {
  personal: {
    name: string;
    title?: string;
    one_line_focus?: string;
    course_name?: string;
    email?: string;
    phone?: string;
    location?: string;
    github_url?: string;
    linkedin_url?: string;
    portfolio_url?: string;
    summary?: string;
  };
  skills?:
    | {
        languages?: string;
        frameworks?: string;
        cloud?: string;
        databases?: string;
      }
    | string[];
  skill_category_order?: Array<'languages' | 'frameworks' | 'cloud' | 'databases'>;
  section_order?: ResumePdfSectionKey[];
  education?:
    | {
        college?: string;
        institution?: string;
        degree?: string;
        year?: string;
        cgpa?: string;
        score?: string;
        includeCgpa?: boolean;
      }
    | Array<{ degree?: string; institution?: string; college?: string; year?: string; score?: string; cgpa?: string }>;
  projects?: Array<{
    title: string;
    tech?: string;
    technologies?: string[];
    description: string;
    github?: string;
    github_url?: string;
    live?: string;
    live_url?: string;
    included?: boolean;
  }>;
  experiences?: Array<{
    role?: string;
    title?: string;
    company: string;
    duration: string;
    description?: string;
    bullets?: string[];
    included?: boolean;
  }>;
  certifications?:
    | Array<{
        title: string;
        issuer?: string;
        date?: string;
        included?: boolean;
      }>
    | string[];
  coursework?: Array<{ name: string; included?: boolean }> | string[];
  template?: string;
}

const DEFAULT_SECTION_ORDER: ResumePdfSectionKey[] = [
  'SUMMARY',
  'SKILLS',
  'PROJECTS',
  'EXPERIENCE',
  'EDUCATION',
  'COURSEWORK',
  'CERTIFICATIONS',
];

function getAccentRgb(template?: string): [number, number, number] {
  switch (template) {
    case 'SILICON_VALLEY':
      return [109, 40, 217]; // Royal Purple
    case 'TWO_COLUMN':
      return [79, 70, 229]; // Indigo
    case 'TECH_MINIMAL':
      return [15, 23, 42]; // Crisp Monochrome Slate
    case 'ACADEMIC_RESEARCH':
      return [88, 28, 135]; // Deep Editorial Violet
    case 'MODERN_ATS':
    default:
      return [30, 41, 59]; // ATS Dark Slate
  }
}

export function generateResumePdf(data: ResumePdfData, _customFileName?: string): Blob {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const isAcademic = data.template === 'ACADEMIC_RESEARCH';
  const isTechMinimal = data.template === 'TECH_MINIMAL';
  const baseFont = isAcademic ? 'times' : isTechMinimal ? 'courier' : 'helvetica';
  const accentColor = getAccentRgb(data.template);

  const pageWidth = 210;
  const pageHeight = 297;
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const checkPageBreak = (neededHeight: number) => {
    if (y + neededHeight > pageHeight - margin - 10) {
      doc.addPage();
      y = margin;
      return true;
    }
    return false;
  };

  const drawSectionHeader = (title: string) => {
    checkPageBreak(12);
    y += 2;
    doc.setFont(baseFont, 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
    doc.text(title.toUpperCase(), margin, y);
    y += 1.5;

    doc.setDrawColor(accentColor[0], accentColor[1], accentColor[2]);
    doc.setLineWidth(data.template === 'SILICON_VALLEY' ? 0.5 : 0.28);
    doc.line(margin, y, margin + contentWidth, y);
    y += 4;
  };

  // 1. HEADER: Student Name, Title, Course, One-Line Role Focus & Contacts
  const name = data.personal.name || 'Student Fellow';
  const title = data.personal.title || 'Software Engineer';

  doc.setFillColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.rect(margin, y, contentWidth, 1.3, 'F');
  y += 5.5;

  doc.setFont(baseFont, 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42);
  doc.text(name.toUpperCase(), margin, y);
  y += 5;

  doc.setFont(baseFont, 'bold');
  doc.setFontSize(10);
  doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
  const titleLine = data.personal.course_name
    ? `${title}  |  ${data.personal.course_name}`
    : title;
  const titleWrapped = doc.splitTextToSize(titleLine, contentWidth);
  doc.text(titleWrapped, margin, y);
  y += titleWrapped.length * 4 + 1;

  // One-line focus highlight ("keep one line that keeps one thing")
  if (data.personal.one_line_focus?.trim()) {
    doc.setFont(baseFont, 'italic');
    doc.setFontSize(8.6);
    doc.setTextColor(51, 65, 85);
    const focusSingle = data.personal.one_line_focus.replace(/\r?\n/g, ' ').trim();
    const focusLines = doc.splitTextToSize(focusSingle, contentWidth);
    doc.text(focusLines.slice(0, 1), margin, y);
    y += 4;
  }

  // Contact line
  const contacts: string[] = [];
  if (data.personal.email) contacts.push(data.personal.email);
  if (data.personal.phone) contacts.push(data.personal.phone);
  if (data.personal.location) contacts.push(data.personal.location);
  if (data.personal.github_url) contacts.push(data.personal.github_url.replace(/^https?:\/\//, ''));
  if (data.personal.linkedin_url) contacts.push(data.personal.linkedin_url.replace(/^https?:\/\//, ''));
  if (data.personal.portfolio_url) contacts.push(data.personal.portfolio_url.replace(/^https?:\/\//, ''));

  if (contacts.length > 0) {
    doc.setFont(baseFont, 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(71, 85, 105);
    const contactText = contacts.join('  •  ');
    const contactLines = doc.splitTextToSize(contactText, contentWidth);
    doc.text(contactLines, margin, y);
    y += contactLines.length * 3.5 + 2;
  }

  // Section renderers keyed by ResumePdfSectionKey
  const renderSummary = () => {
    if (!data.personal.summary?.trim()) return;
    drawSectionHeader('Professional Summary');
    doc.setFont(baseFont, 'normal');
    doc.setFontSize(8.6);
    doc.setTextColor(30, 41, 59);
    const summaryLines = doc.splitTextToSize(data.personal.summary.trim(), contentWidth);
    doc.text(summaryLines, margin, y);
    y += summaryLines.length * 3.8 + 2;
  };

  const renderSkills = () => {
    if (!data.skills) return;
    if (Array.isArray(data.skills)) {
      if (data.skills.length === 0) return;
      drawSectionHeader('Technical Proficiencies');
      doc.setFont(baseFont, 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(30, 41, 59);
      const skillLines = doc.splitTextToSize(data.skills.join(', '), contentWidth);
      doc.text(skillLines, margin, y);
      y += skillLines.length * 3.8 + 2;
      return;
    }

    const categoryMeta: Record<'languages' | 'frameworks' | 'cloud' | 'databases', { label: string; val?: string }> = {
      languages: { label: 'Languages', val: data.skills.languages },
      frameworks: { label: 'Frameworks & Libraries', val: data.skills.frameworks },
      cloud: { label: 'Cloud, Infrastructure & Tools', val: data.skills.cloud },
      databases: { label: 'Databases & Storage', val: data.skills.databases },
    };

    const order =
      Array.isArray(data.skill_category_order) && data.skill_category_order.length > 0
        ? Array.from(new Set([...data.skill_category_order, 'languages', 'frameworks', 'cloud', 'databases']))
        : (['languages', 'frameworks', 'cloud', 'databases'] as const);

    const hasAny = order.some((k) => Boolean(categoryMeta[k]?.val?.trim()));
    if (!hasAny) return;

    drawSectionHeader('Technical Proficiencies');
    doc.setFontSize(8.5);

    for (const key of order) {
      const cat = categoryMeta[key];
      if (!cat?.val?.trim()) continue;
      checkPageBreak(5.5);
      doc.setFont(baseFont, 'bold');
      doc.setTextColor(15, 23, 42);
      const prefix = `${cat.label}: `;
      doc.text(prefix, margin, y);
      const labelWidth = doc.getTextWidth(prefix);

      doc.setFont(baseFont, 'normal');
      doc.setTextColor(51, 65, 85);
      const valLines = doc.splitTextToSize(cat.val.trim(), contentWidth - labelWidth);
      doc.text(valLines, margin + labelWidth, y);
      y += valLines.length * 3.8 + 0.6;
    }
    y += 1.5;
  };

  const renderProjects = () => {
    const activeProjects = (data.projects || []).filter((p) => p.included !== false && p.title?.trim());
    if (activeProjects.length === 0) return;

    drawSectionHeader('Featured Capstones & Projects');
    for (const proj of activeProjects) {
      checkPageBreak(17);
      doc.setFont(baseFont, 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(proj.title, margin, y);

      const links: string[] = [];
      const gh = proj.github || proj.github_url;
      const live = proj.live || proj.live_url;
      if (gh) links.push(`GitHub: ${gh.replace(/^https?:\/\//, '')}`);
      if (live) links.push(`Live: ${live.replace(/^https?:\/\//, '')}`);

      if (links.length > 0) {
        doc.setFont(baseFont, 'normal');
        doc.setFontSize(7.4);
        doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
        const linkStr = links.join(' | ');
        const linkWidth = doc.getTextWidth(linkStr);
        if (linkWidth < contentWidth * 0.55) {
          doc.text(linkStr, margin + contentWidth - linkWidth, y);
        }
      }
      y += 3.6;

      const techStr = proj.tech || (Array.isArray(proj.technologies) ? proj.technologies.join(', ') : '');
      if (techStr) {
        doc.setFont(baseFont, 'bold');
        doc.setFontSize(7.8);
        doc.setTextColor(100, 116, 139);
        const tLines = doc.splitTextToSize(`Stack: ${techStr}`, contentWidth);
        doc.text(tLines, margin, y);
        y += tLines.length * 3.4;
      }

      if (proj.description) {
        doc.setFont(baseFont, 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(30, 41, 59);
        const bullets = proj.description.split(/\s*;\s*|\n+/).filter((b) => b.trim());
        for (const bullet of bullets) {
          checkPageBreak(4.5);
          const descLines = doc.splitTextToSize(`• ${bullet.trim()}`, contentWidth);
          doc.text(descLines, margin, y);
          y += descLines.length * 3.5 + 0.4;
        }
      }
      y += 1.5;
    }
  };

  const renderExperience = () => {
    const activeExp = (data.experiences || []).filter((e) => e.included !== false && (e.role || e.title || e.company));
    if (activeExp.length === 0) return;

    drawSectionHeader('Experience & Residency');
    for (const exp of activeExp) {
      checkPageBreak(15);
      doc.setFont(baseFont, 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      const roleName = exp.role || exp.title || 'Engineer';
      doc.text(roleName, margin, y);

      if (exp.duration) {
        doc.setFont(baseFont, 'bold');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        const durWidth = doc.getTextWidth(exp.duration);
        doc.text(exp.duration, margin + contentWidth - durWidth, y);
      }
      y += 3.5;

      doc.setFont(baseFont, 'normal');
      doc.setFontSize(8.1);
      doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
      doc.text(exp.company || '', margin, y);
      y += 3.6;

      const bullets =
        exp.bullets && exp.bullets.length > 0
          ? exp.bullets
          : exp.description
          ? exp.description.split(/\s*;\s*|\n+/)
          : [];
      doc.setFont(baseFont, 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(30, 41, 59);

      for (const bullet of bullets) {
        if (!bullet.trim()) continue;
        checkPageBreak(4.8);
        const bLines = doc.splitTextToSize(`• ${bullet.trim()}`, contentWidth);
        doc.text(bLines, margin, y);
        y += bLines.length * 3.5 + 0.4;
      }
      y += 1.5;
    }
  };

  const renderEducation = () => {
    if (!data.education) return;
    const eduList = Array.isArray(data.education) ? data.education : [data.education];
    const validEdus = eduList.filter((e) => e && (e.institution || (e as any).college || e.degree));
    if (validEdus.length === 0) return;

    drawSectionHeader('Education');
    for (const edu of validEdus) {
      checkPageBreak(11);
      const institution = edu.institution || (edu as any).college || 'Engineering Institute';
      const degree = edu.degree || 'Bachelor of Technology';
      const year = edu.year || '';
      const score = edu.score || (edu as any).cgpa;

      doc.setFont(baseFont, 'bold');
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text(degree, margin, y);

      if (year) {
        doc.setFont(baseFont, 'normal');
        doc.setFontSize(8);
        doc.setTextColor(100, 116, 139);
        const yrWidth = doc.getTextWidth(year);
        doc.text(year, margin + contentWidth - yrWidth, y);
      }
      y += 3.5;

      doc.setFont(baseFont, 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(51, 65, 85);
      let instText = institution;
      if (score) instText += `  |  Score: ${score}`;
      doc.text(instText, margin, y);
      y += 4.5;
    }
  };

  const renderCoursework = () => {
    const cwList = Array.isArray(data.coursework)
      ? data.coursework
          .filter((c) => typeof c === 'string' || c.included !== false)
          .map((c) => (typeof c === 'string' ? c : c.name))
          .filter(Boolean)
      : [];
    if (cwList.length === 0) return;

    drawSectionHeader('Relevant Coursework');
    doc.setFont(baseFont, 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(30, 41, 59);
    const cwLines = doc.splitTextToSize(cwList.join('  ·  '), contentWidth);
    checkPageBreak(cwLines.length * 3.8 + 2);
    doc.text(cwLines, margin, y);
    y += cwLines.length * 3.8 + 2;
  };

  const renderCertifications = () => {
    const certs = data.certifications;
    if (!certs) return;
    const certList = (Array.isArray(certs) ? certs : [certs]).filter(
      (c) => typeof c === 'string' || c.included !== false
    );
    if (certList.length === 0) return;

    drawSectionHeader('Verified Certifications');
    for (const c of certList) {
      checkPageBreak(6);
      doc.setFont(baseFont, 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(30, 41, 59);

      if (typeof c === 'string') {
        doc.text(`• ${c}`, margin, y);
        y += 3.8;
      } else if (c.title) {
        const meta = [c.issuer, c.date].filter(Boolean).join(' · ');
        const fullStr = meta ? `• ${c.title} (${meta})` : `• ${c.title}`;
        const cLines = doc.splitTextToSize(fullStr, contentWidth);
        doc.text(cLines, margin, y);
        y += cLines.length * 3.8;
      }
    }
  };

  const sectionRenderers: Record<ResumePdfSectionKey, () => void> = {
    SUMMARY: renderSummary,
    SKILLS: renderSkills,
    PROJECTS: renderProjects,
    EXPERIENCE: renderExperience,
    EDUCATION: renderEducation,
    COURSEWORK: renderCoursework,
    CERTIFICATIONS: renderCertifications,
  };

  const effectiveOrder =
    Array.isArray(data.section_order) && data.section_order.length > 0
      ? Array.from(new Set([...data.section_order, ...DEFAULT_SECTION_ORDER]))
      : DEFAULT_SECTION_ORDER;

  for (const sectionKey of effectiveOrder) {
    sectionRenderers[sectionKey]?.();
  }

  // Footer verification on all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `ATS-Verified Resume  •  DeploriX Academy  •  Page ${p} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 6,
      { align: 'center' }
    );
  }

  return doc.output('blob');
}

export function downloadResumePdfFile(data: ResumePdfData, filename?: string) {
  const safeName = (data.personal.name || 'Student_Resume')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_');
  const finalFilename = filename || `${safeName}_ATS_Resume.pdf`;

  const blob = generateResumePdf(data, finalFilename);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = finalFilename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
