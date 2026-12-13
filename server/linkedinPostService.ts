import { GoogleGenAI } from '@google/genai';

interface LinkedInPostInput {
  prompt: string;
  courseTitle: string;
  tone: string;
  platform: 'LINKEDIN' | 'TWITTER';
  certificateName?: string;
}

function serviceError(message: string, statusCode: number): Error & { statusCode: number } {
  const error = new Error(message) as Error & { statusCode: number };
  error.statusCode = statusCode;
  return error;
}

function getGeminiApiKey(): string {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || /^(my|your|replace|insert|add)[-_ ]?(gemini)?[-_ ]?api[-_ ]?key$/i.test(apiKey)) {
    throw serviceError(
      'AI post generation is unavailable because GEMINI_API_KEY is missing or still has a placeholder value. Configure a valid Gemini API key on the server and restart it.',
      503
    );
  }
  return apiKey;
}

function createLinkedInWriter(): GoogleGenAI {
  return new GoogleGenAI({ apiKey: getGeminiApiKey() });
}

function shortenForX(text: string): string {
  if (text.length <= 280) return text;
  const shortened = text.slice(0, 277);
  const lastSpace = shortened.lastIndexOf(' ');
  return `${shortened.slice(0, lastSpace > 220 ? lastSpace : 277).trimEnd()}...`;
}

export async function generateLinkedInPost(input: LinkedInPostInput): Promise<{
  title: string;
  content: string;
  hashtags: string[];
  topic: string;
  tone: string;
  platform: 'LINKEDIN' | 'TWITTER';
  character_count: number;
}> {
  const ai = createLinkedInWriter();
  const platformName = input.platform === 'TWITTER' ? 'X' : 'LinkedIn';
  const prompt = [
    `Write one polished ${platformName} post in a ${input.tone} tone.`,
    `Student's enrolled course: ${input.courseTitle}.`,
    input.certificateName ? `Certificate name supplied by the student: ${input.certificateName}.` : '',
    `Student's description of what they want to share:\n${input.prompt}`,
    'Only claim achievements, credentials, scores, employers, or results explicitly present in the supplied details. Do not invent facts or add a certificate that was not provided.',
    input.platform === 'TWITTER' ? 'Keep the complete post, including hashtags, within 280 characters.' : 'Keep it concise, authentic, and suitable for a professional public audience.',
    'Return only the post text. Do not add a title, explanation, quotation marks, or markdown code fence.',
  ]
    .filter(Boolean)
    .join('\n\n');

  let response;
  try {
    response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction: 'You are a professional social-media writing assistant. Preserve the user-provided facts and never fabricate accomplishments.',
        temperature: 0.7,
        maxOutputTokens: input.platform === 'TWITTER' ? 120 : 450,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/API_KEY_INVALID|API key not valid|API key expired/i.test(message)) {
      throw serviceError(
        'AI post generation is unavailable because the server GEMINI_API_KEY is invalid or expired. Configure a valid Gemini API key and restart the server.',
        503
      );
    }
    throw error;
  }

  let content = (response.text || '').trim();
  if (!content) {
    throw serviceError('The AI writer returned an empty post. Please adjust your prompt and try again.', 502);
  }
  if (input.platform === 'TWITTER') content = shortenForX(content);

  const hashtags = Array.from(new Set<string>(content.match(/#[A-Za-z0-9_]+/g) || []));
  const firstLine = content.split(/\r?\n/).find((line) => line.trim() && !line.trim().startsWith('#'));

  return {
    title: firstLine?.trim().slice(0, 80) || `${platformName} Post`,
    content,
    hashtags,
    topic: input.courseTitle,
    tone: input.tone,
    platform: input.platform,
    character_count: content.length,
  };
}

interface GeminiImageResponse {
  error?: { message?: string };
  output_image?: { mime_type?: string; data?: string };
}

export async function generateLinkedInImage(input: {
  prompt: string;
  style: string;
}): Promise<{ imageUrl: string }> {
  const apiKey = getGeminiApiKey();
  const imagePrompt = [
    'Create original, polished, professional landscape artwork for a student career social-media post.',
    'Use a 16:9 composition. Do not include logos, watermarks, fake certificates, or readable text.',
    `Visual style: ${input.style}.`,
    `Subject and details: ${input.prompt}`,
  ].join('\n\n');

  let response: Response;
  try {
    response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
        'Api-Revision': '2026-05-20',
      },
      body: JSON.stringify({
        model: 'gemini-nano-banana-3',
        input: [{ type: 'text', text: imagePrompt }],
      }),
    });
  } catch {
    throw serviceError('Could not reach Gemini image generation. Check the server connection and try again.', 502);
  }

  let result: GeminiImageResponse;
  try {
    result = await response.json() as GeminiImageResponse;
  } catch {
    throw serviceError('Gemini image generation returned an invalid response. Please try again.', 502);
  }

  if (!response.ok) {
    const message = result.error?.message || '';
    if (/API_KEY_INVALID|API key not valid|API key expired/i.test(message)) {
      throw serviceError(
        'AI image generation is unavailable because the server GEMINI_API_KEY is invalid or expired. Configure a valid Gemini API key and restart the server.',
        503
      );
    }
    console.error('Gemini image generation failed:', message || `HTTP ${response.status}`);
    throw serviceError('Gemini could not generate an image right now. Please try again.', 502);
  }

  if (!result.output_image?.data) {
    throw serviceError('Gemini did not return an image. Try a different prompt.', 502);
  }

  const mimeType = result.output_image.mime_type || 'image/png';
  return { imageUrl: `data:${mimeType};base64,${result.output_image.data}` };
}
