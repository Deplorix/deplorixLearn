import { GoogleGenAI, Type } from '@google/genai';
import type { InterviewQuestionItem } from './types.ts';

export type InterviewDifficulty = 'Starter' | 'Intermediate' | 'Senior';

function createGeminiClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    (err as any).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`${label} timed out after ${ms}ms.`);
      (err as any).statusCode = 504;
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function normalizeGeminiError(err: any): Error {
  const raw = String(err?.message || err || 'AI service request failed.');
  let cleanMessage = raw;
  let statusCode = Number(err?.statusCode || err?.status || 502);
  try {
    const parsed = JSON.parse(raw);
    const inner = parsed?.error || parsed;
    if (inner?.message) cleanMessage = String(inner.message);
    if (inner?.code && Number(inner.code) >= 400) statusCode = Number(inner.code);
  } catch {}
  if (statusCode === 503 || /high demand|UNAVAILABLE/i.test(cleanMessage)) {
    statusCode = 503;
    cleanMessage = 'The AI interview model is temporarily busy. Please click Retry in a moment.';
  }
  const out = new Error(cleanMessage);
  (out as any).statusCode = statusCode;
  return out;
}

async function runWithTransientRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err: any) {
    const raw = String(err?.message || '');
    const isTransient = err?.status === 503 || err?.statusCode === 503 || /503|UNAVAILABLE|high demand/i.test(raw);
    if (isTransient) {
      await new Promise((r) => setTimeout(r, 1200));
      try {
        return await fn();
      } catch (retryErr: any) {
        throw normalizeGeminiError(retryErr);
      }
    }
    throw normalizeGeminiError(err);
  }
}

export async function generateCourseInterviewQuestions(params: {
  courseId: string;
  courseTitle: string;
  courseDescription?: string;
  moduleTitles: string[];
  lessonTitles: string[];
  difficulty: InterviewDifficulty;
  previousQuestions: string[];
  questionCount?: number;
}): Promise<InterviewQuestionItem[]> {
  const ai = createGeminiClient();
  const count = Math.max(4, Math.min(10, params.questionCount || 8));
  const recentAsked = params.previousQuestions.slice(0, 32);

  const prompt = `
You are a Senior Technical Hiring Panelist at DeploriX Academy conducting a live mock interview strictly tailored to a student's enrolled course.

COURSE LOCK:
- Course ID: ${params.courseId}
- Course Title: ${params.courseTitle}
- Course Description: ${params.courseDescription || 'Practical industry training program'}
- Difficulty Level: ${params.difficulty}
- Syllabus Modules: ${params.moduleTitles.length > 0 ? params.moduleTitles.join(' | ') : params.courseTitle}
- Covered Lesson Topics: ${lessonTitlesSummary(params.lessonTitles)}

STRICT RULES:
1. EVERY SINGLE QUESTION (${count} total) MUST BE 100% SPECIFIC TO "${params.courseTitle}" AND ITS DOMAIN CONCEPTS.
   - If the course is Python / AI & Data Science -> ask ONLY Python, data structures, generators/decorators, Pandas/NumPy, FastAPI/Django, Scikit-Learn/ML, SQL/vector workflows, or Python debugging/project ownership scenarios. NEVER ask Java, Spring Boot, or unrelated stack questions unless explicitly in the syllabus above.
   - If the course is Java Full-Stack -> ask ONLY Java, JVM, Collections, Spring Boot, JPA/Hibernate, SQL, React/API security, or Docker/microservices.
   - If the course is UI/UX Design -> ask ONLY Figma, design tokens, user research, IA, heuristic critique, prototyping, WCAG accessibility, or developer handoff.
   - If the course is Digital Marketing -> ask ONLY Technical SEO, Google Ads, Meta Ads funnels, GA4 attribution, CRO, CAC/LTV, and campaign growth experiments.
   - If the course is HR / Talent Acquisition -> ask ONLY sourcing funnels, structured interviewing, STAR competency scoring, offer negotiation, retention, or compliance.
   - Adapt equally cleanly to whatever "${params.courseTitle}" syllabus modules list.
2. FRESHNESS REQUIREMENT: Every practice round must feel brand new. Do NOT repeat or paraphrase any of these previously asked questions:
${recentAsked.length > 0 ? recentAsked.map((q, idx) => `   - (${idx + 1}) ${q}`).join('\n') : '   (None yet — first practice session)'}
3. Include 7 domain-specific technical/practical questions spanning the course modules and 1 STAR behavioral/project defense question rooted in "${params.courseTitle}".
4. For each question provide:
   - "category": short topic category badge from the course
   - "question": realistic, clear spoken-style interviewer question tailored to ${params.difficulty} level
   - "hints": concise key concepts an ideal answer should touch (1 sentence)
`;

  const response = await withTimeout(
    runWithTransientRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    question: { type: Type.STRING },
                    hints: { type: Type.STRING },
                  },
                  required: ['category', 'question', 'hints'],
                },
              },
            },
            required: ['questions'],
          },
        },
      })
    ),
    45000,
    'Mock interview question generation'
  );

  const rawText = (response.text ?? '').trim();
  const parsed = JSON.parse(rawText || '{}');
  const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
  if (rawQuestions.length === 0) {
    const err = new Error('AI interview generator returned zero questions. Please try again.');
    (err as any).statusCode = 502;
    throw err;
  }

  return rawQuestions.slice(0, count).map((q: any, idx: number) => ({
    id: idx + 1,
    category: String(q.category || params.courseTitle).trim(),
    question: String(q.question || '').trim(),
    hints: String(q.hints || '').trim(),
  }));
}

