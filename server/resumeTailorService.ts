import { GoogleGenAI, Type } from '@google/genai';
import type { ResumeSectionKey } from './types.ts';

export interface TailorResumeInput {
  personal: {
    name?: string;
    phone?: string;
    email?: string;
    location?: string;
    title?: string;
    one_line_focus?: string;
    course_name?: string;
    summary?: string;
    github_url?: string;
    linkedin_url?: string;
    portfolio_url?: string;
  };
  course_id?: string;
  course_title?: string;
  education?: Array<{
    college?: string;
    institution?: string;
    degree?: string;
    field?: string;
    year?: string;
    end_year?: string;
    cgpa?: string;
    score?: string;
    includeCgpa?: boolean;
  }>;
  skills_sections?: {
    languages?: string;
    frameworks?: string;
    cloud?: string;
    databases?: string;
  };
  projects?: Array<{
    id: string;
    title: string;
    tech: string;
    description: string;
    github?: string;
    live?: string;
    included?: boolean;
  }>;
  experiences?: Array<{
    id: string;
    role: string;
    company: string;
    duration: string;
    description: string;
    included?: boolean;
  }>;
  coursework?: Array<{ id?: string; name: string; included?: boolean }>;
  certifications?: Array<{ id?: string; title: string; issuer?: string; date?: string; included?: boolean }>;
  job_description: string;
  target_job_title?: string;
  target_company?: string;
}

export interface TailorResumeResult {
  role_detected: string;
  target_company?: string;
  one_line_focus: string;
  target_title: string;
  tailored_summary: string;
  section_order: ResumeSectionKey[];
  skills_sections: {
    languages: string;
    frameworks: string;
    cloud: string;
    databases: string;
  };
  skill_category_order: Array<'languages' | 'frameworks' | 'cloud' | 'databases'>;
  projects: TailorResumeInput['projects'];
  experiences: TailorResumeInput['experiences'];
  coursework: TailorResumeInput['coursework'];
  certifications: TailorResumeInput['certifications'];
  ats_match_score: number;
  matched_keywords: string[];
  missing_keywords: string[];
  rearrangement_notes: string;
  engine: 'GEMINI_AI' | 'ATS_RULE_ENGINE';
}

type RoleArchetype =
  | 'PYTHON_AI_ML'
  | 'JAVA_FULLSTACK'
  | 'UI_UX_DESIGN'
  | 'DIGITAL_MARKETING'
  | 'FRONTEND_REACT'
  | 'DATA_ANALYTICS'
  | 'DEVOPS_CLOUD'
  | 'GENERAL_SWE';

