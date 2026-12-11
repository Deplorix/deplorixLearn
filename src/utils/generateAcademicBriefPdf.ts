import { jsPDF } from 'jspdf';
import type { Assignment, Assessment, Project } from '../types/index.ts';

export interface BriefStudentContext {
  name?: string;
  deplorix_id?: string;
  course_title?: string;
}

const MARGIN_X = 14;
const CONTENT_WIDTH = 182;

function drawAcademicHeader(doc: jsPDF, docLabel: string, title: string, badgeText: string) {
  // Subtle top-right lavender accent circle
  doc.setFillColor(246, 243, 255);
  doc.circle(200, 8, 22, 'F');

  // Purple [D] Square Badge
  doc.setFillColor(124, 58, 237);
  doc.roundedRect(14, 10, 13, 13, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('D', 20.5, 19, { align: 'center' });

  // Brand Title: DeploriX Technologies
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('DeploriX', 31, 16);
  doc.setTextColor(124, 58, 237);
  doc.text('Technologies', 54, 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text('BUILD  ·  LEARN  ·  GROW', 31, 21.5);

  // Company Contact Stack
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('www.deplorixtechnologies.site', 196, 11.5, { align: 'right' });
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.text('deplorixtechnologies@gmail.com  |  +91 9945831090', 196, 16, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(100, 116, 139);
  doc.text('Electronic City Post, Hosur Road, Bengaluru - 560100', 196, 20.5, { align: 'right' });

  // Lavender Banner
  doc.setFillColor(246, 243, 255);
  doc.setDrawColor(233, 213, 255);
  doc.roundedRect(14, 28, 182, 22, 3, 3, 'FD');

  doc.setTextColor(124, 58, 237);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text(docLabel.toUpperCase(), 19, 34);

  const wrappedTitle = doc.splitTextToSize(title || 'Curriculum Specification', 124);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(wrappedTitle.length > 1 ? 10.5 : 12);
  doc.text(wrappedTitle.slice(0, 2), 19, 40.5);

  if (badgeText) {
    doc.setFillColor(237, 233, 254);
    doc.roundedRect(148, 33.5, 43, 10, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(109, 40, 217);
    doc.text(badgeText.slice(0, 22), 169.5, 39.8, { align: 'center' });
  }
}

function drawAcademicFooter(doc: jsPDF, pageNum: number) {
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setDrawColor(237, 233, 254);
  doc.line(14, pageHeight - 19, 196, pageHeight - 19);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(100, 116, 139);
  doc.text('Official Academic Brief & Evaluation Specification · DeploriX Learn', 14, pageHeight - 14);
  doc.setTextColor(124, 58, 237);
  doc.text('deplorixtechnologies@gmail.com  ·  +91 9945831090  ·  www.deplorixtechnologies.site', 14, pageHeight - 10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Page ${pageNum}`, 196, pageHeight - 10, { align: 'right' });

  doc.setFillColor(124, 58, 237);
  doc.rect(0, pageHeight - 5, 110, 5, 'F');
  doc.setFillColor(147, 51, 234);
  doc.rect(110, pageHeight - 5, 100, 5, 'F');
}

class AcademicPdfFlow {
  public doc: jsPDF;
  public y: number;
  public pageNum = 1;
  private pageHeight: number;
  private headerTitle: string;
  private headerLabel: string;
  private badgeText: string;

  constructor(headerLabel: string, headerTitle: string, badgeText: string) {
    this.doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    this.pageHeight = this.doc.internal.pageSize.getHeight();
    this.headerLabel = headerLabel;
    this.headerTitle = headerTitle;
    this.badgeText = badgeText;
    drawAcademicHeader(this.doc, headerLabel, headerTitle, badgeText);
    this.y = 56;
  }

  public ensureSpace(neededMm: number) {
    if (this.y + neededMm > this.pageHeight - 25) {
      drawAcademicFooter(this.doc, this.pageNum);
      this.doc.addPage();
      this.pageNum += 1;
      drawAcademicHeader(this.doc, this.headerLabel, this.headerTitle, this.badgeText);
      this.y = 56;
    }
  }

  public drawMetaStrip(items: Array<{ label: string; value: string }>) {
    this.ensureSpace(20);
    const colW = CONTENT_WIDTH / Math.max(1, items.length);
    this.doc.setFillColor(248, 250, 252);
    this.doc.setDrawColor(226, 232, 240);
    this.doc.roundedRect(MARGIN_X, this.y, CONTENT_WIDTH, 16, 2.5, 2.5, 'FD');

    items.forEach((item, idx) => {
      const x = MARGIN_X + idx * colW + 4;
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(6.5);
      this.doc.setTextColor(148, 163, 184);
      this.doc.text(item.label.toUpperCase(), x, this.y + 5.5);

      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8);
      this.doc.setTextColor(15, 23, 42);
      const valLines = this.doc.splitTextToSize(item.value || '—', colW - 6);
      this.doc.text(valLines[0] || '—', x, this.y + 11.5);
    });

    this.y += 22;
  }

  public drawSectionTitle(indexNum: string, title: string) {
    this.ensureSpace(14);
    this.doc.setFillColor(246, 243, 255);
    this.doc.roundedRect(MARGIN_X, this.y, 7, 6.5, 1.5, 1.5, 'F');
    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(7.5);
    this.doc.setTextColor(124, 58, 237);
    this.doc.text(indexNum, MARGIN_X + 3.5, this.y + 4.5, { align: 'center' });

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(10.5);
    this.doc.setTextColor(15, 23, 42);
    this.doc.text(title, MARGIN_X + 10, this.y + 4.7);

    this.doc.setDrawColor(237, 233, 254);
    this.doc.line(MARGIN_X, this.y + 8.5, MARGIN_X + CONTENT_WIDTH, this.y + 8.5);
    this.y += 12.5;
  }

  public drawParagraph(text: string) {
    if (!text) return;
    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(9);
    this.doc.setTextColor(51, 65, 85);
    const lines: string[] = this.doc.splitTextToSize(text, CONTENT_WIDTH);
    for (const line of lines) {
      this.ensureSpace(6);
      this.doc.text(line, MARGIN_X, this.y);
      this.y += 4.8;
    }
    this.y += 3;
  }

  public drawBulletList(items: string[], numbered = false) {
    if (!items || items.length === 0) return;
    items.forEach((raw, idx) => {
      const prefix = numbered ? `${String(idx + 1).padStart(2, '0')}.` : '•';
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(8.8);
      const wrapped: string[] = this.doc.splitTextToSize(raw, CONTENT_WIDTH - 9);
      this.ensureSpace(wrapped.length * 4.7 + 3);

      this.doc.setFont('helvetica', 'bold');
      this.doc.setTextColor(124, 58, 237);
      this.doc.text(prefix, MARGIN_X + 1, this.y);

      this.doc.setFont('helvetica', 'normal');
      this.doc.setTextColor(30, 41, 59);
      wrapped.forEach((ln, lineIdx) => {
        this.doc.text(ln, MARGIN_X + 8.5, this.y + lineIdx * 4.7);
      });
      this.y += wrapped.length * 4.7 + 2;
    });
    this.y += 2;
  }

  public drawTable(headers: string[], rows: Array<{ col1: string; col2: string; col3?: string }>) {
    if (!rows || rows.length === 0) return;
    this.ensureSpace(14);

    // Header row
    this.doc.setFillColor(246, 243, 255);
    this.doc.setDrawColor(233, 213, 255);
    this.doc.roundedRect(MARGIN_X, this.y, CONTENT_WIDTH, 8, 1.5, 1.5, 'FD');

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(7.8);
    this.doc.setTextColor(109, 40, 217);
    this.doc.text(headers[0] || 'Criterion', MARGIN_X + 3, this.y + 5.2);
    if (headers[2]) {
      this.doc.text(headers[1] || 'Details', MARGIN_X + 60, this.y + 5.2);
      this.doc.text(headers[2], MARGIN_X + CONTENT_WIDTH - 3, this.y + 5.2, { align: 'right' });
    } else {
      this.doc.text(headers[1] || 'Specification', MARGIN_X + CONTENT_WIDTH - 3, this.y + 5.2, { align: 'right' });
    }
    this.y += 10;

    rows.forEach((r) => {
      const col2Width = r.col3 !== undefined ? 90 : 112;
      const col2Lines: string[] = this.doc.splitTextToSize(r.col2 || '', col2Width);
      const rowH = Math.max(8, col2Lines.length * 4.5 + 3.5);
      this.ensureSpace(rowH + 2);

      this.doc.setDrawColor(241, 245, 249);
      this.doc.line(MARGIN_X, this.y + rowH - 1, MARGIN_X + CONTENT_WIDTH, this.y + rowH - 1);

      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(8.2);
      this.doc.setTextColor(15, 23, 42);
      const col1Lines: string[] = this.doc.splitTextToSize(r.col1 || '', 52);
      this.doc.text(col1Lines.slice(0, 2), MARGIN_X + 3, this.y + 4.5);

      this.doc.setFont('helvetica', 'normal');
      this.doc.setTextColor(51, 65, 85);
      if (r.col3 !== undefined) {
        this.doc.text(col2Lines, MARGIN_X + 60, this.y + 4.5);
        this.doc.setFont('helvetica', 'bold');
        this.doc.setTextColor(124, 58, 237);
        this.doc.text(r.col3, MARGIN_X + CONTENT_WIDTH - 3, this.y + 4.5, { align: 'right' });
      } else {
        this.doc.text(col2Lines, MARGIN_X + 65, this.y + 4.5);
      }
      this.y += rowH;
    });
    this.y += 4;
  }

  public save(filename: string): string {
    drawAcademicFooter(this.doc, this.pageNum);
    this.doc.save(filename);
    return filename;
  }
}

/**
 * Generates and downloads an exact Project Specification & Tasks Brief PDF
 */
export function downloadProjectBriefPdf(project: Project, student?: BriefStudentContext): string {
  const flow = new AcademicPdfFlow(
    'Capstone Project Brief & Exact Build Tasks',
    project.title,
    `Deadline: ${project.deadline || 'Cohort Track'}`
  );

  flow.drawMetaStrip([
    { label: 'Candidate', value: student?.name || 'Enrolled Fellow' },
    { label: 'DeploriX ID', value: student?.deplorix_id || 'VERIFIED' },
    { label: 'Course Track', value: student?.course_title || 'Engineering Cohort' },
    { label: 'Target Deadline', value: project.deadline || 'Scheduled' },
  ]);

  flow.drawSectionTitle('01', 'Brief Introduction & Architectural Objective');
  flow.drawParagraph(
    project.introduction ||
      project.description ||
      'Build a production-grade engineering deliverable demonstrating clean architecture, automated verification, and deployment readiness.'
  );
  if (project.introduction && project.description && project.introduction !== project.description) {
    flow.drawParagraph(`Core Problem Statement: ${project.description}`);
  }

  const tasks =
    project.tasks && project.tasks.length > 0
      ? project.tasks
      : [
          'Initialize a structured repository with modular architecture, linting, and environment variable templates.',
          'Implement core business logic, data validation, and error handling across all primary workflows.',
          'Write automated tests covering happy-path and edge-case behavior and push clean commits to GitHub.',
          'Deploy a live demo build and record concise architectural notes for faculty mentor review.',
        ];
  flow.drawSectionTitle('02', 'Exact Tasks You Must Build');
  flow.drawBulletList(tasks, true);

  const requirements =
    project.requirements && project.requirements.length > 0
      ? project.requirements
      : ['Production source repository on GitHub', 'Deployed live demo link', 'Architecture README & verification evidence'];
  flow.drawSectionTitle('03', 'Functional & Technical Requirements');
  flow.drawBulletList(requirements, false);

  const stackText =
    project.technology && project.technology.length > 0
      ? project.technology.join('  ·  ')
      : 'Core Curriculum Stack';
  flow.drawSectionTitle('04', 'Required Tech Stack & Submission Deliverables');
  flow.drawParagraph(`Mandatory Technology Stack: ${stackText}`);
  const deliverables =
    project.deliverables && project.deliverables.length > 0
      ? project.deliverables
      : [
          'Public or mentor-accessible GitHub repository with clean commit history and setup README.',
          'Verified live deployment URL accessible without local setup.',
          'Architectural defense notes summarizing trade-offs and test outcomes.',
        ];
  flow.drawBulletList(deliverables, false);

  const rubric =
    project.rubric && project.rubric.length > 0
      ? project.rubric
      : [
          { criterion: 'Architecture & Code Modularity', weight: '30%', expectations: 'Clean layering, separation of concerns, and maintainable patterns.' },
          { criterion: 'Feature Completeness & Edge Cases', weight: '35%', expectations: 'All required workflows operate reliably under valid and invalid inputs.' },
          { criterion: 'Testing, Documentation & Deployment', weight: '25%', expectations: 'Automated tests pass, live deployment verified, clear README.' },
          { criterion: 'Git Hygiene & Mentor Defense', weight: '10%', expectations: 'Atomic commits and clear explanation of engineering decisions.' },
        ];
  flow.drawSectionTitle('05', 'Mentor Evaluation Rubric (100 Points)');
  flow.drawTable(
    ['Criterion', 'Evaluation Expectations', 'Weight'],
    rubric.map((r) => ({ col1: r.criterion, col2: r.expectations, col3: r.weight }))
  );

  const slug = (project.title || 'project')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
  return flow.save(`DLX_Project_Brief_${slug}.pdf`);
}

/**
 * Generates and downloads an exact Assessment Preparation & Syllabus Brief PDF
 */
export function downloadAssessmentBriefPdf(assessment: Assessment, student?: BriefStudentContext): string {
  const flow = new AcademicPdfFlow(
    'Technical Assessment Brief & Syllabus Guide',
    assessment.title,
    `${assessment.total_marks || 100} Marks · ${assessment.duration_minutes || 45}m`
  );

  flow.drawMetaStrip([
    { label: 'Candidate', value: student?.name || 'Enrolled Fellow' },
    { label: 'DeploriX ID', value: student?.deplorix_id || 'VERIFIED' },
    { label: 'Duration / Marks', value: `${assessment.duration_minutes} Mins · ${assessment.total_marks} Pts` },
    { label: 'Passing Score', value: `${assessment.passing_marks || Math.round((assessment.total_marks || 100) * 0.7)} / ${assessment.total_marks} Pts` },
  ]);

  flow.drawSectionTitle('01', 'Brief Introduction & Exam Objective');
  flow.drawParagraph(
    assessment.introduction ||
      assessment.description ||
      'Formal technical evaluation verifying deep conceptual mastery and practical problem-solving ability across core curriculum concepts.'
  );

  const includedTopics =
    assessment.included_topics && assessment.included_topics.length > 0
      ? assessment.included_topics
      : [
          assessment.description || 'Core syllabus fundamentals and practical architectural reasoning',
          'Scenario-based debugging, edge-case analysis, and best-practice trade-offs',
          'Production reliability, security, and performance optimization concepts',
        ];
  flow.drawSectionTitle('02', 'What Is Included in This Assessment');
  flow.drawBulletList(includedTopics, true);

  if (assessment.format_breakdown && assessment.format_breakdown.length > 0) {
    flow.drawSectionTitle('03', 'Assessment Format & Marks Breakdown');
    flow.drawTable(
      ['Section', 'Topics Tested & Response Type', 'Marks'],
      assessment.format_breakdown.map((fb) => ({
        col1: fb.section,
        col2: fb.details,
        col3: `${fb.marks} Marks`,
      }))
    );
  }

  const checklist =
    assessment.preparation_checklist && assessment.preparation_checklist.length > 0
      ? assessment.preparation_checklist
      : [
          'Review all module lectures, hands-on lab solutions, and prerequisite practical assignments.',
          'Practice explaining architectural trade-offs concisely with concrete examples.',
          'Verify stable network connectivity before starting the timed assessment.',
        ];
  flow.drawSectionTitle(assessment.format_breakdown?.length ? '04' : '03', 'Preparation Checklist & Exact Tasks to Review');
  flow.drawBulletList(checklist, false);

  flow.drawSectionTitle(assessment.format_breakdown?.length ? '05' : '04', 'Academic Integrity & Submission Guidelines');
  flow.drawBulletList(
    [
      `Due Date: ${assessment.due_date || 'Cohort Deadline'} · Complete all prerequisite assignments before starting.`,
      'Write structured, clear technical explanations rather than single-word responses to maximize rubric credit.',
      'Submitted answers are logged immediately to your verified DeploriX Academic Transcript.',
    ],
    false
  );

  const slug = (assessment.title || 'assessment')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
  return flow.save(`DLX_Assessment_Brief_${slug}.pdf`);
}

/**
 * Generates and downloads a Practical Assignment Brief PDF
 */
export function downloadAssignmentBriefPdf(assignment: Assignment, student?: BriefStudentContext): string {
  const flow = new AcademicPdfFlow(
    'Practical Assignment Specification Brief',
    assignment.title,
    `Max Score: ${assignment.max_score || 100} Pts`
  );

  flow.drawMetaStrip([
    { label: 'Candidate', value: student?.name || 'Enrolled Fellow' },
    { label: 'DeploriX ID', value: student?.deplorix_id || 'VERIFIED' },
    { label: 'Deadline', value: assignment.deadline || 'Cohort Track' },
    { label: 'Max Score', value: `${assignment.max_score || 100} Points` },
  ]);

  flow.drawSectionTitle('01', 'Brief Introduction & Assignment Goal');
  flow.drawParagraph(
    assignment.introduction ||
      assignment.description ||
      'Complete the practical implementation assignment and submit both your GitHub repository link and live verification link.'
  );

  const tasks =
    assignment.tasks && assignment.tasks.length > 0
      ? assignment.tasks
      : [
          assignment.description || 'Implement the complete functional solution cleanly.',
          'Include reproducible verification tests, screenshots or README instructions.',
          'Push your implementation to GitHub and submit the Live Demo URL in the portal.',
        ];
  flow.drawSectionTitle('02', 'Exact Tasks & Requirements');
  flow.drawBulletList(tasks, true);

  const deliverables =
    assignment.deliverables && assignment.deliverables.length > 0
      ? assignment.deliverables
      : [
          'GitHub Repository URL containing clean, documented source files.',
          'Live Demo / Deployment URL demonstrating working functionality.',
          'Short engineering summary notes highlighting key patterns used.',
        ];
  flow.drawSectionTitle('03', 'Submission Deliverables');
  flow.drawBulletList(deliverables, false);

  const slug = (assignment.title || 'assignment')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 48);
  return flow.save(`DLX_Assignment_Brief_${slug}.pdf`);
}
