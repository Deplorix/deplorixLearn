import { GoogleGenAI } from '@google/genai';

function createTutorClient(): GoogleGenAI {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || /^(my|your|replace|insert|add)[-_ ]?(gemini)?[-_ ]?api[-_ ]?key$/i.test(apiKey)) {
    const err = new Error(
      'AI tutor is unavailable because GEMINI_API_KEY is missing or still has a placeholder value. Configure a valid Gemini API key in the server environment and restart the server.'
    );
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

export interface TutorChatMessage {
  role: 'user' | 'model';
  text: string;
}

export async function askDeploriXAITutor(params: {
  studentName: string;
  role: string;
  courseTitle: string;
  mentorName: string;
  moduleTitles: string[];
  message: string;
  topic?: string;
  code?: string;
  history?: TutorChatMessage[];
}): Promise<{ reply: string; model: string; course_title: string }> {
  const ai = createTutorClient();
  const model = 'gemini-4-hydrogen';

  const systemInstruction = [
    `You are the DeploriX Learn 24/7 Academic AI Tutor.`,
    `Student: ${params.studentName} (${params.role}).`,
    `Enrolled Course Track: ${params.courseTitle || 'Software & Career Engineering'}.`,
    `Assigned Mentor: ${params.mentorName || 'DeploriX Faculty Mentor'}.`,
    params.moduleTitles.length > 0
      ? `Curriculum Modules: ${params.moduleTitles.slice(0, 12).join(' | ')}.`
      : '',
    `Rules:`,
    `- Clear student doubts directly, step-by-step, with clear examples in the student's actual enrolled course stack (${params.courseTitle}).`,
    `- If the student provides code or an error, pinpoint the exact bug, explain why it happens, and give clean corrected code.`,
    `- Keep explanations crisp, accurate, structured with short headings or bullet points, and end with 1 quick follow-up check or practice tip when helpful.`,
  ]
    .filter(Boolean)
    .join('\n');

  const safeHistory = Array.isArray(params.history)
    ? params.history
        .filter((h) => h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string' && h.text.trim())
        .slice(-10)
        .map((h) => ({
          role: h.role,
          parts: [{ text: h.text.trim().slice(0, 2500) }],
        }))
    : [];

  const userPromptParts = [
    params.topic ? `Topic Focus: ${params.topic}` : '',
    params.message.trim(),
    params.code && params.code.trim() ? `\nCode / Error Context:\n\`\`\`\n${params.code.trim().slice(0, 4000)}\n\`\`\`` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  const contents = [
    ...safeHistory,
    {
      role: 'user' as const,
      parts: [{ text: userPromptParts }],
    },
  ];

  let response;
  try {
    response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction,
        temperature: 0.45,
        maxOutputTokens: 1200,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/API_KEY_INVALID|API key not valid|API key expired/i.test(message)) {
      const configError = new Error(
        'AI tutor is unavailable because the server GEMINI_API_KEY is invalid or expired. Configure a valid Gemini API key in the server environment and restart the server.'
      );
      (configError as any).statusCode = 503;
      throw configError;
    }
    throw error;
  }

  const reply = (response.text || '').trim();
  if (!reply) {
    const err = new Error('The AI tutor returned an empty response. Please rephrase your question.');
    (err as any).statusCode = 502;
    throw err;
  }

  return {
    reply,
    model,
    course_title: params.courseTitle,
  };
}