const ARCHETYPE_KEYWORDS: Record<RoleArchetype, { label: string; keywords: string[]; defaultFocus: string }> = {
  PYTHON_AI_ML: {
    label: 'Python & AI/ML Engineer',
    keywords: ['python', 'fastapi', 'django', 'flask', 'pytorch', 'tensorflow', 'llm', 'rag', 'ai', 'ml', 'machine learning', 'nlp', 'pandas', 'numpy', 'scikit', 'langchain', 'openai', 'gemini', 'vector', 'data science'],
    defaultFocus: 'Python & AI Engineer building production ML pipelines, FastAPI services, and LLM workflows.',
  },
  JAVA_FULLSTACK: {
    label: 'Java Full-Stack Developer',
    keywords: ['java', 'spring', 'spring boot', 'hibernate', 'microservices', 'maven', 'gradle', 'kafka', 'jpa', 'j2ee', 'rest api', 'backend', 'fullstack', 'full stack', 'full-stack'],
    defaultFocus: 'Java Full-Stack Developer architecting Spring Boot microservices and scalable REST applications.',
  },
  UI_UX_DESIGN: {
    label: 'UI/UX Product Designer',
    keywords: ['ui', 'ux', 'ui/ux', 'figma', 'wireframe', 'prototype', 'design system', 'user research', 'usability', 'accessibility', 'wcag', 'adobe xd', 'sketch', 'interaction design', 'product design'],
    defaultFocus: 'UI/UX Product Designer crafting user-centered design systems, prototypes, and high-converting flows.',
  },
  DIGITAL_MARKETING: {
    label: 'Digital Marketing & Growth Specialist',
    keywords: ['seo', 'sem', 'ppc', 'google ads', 'meta ads', 'facebook ads', 'analytics', 'ga4', 'funnel', 'conversion', 'cro', 'content marketing', 'copywriting', 'social media', 'email marketing', 'hubspot', 'growth', 'campaign', 'roas'],
    defaultFocus: 'Digital Marketing & Growth Strategist scaling SEO, paid acquisition funnels, and GA4 ROI.',
  },
  FRONTEND_REACT: {
    label: 'Frontend React & TypeScript Engineer',
    keywords: ['react', 'next.js', 'nextjs', 'typescript', 'javascript', 'tailwind', 'redux', 'html', 'css', 'vite', 'frontend', 'front-end', 'ui developer', 'spa'],
    defaultFocus: 'Frontend Engineer building accessible React & TypeScript interfaces with high Core Web Vitals.',
  },
  DATA_ANALYTICS: {
    label: 'Data Analyst & BI Developer',
    keywords: ['sql', 'power bi', 'tableau', 'excel', 'data analyst', 'analytics', 'etl', 'snowflake', 'bigquery', 'looker', 'kpi', 'dashboard', 'statistics', 'python'],
    defaultFocus: 'Data Analyst transforming SQL warehouses and KPI telemetry into actionable executive dashboards.',
  },
  DEVOPS_CLOUD: {
    label: 'Cloud & DevOps Engineer',
    keywords: ['aws', 'azure', 'gcp', 'docker', 'kubernetes', 'k8s', 'terraform', 'ci/cd', 'jenkins', 'github actions', 'linux', 'devops', 'sre', 'monitoring'],
    defaultFocus: 'Cloud & DevOps Engineer automating CI/CD pipelines, containerized workloads, and AWS infrastructure.',
  },
  GENERAL_SWE: {
    label: 'Software Development Engineer',
    keywords: ['software', 'developer', 'engineer', 'api', 'database', 'sql', 'git', 'testing', 'agile', 'cloud', 'node', 'react', 'python', 'java'],
    defaultFocus: 'Software Engineer delivering clean, test-driven full-stack applications and resilient APIs.',
  },
};

const TECH_TERMS = [
  'python', 'java', 'typescript', 'javascript', 'c++', 'sql', 'go', 'rust',
  'react', 'next.js', 'nextjs', 'node.js', 'nodejs', 'express', 'spring boot', 'spring',
  'django', 'flask', 'fastapi', 'tailwind', 'angular', 'vue', 'hibernate', 'microservices',
  'postgresql', 'postgres', 'mysql', 'mongodb', 'redis', 'supabase', 'firebase', 'elasticsearch',
  'aws', 'azure', 'gcp', 'docker', 'kubernetes', 'terraform', 'ci/cd', 'github actions', 'linux', 'git',
  'figma', 'wireframing', 'prototyping', 'design system', 'user research', 'usability testing', 'adobe xd',
  'seo', 'sem', 'google ads', 'meta ads', 'ga4', 'hubspot', 'mailchimp', 'copywriting', 'cro',
  'pytorch', 'tensorflow', 'langchain', 'rag', 'llm', 'machine learning', 'deep learning', 'nlp',
  'power bi', 'tableau', 'excel', 'kafka', 'graphql', 'rest api', 'websockets', 'system design', 'dsa',
];