function lessonTitlesSummary(titles: string[]): string {
  if (!titles || titles.length === 0) return 'Core curriculum topics';
  return titles.slice(0, 24).join(', ');
}

export async function evaluateInterviewAnswer(params: {
  courseTitle: string;
  difficulty: InterviewDifficulty;
  category: string;
  question: string;
  hints: string;
  answer: string;
}): Promise<{
  score: number;
  technicalDepth: string;
  communication: string;
  tip: string;
  missingConcepts: string[];
}> {
  const ai = createGeminiClient();

  const prompt = `
You are a Senior Technical Interviewer for "${params.courseTitle}" (${params.difficulty} level) evaluating a candidate's mock interview response.

QUESTION CATEGORY: ${params.category}
INTERVIEW QUESTION: ${params.question}
EXPECTED KEY CONCEPTS: ${params.hints}

CANDIDATE'S ANSWER:
"""
${params.answer.trim()}
"""

GRADING GUIDELINES:
- Score strictly and honestly from 0 to 10 (integer or 1-decimal number):
  - 0-3: Very brief, off-topic, factually wrong, or vague filler.
  - 4-6: Partially correct but missing core mechanisms or practical examples.
  - 7-8: Solid technical understanding, accurate concepts for ${params.courseTitle}.
  - 9-10: Deep mastery, trade-offs, edge cases, and crisp structure.
- Return:
  - "score": numeric score 0..10
  - "technicalDepth": concise verdict starting with "X/10 — ..."
  - "communication": concise assessment of clarity, structure, and reasoning
  - "tip": one specific actionable coaching improvement tailored to what was missing
  - "missingConcepts": 0 to 3 short missing concept phrases (empty array if comprehensive)
`;

  const response = await withTimeout(
    runWithTransientRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.NUMBER },
              technicalDepth: { type: Type.STRING },
              communication: { type: Type.STRING },
              tip: { type: Type.STRING },
              missingConcepts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['score', 'technicalDepth', 'communication', 'tip', 'missingConcepts'],
          },
        },
      })
    ),
    30000,
    'Mock interview answer evaluation'
  );

  const parsed = JSON.parse((response.text ?? '{}').trim());
  const numScore = Math.max(0, Math.min(10, Number(parsed.score ?? 0)));
  const roundedScore = Math.round(numScore * 10) / 10;

  return {
    score: roundedScore,
    technicalDepth: String(parsed.technicalDepth || `${roundedScore}/10 — Evaluated`).trim(),
    communication: String(parsed.communication || 'Response reviewed against course rubric.').trim(),
    tip: String(parsed.tip || 'Tie your explanation to a concrete project scenario from your course.').trim(),
    missingConcepts: Array.isArray(parsed.missingConcepts)
      ? parsed.missingConcepts.map((c: any) => String(c)).filter(Boolean).slice(0, 4)
      : [],
  };
}