function detectRoleArchetype(jdLower: string, targetTitleLower: string, courseTitleLower: string): RoleArchetype {
  const combined = `${targetTitleLower} ${targetTitleLower} ${jdLower} ${courseTitleLower}`;
  let best: RoleArchetype = 'GENERAL_SWE';
  let bestScore = 0;

  (Object.keys(ARCHETYPE_KEYWORDS) as RoleArchetype[]).forEach((arch) => {
    let score = 0;
    for (const kw of ARCHETYPE_KEYWORDS[arch].keywords) {
      if (targetTitleLower.includes(kw)) score += 5;
      if (jdLower.includes(kw)) score += 2;
      if (courseTitleLower.includes(kw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = arch;
    }
  });

  return best;
}

function extractTargetTitleFromJD(jd: string, explicitTitle?: string, archetype?: RoleArchetype): string {
  if (explicitTitle?.trim()) return explicitTitle.trim();

  const lines = jd
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of lines.slice(0, 6)) {
    const m = line.match(/^(?:job\s*title|role|position|designation)\s*[:\-–]\s*(.+)$/i);
    if (m && m[1]?.trim()) {
      return m[1].trim().slice(0, 75);
    }
  }

  if (lines[0] && lines[0].length <= 65 && !lines[0].toLowerCase().startsWith('we are looking')) {
    const cleaned = lines[0].replace(/^(hiring|opening for|wanted)\s*[:\-–]?\s*/i, '').trim();
    if (cleaned.length >= 4 && cleaned.length <= 65) {
      return cleaned;
    }
  }

  return archetype ? ARCHETYPE_KEYWORDS[archetype].label : 'Software Engineer';
}

function extractJdKeywords(jdLower: string): string[] {
  const found = new Set<string>();
  for (const term of TECH_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
    if (regex.test(jdLower)) {
      found.add(term);
    }
  }

  // Also capture multi-frequency domain words (>=4 chars) not in stop words
  const stopWords = new Set([
    'with', 'that', 'this', 'from', 'your', 'will', 'have', 'experience', 'skills', 'team',
    'work', 'role', 'responsibilities', 'requirements', 'preferred', 'strong', 'good', 'looking',
    'ability', 'knowledge', 'understanding', 'years', 'must', 'using', 'build', 'building',
    'design', 'develop', 'developing', 'development', 'working', 'solutions', 'systems', 'candidate',
    'collaborate', 'including', 'ensure', 'highly', 'about', 'company', 'opportunity', 'join',
  ]);
  const tokens = jdLower.match(/[a-z][a-z0-9+#.-]{2,}/g) || [];
  const freq = new Map<string, number>();
  for (const t of tokens) {
    const clean = t.replace(/^[.-]+|[.-]+$/g, '');
    if (clean.length < 3 || stopWords.has(clean)) continue;
    freq.set(clean, (freq.get(clean) || 0) + 1);
  }
  const topTokens = Array.from(freq.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([tok]) => tok);

  for (const t of topTokens) found.add(t);
  return Array.from(found);
}

function scoreTextRelevance(text: string, jdKeywords: string[], roleKeywords: string[]): number {
  const lower = (text || '').toLowerCase();
  let score = 0;
  for (const kw of jdKeywords) {
    if (lower.includes(kw.toLowerCase())) score += 4;
  }
  for (const rkw of roleKeywords) {
    if (lower.includes(rkw.toLowerCase())) score += 2;
  }
  return score;
}

function reorderCommaSkills(rawList: string | undefined, jdKeywords: string[], roleKeywords: string[]): { value: string; score: number } {
  const items = String(rawList || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (items.length === 0) return { value: '', score: 0 };

  let totalScore = 0;
  const scored = items.map((item, idx) => {
    const lower = item.toLowerCase();
    let s = 0;
    for (const kw of jdKeywords) {
      if (lower.includes(kw) || kw.includes(lower)) s += 5;
    }
    for (const rkw of roleKeywords) {
      if (lower.includes(rkw) || rkw.includes(lower)) s += 2;
    }
    totalScore += s;
    return { item, s, idx };
  });

  scored.sort((a, b) => b.s - a.s || a.idx - b.idx);
  return {
    value: scored.map((x) => x.item).join(', '),
    score: totalScore,
  };
}

function reorderBulletDescription(desc: string, jdKeywords: string[], roleKeywords: string[]): string {
  const parts = String(desc || '')
    .split(/\s*;\s*|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length <= 1) return desc || '';

  const scored = parts.map((p, idx) => ({
    p,
    idx,
    score: scoreTextRelevance(p, jdKeywords, roleKeywords),
  }));
  scored.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return scored.map((x) => x.p).join('; ');
}

function buildSectionOrder(
  archetype: RoleArchetype,
  jdLower: string,
  hasExperience: boolean,
  hasProjects: boolean,
  hasCoursework: boolean,
  hasCertifications: boolean
): { order: ResumeSectionKey[]; rationale: string } {
  const jdStressesExperience = /years? of experience|prior experience|work history|proven track record|senior|lead/i.test(jdLower);
  const jdStressesEducation = /cgpa|gpa|university|b\.tech|graduate|degree|academic|research|internship|fresher/i.test(jdLower);

  let order: ResumeSectionKey[];
  let rationale: string;

  if (archetype === 'UI_UX_DESIGN') {
    order = jdStressesExperience && hasExperience
      ? ['SUMMARY', 'EXPERIENCE', 'PROJECTS', 'SKILLS', 'EDUCATION', 'CERTIFICATIONS', 'COURSEWORK']
      : ['SUMMARY', 'PROJECTS', 'SKILLS', 'EXPERIENCE', 'EDUCATION', 'CERTIFICATIONS', 'COURSEWORK'];
    rationale = 'Ordered Portfolio Case Studies & Design Systems above supporting sections for UI/UX screening.';
  } else if (archetype === 'DIGITAL_MARKETING') {
    order = hasExperience
      ? ['SUMMARY', 'SKILLS', 'EXPERIENCE', 'PROJECTS', 'CERTIFICATIONS', 'EDUCATION', 'COURSEWORK']
      : ['SUMMARY', 'SKILLS', 'PROJECTS', 'CERTIFICATIONS', 'EXPERIENCE', 'EDUCATION', 'COURSEWORK'];
    rationale = 'Prioritized Growth/Marketing stack, Campaigns & Certifications for Marketing/Growth ATS.';
  } else if (archetype === 'PYTHON_AI_ML' || archetype === 'DATA_ANALYTICS') {
    order = jdStressesExperience && hasExperience
      ? ['SUMMARY', 'SKILLS', 'EXPERIENCE', 'PROJECTS', 'EDUCATION', 'COURSEWORK', 'CERTIFICATIONS']
      : ['SUMMARY', 'SKILLS', 'PROJECTS', 'COURSEWORK', 'EXPERIENCE', 'EDUCATION', 'CERTIFICATIONS'];
    rationale = 'Placed Technical Stack, ML/Data Capstones & Relevant Coursework at the top for technical screening.';
  } else if (archetype === 'JAVA_FULLSTACK' || archetype === 'FRONTEND_REACT' || archetype === 'DEVOPS_CLOUD') {
    order = jdStressesExperience && hasExperience
      ? ['SUMMARY', 'SKILLS', 'EXPERIENCE', 'PROJECTS', 'EDUCATION', 'CERTIFICATIONS', 'COURSEWORK']
      : ['SUMMARY', 'SKILLS', 'PROJECTS', 'EXPERIENCE', 'EDUCATION', 'COURSEWORK', 'CERTIFICATIONS'];
    rationale = 'Placed Core Engineering Stack & Production Capstones ahead of academic history for SWE ATS.';
  } else if (jdStressesEducation) {
    order = ['SUMMARY', 'EDUCATION', 'SKILLS', 'PROJECTS', 'COURSEWORK', 'EXPERIENCE', 'CERTIFICATIONS'];
    rationale = 'Elevated Education & Technical Skills first to match early-career/fresher JD criteria.';
  } else {
    order = jdStressesExperience && hasExperience
      ? ['SUMMARY', 'EXPERIENCE', 'SKILLS', 'PROJECTS', 'EDUCATION', 'CERTIFICATIONS', 'COURSEWORK']
      : ['SUMMARY', 'SKILLS', 'PROJECTS', 'EXPERIENCE', 'EDUCATION', 'COURSEWORK', 'CERTIFICATIONS'];
    rationale = 'Arranged sections to lead with role focus, technical stack, and highest-impact projects.';
  }

  // Ensure every valid key is included once cleanly
  const validKeys: ResumeSectionKey[] = ['SUMMARY', 'SKILLS', 'PROJECTS', 'EXPERIENCE', 'EDUCATION', 'COURSEWORK', 'CERTIFICATIONS'];
  const deduped = Array.from(new Set([...order, ...validKeys]));
  void hasProjects;
  void hasCoursework;
  void hasCertifications;
  return { order: deduped, rationale };
}

function deterministicTailorResume(input: TailorResumeInput): TailorResumeResult {
  const jd = String(input.job_description || '').trim();
  const jdLower = jd.toLowerCase();
  const courseTitle = (input.course_title || input.personal.course_name || 'DeploriX Program').trim();
  const targetCompany = input.target_company?.trim();
  const archetype = detectRoleArchetype(jdLower, (input.target_job_title || '').toLowerCase(), courseTitle.toLowerCase());
  const targetTitle = extractTargetTitleFromJD(jd, input.target_job_title, archetype);
  const roleKeywords = ARCHETYPE_KEYWORDS[archetype].keywords;
  const jdKeywords = extractJdKeywords(jdLower);

  // Reorder skills inside each bucket + decide category display order
  const langRes = reorderCommaSkills(input.skills_sections?.languages, jdKeywords, roleKeywords);
  const fwRes = reorderCommaSkills(input.skills_sections?.frameworks, jdKeywords, roleKeywords);
  const cloudRes = reorderCommaSkills(input.skills_sections?.cloud, jdKeywords, roleKeywords);
  const dbRes = reorderCommaSkills(input.skills_sections?.databases, jdKeywords, roleKeywords);

  const skillCategoryOrder = (
    [
      { key: 'languages' as const, score: langRes.score },
      { key: 'frameworks' as const, score: fwRes.score },
      { key: 'cloud' as const, score: cloudRes.score },
      { key: 'databases' as const, score: dbRes.score },
    ]
      .sort((a, b) => b.score - a.score)
      .map((x) => x.key)
  );

  // Reorder projects by JD relevance
  const projects = [...(input.projects || [])]
    .map((p, idx) => {
      const text = `${p.title} ${p.tech} ${p.description}`;
      const score = scoreTextRelevance(text, jdKeywords, roleKeywords);
      return {
        proj: {
          ...p,
          description: reorderBulletDescription(p.description, jdKeywords, roleKeywords),
          included: p.included !== false,
        },
        score,
        idx,
      };
    })
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .map((x, rank) => ({
      ...x.proj,
      included: rank < 3 ? true : x.proj.included,
    }));

  // Reorder experiences & bullets by JD relevance
  const experiences = [...(input.experiences || [])]
    .map((e, idx) => {
      const text = `${e.role} ${e.company} ${e.description}`;
      const score = scoreTextRelevance(text, jdKeywords, roleKeywords);
      return {
        exp: {
          ...e,
          description: reorderBulletDescription(e.description, jdKeywords, roleKeywords),
          included: e.included !== false,
        },
        score,
        idx,
      };
    })
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .map((x) => x.exp);

  // Reorder coursework & certifications by JD relevance
  const coursework = [...(input.coursework || [])]
    .map((c, idx) => ({
      cw: { ...c, included: c.included ?? true },
      score: scoreTextRelevance(c.name, jdKeywords, roleKeywords),
      idx,
    }))
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .map((x) => x.cw);

  const certifications = [...(input.certifications || [])]
    .map((c, idx) => ({
      cert: { ...c, included: c.included ?? true },
      score: scoreTextRelevance(`${c.title} ${c.issuer || ''}`, jdKeywords, roleKeywords),
      idx,
    }))
    .sort((a, b) => b.score - a.score || a.idx - b.idx)
    .map((x) => x.cert);

  // Match keywords against entire candidate profile
  const candidateCorpus = [
    courseTitle,
    input.personal.title || '',
    input.personal.one_line_focus || '',
    input.personal.summary || '',
    langRes.value,
    fwRes.value,
    cloudRes.value,
    dbRes.value,
    ...projects.map((p) => `${p.title} ${p.tech} ${p.description}`),
    ...experiences.map((e) => `${e.role} ${e.company} ${e.description}`),
    ...coursework.map((c) => c.name),
    ...certifications.map((c) => c.title),
  ]
    .join(' ')
    .toLowerCase();

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  for (const kw of jdKeywords) {
    if (candidateCorpus.includes(kw.toLowerCase())) {
      matchedKeywords.push(kw);
    } else {
      missingKeywords.push(kw);
    }
  }

  const atsScore =
    jdKeywords.length > 0
      ? Math.min(98, Math.max(35, Math.round((matchedKeywords.length / jdKeywords.length) * 100)))
      : 72;

  const topMatchedDisplay = matchedKeywords.slice(0, 4).map((k) => k.toUpperCase()).join(', ');
  const oneLineFocus = targetCompany
    ? `${targetTitle} specializing in ${topMatchedDisplay || courseTitle} — targeting ${targetCompany}.`.slice(0, 118)
    : topMatchedDisplay
    ? `${targetTitle} focused on ${topMatchedDisplay} & ${courseTitle} engineering.`.slice(0, 118)
    : ARCHETYPE_KEYWORDS[archetype].defaultFocus;

  const matchedStackStr = matchedKeywords.slice(0, 6).join(', ') || [langRes.value, fwRes.value].filter(Boolean).join(', ');
  const tailoredSummary = `${targetTitle}${targetCompany ? ` candidate for ${targetCompany}` : ''} trained in ${courseTitle}, bringing hands-on delivery across ${matchedStackStr || 'production software systems'}.${
    projects.length > 0 ? ` Demonstrated impact via ${projects[0].title}${projects[1] ? ` and ${projects[1].title}` : ''}.` : ''
  }`;

  const { order: sectionOrder, rationale } = buildSectionOrder(
    archetype,
    jdLower,
    experiences.some((e) => e.included !== false),
    projects.some((p) => p.included !== false),
    coursework.some((c) => c.included !== false),
    certifications.some((c) => c.included !== false)
  );

  return {
    role_detected: targetTitle,
    target_company: targetCompany,
    one_line_focus: oneLineFocus,
    target_title: targetTitle,
    tailored_summary: tailoredSummary,
    section_order: sectionOrder,
    skills_sections: {
      languages: langRes.value,
      frameworks: fwRes.value,
      cloud: cloudRes.value,
      databases: dbRes.value,
    },
    skill_category_order: skillCategoryOrder,
    projects,
    experiences,
    coursework,
    certifications,
    ats_match_score: atsScore,
    matched_keywords: matchedKeywords,
    missing_keywords: missingKeywords.slice(0, 10),
    rearrangement_notes: `${rationale} Re-ranked ${projects.length} projects, ${experiences.length} experiences, and skill groups to align with "${targetTitle}".`,
    engine: 'ATS_RULE_ENGINE',
  };
}

export async function tailorAndRearrangeResumeWithJD(input: TailorResumeInput): Promise<TailorResumeResult> {
  // Always compute base deterministic structure so project/experience/coursework IDs & exact facts are preserved
  const baseline = deterministicTailorResume(input);
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();

  if (!apiKey) {
    return baseline;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const prompt = `
You are an executive ATS Resume Architect.
Rearrange and tailor this student's resume strictly using their provided facts so it aligns seamlessly to the target Job Description.

STUDENT DETAILS:
- Name: ${input.personal.name || 'Student'}
- Course Enrolled: ${input.course_title || input.personal.course_name || 'Engineering Program'}
- Target Role Override: ${input.target_job_title || 'Auto-detect from JD'}
- Target Company: ${input.target_company || 'Not specified'}
- Existing One-Line Focus: ${input.personal.one_line_focus || ''}
- Existing Summary: ${input.personal.summary || ''}
- Skills: ${JSON.stringify(input.skills_sections || {})}
- Projects (IDs preserved): ${JSON.stringify((input.projects || []).map((p) => ({ id: p.id, title: p.title, tech: p.tech, description: p.description })))}
- Experiences (IDs preserved): ${JSON.stringify((input.experiences || []).map((e) => ({ id: e.id, role: e.role, company: e.company, duration: e.duration, description: e.description })))}

EXACT JOB DESCRIPTION:
${input.job_description}

REQUIREMENTS:
1. "one_line_focus": Write ONE sharp, single-line role focus statement (max 110 characters, NO line breaks) tailored specifically to the JD role and the student's actual strengths. ("Keep one line that keeps one thing").
2. "target_title": Concise professional title matching the JD.
3. "tailored_summary": 2-3 sentence ATS-optimized summary incorporating exact JD terminology accurately without inventing experience.
4. "section_order": Return ALL 7 keys ordered for maximum impact for this exact JD role: ["SUMMARY","SKILLS","PROJECTS","EXPERIENCE","EDUCATION","COURSEWORK","CERTIFICATIONS"].
5. "project_ids_ordered" and "experience_ids_ordered": Order the candidate's existing project/experience IDs from MOST relevant to the JD to LEAST relevant.
6. "ats_match_score": Honest integer 0-100.
7. "matched_keywords" & "missing_keywords": Exact skills/keywords from the JD.
8. "rearrangement_notes": 1 sentence explaining why sections and projects were ordered this way for the JD.
`;

  try {
    const aiCall = ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            target_title: { type: Type.STRING },
            one_line_focus: { type: Type.STRING },
            tailored_summary: { type: Type.STRING },
            section_order: { type: Type.ARRAY, items: { type: Type.STRING } },
            project_ids_ordered: { type: Type.ARRAY, items: { type: Type.STRING } },
            experience_ids_ordered: { type: Type.ARRAY, items: { type: Type.STRING } },
            ats_match_score: { type: Type.INTEGER },
            matched_keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            missing_keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            rearrangement_notes: { type: Type.STRING },
          },
        },
      },
    });

    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeoutCall = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Gemini resume tailor timeout after 8000ms')), 8000);
    });

    const response = await Promise.race([aiCall, timeoutCall]).finally(() => {
      if (timer) clearTimeout(timer);
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());

    const validKeys: ResumeSectionKey[] = ['SUMMARY', 'SKILLS', 'PROJECTS', 'EXPERIENCE', 'EDUCATION', 'COURSEWORK', 'CERTIFICATIONS'];
    const aiOrder = Array.isArray(parsed.section_order)
      ? parsed.section_order
          .map((k: any) => String(k || '').toUpperCase())
          .filter((k: string): k is ResumeSectionKey => validKeys.includes(k as ResumeSectionKey))
      : baseline.section_order;
    const mergedOrder = Array.from(new Set([...aiOrder, ...validKeys]));

    const projMap = new Map((baseline.projects || []).map((p) => [p.id, p]));
    const orderedProjects: NonNullable<TailorResumeInput['projects']> = [];
    if (Array.isArray(parsed.project_ids_ordered)) {
      for (const id of parsed.project_ids_ordered) {
        const item = projMap.get(id);
        if (item) {
          orderedProjects.push(item);
          projMap.delete(id);
        }
      }
    }
    for (const remaining of projMap.values()) orderedProjects.push(remaining);

    const expMap = new Map((baseline.experiences || []).map((e) => [e.id, e]));
    const orderedExperiences: NonNullable<TailorResumeInput['experiences']> = [];
    if (Array.isArray(parsed.experience_ids_ordered)) {
      for (const id of parsed.experience_ids_ordered) {
        const item = expMap.get(id);
        if (item) {
          orderedExperiences.push(item);
          expMap.delete(id);
        }
      }
    }
    for (const remaining of expMap.values()) orderedExperiences.push(remaining);

    return {
      ...baseline,
      role_detected: parsed.target_title || baseline.role_detected,
      target_title: parsed.target_title || baseline.target_title,
      one_line_focus: String(parsed.one_line_focus || baseline.one_line_focus).replace(/\r?\n/g, ' ').slice(0, 120),
      tailored_summary: parsed.tailored_summary || baseline.tailored_summary,
      section_order: mergedOrder,
      projects: orderedProjects,
      experiences: orderedExperiences,
      ats_match_score: typeof parsed.ats_match_score === 'number' ? Math.max(0, Math.min(100, parsed.ats_match_score)) : baseline.ats_match_score,
      matched_keywords: Array.isArray(parsed.matched_keywords) && parsed.matched_keywords.length > 0 ? parsed.matched_keywords : baseline.matched_keywords,
      missing_keywords: Array.isArray(parsed.missing_keywords) ? parsed.missing_keywords : baseline.missing_keywords,
      rearrangement_notes: parsed.rearrangement_notes || baseline.rearrangement_notes,
      engine: 'GEMINI_AI',
    };
  } catch (err) {
    console.warn('Gemini resume tailor fallback to ATS rule engine:', err);
    return baseline;
  }
}
