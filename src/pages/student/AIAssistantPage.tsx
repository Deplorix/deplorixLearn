import React, { useState, useMemo } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { Sparkles, Send, Code, Bot, User, WifiOff, Trash2 } from 'lucide-react';

function renderInlineMarkdown(text: string, keyPrefix: string): React.ReactNode[] {
  const tokenPattern = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIndex = 0;

  while ((match = tokenPattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${tokenIndex++}`;
    if (token.startsWith('**')) {
      nodes.push(<strong key={key} className="font-bold">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('`')) {
      nodes.push(
        <code key={key} className="px-1 py-0.5 rounded bg-slate-200/70 text-purple-800 font-mono text-[0.95em]">
          {token.slice(1, -1)}
        </code>
      );
    } else {
      nodes.push(<em key={key}>{token.slice(1, -1)}</em>);
    }
    lastIndex = tokenPattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function renderAssistantMarkdown(text: string): React.ReactNode[] {
  const lines = text.split(/\r?\n/);
  const blocks: React.ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) {
      index += 1;
      continue;
    }

    if (line.startsWith('```')) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith('```')) {
        codeLines.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      blocks.push(
        <pre key={`code-${blocks.length}`} className="my-2 overflow-x-auto rounded-xl bg-slate-900 p-3 text-[11px] leading-relaxed text-emerald-200">
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    const heading = line.match(/^#{1,3}\s+(.+)$/);
    if (heading) {
      blocks.push(
        <h4 key={`heading-${blocks.length}`} className="mt-2 font-bold text-slate-900">
          {renderInlineMarkdown(heading[1], `heading-${blocks.length}`)}
        </h4>
      );
      index += 1;
      continue;
    }

    const listMatch = line.match(/^[-*]\s+(.+)$/);
    if (listMatch) {
      const items: string[] = [];
      while (index < lines.length) {
        const item = lines[index].trim().match(/^[-*]\s+(.+)$/);
        if (!item) break;
        items.push(item[1]);
        index += 1;
      }
      blocks.push(
        <ul key={`list-${blocks.length}`} className="my-1 list-disc space-y-1 pl-5">
          {items.map((item, itemIndex) => (
            <li key={`list-${blocks.length}-${itemIndex}`}>
              {renderInlineMarkdown(item, `list-${blocks.length}-${itemIndex}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    const paragraphLines = [line];
    index += 1;
    while (
      index < lines.length &&
      lines[index].trim() &&
      !lines[index].trim().startsWith('```') &&
      !/^#{1,3}\s+/.test(lines[index].trim()) &&
      !/^[-*]\s+/.test(lines[index].trim())
    ) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }
    blocks.push(
      <p key={`paragraph-${blocks.length}`} className="my-1">
        {renderInlineMarkdown(paragraphLines.join(' '), `paragraph-${blocks.length}`)}
      </p>
    );
  }

  return blocks;
}

export const AIAssistantPage: React.FC = () => {
  const { user, roleData, isOfflineMode } = useAuth();
  const courseTitle = roleData?.course_title || 'Your Enrolled Curriculum';

  const [messages, setMessages] = useState<Array<{ sender: 'user' | 'ai'; text: string }>>([
    {
      sender: 'ai',
      text: `Hello ${user?.name || 'Scholar'}! I am your 24/7 DeploriX Academic AI Tutor aligned with **${courseTitle}**.\n\nAsk any conceptual doubt, share a bug/code snippet, or request interview practice questions anytime.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [codeSnippet, setCodeSnippet] = useState('');
  const [showCodeBox, setShowCodeBox] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const coursePrompts = useMemo(() => {
    const lower = courseTitle.toLowerCase();
    if (lower.includes('python')) {
      return [
        'Explain async/await vs threads in Python FastAPI with an example',
        'How do SQLAlchemy database sessions prevent connection leaks?',
        'Optimize a Pandas DataFrame merge for large datasets',
        'Ask me 3 Python backend interview questions on decorators and generators',
      ];
    }
    if (lower.includes('java')) {
      return [
        'Explain Spring Boot @Transactional propagation and rollback rules',
        'How does Java HashMap handle collisions in Java 17+?',
        'Difference between REST idempotency and Kafka consumer offsets',
        'Give me 3 Java Spring Boot microservice interview questions',
      ];
    }
    if (lower.includes('hr')) {
      return [
        'Explain CTC vs In-hand salary breakdown including PF and TDS',
        'How to calculate employee attrition rate and cost-per-hire?',
        'Best Boolean search strings for sourcing full-stack engineers',
        'Ask me 3 HR Business Partner behavioral interview scenarios',
      ];
    }
    if (lower.includes('marketing')) {
      return [
        'How do ROAS, CAC, and LTV work together in Meta Ads scaling?',
        'Explain technical SEO Schema JSON-LD and Core Web Vitals',
        'How to structure a high-converting A/B landing page test?',
        'Give me 3 Performance Marketing case study interview questions',
      ];
    }
    if (lower.includes('ui') || lower.includes('ux') || lower.includes('design')) {
      return [
        'How do Figma design tokens and WCAG AA contrast ratios work?',
        'Structuring a UX case study portfolio for hiring managers',
        'When to use progressive disclosure vs tabbed navigation in SaaS?',
        'Ask me 3 Product Design critique interview questions',
      ];
    }
    return [
      'Explain discriminated unions in TypeScript with a practical example',
      'How does webhook idempotency protect payment APIs?',
      'Differences between SSE and WebSockets for real-time updates',
      'Generate 3 system design interview questions on database indexing',
    ];
  }, [courseTitle]);

  const handleAsk = async (queryText: string) => {
    const textToSend = (queryText || input).trim();
    if (!textToSend) return;

    if (isOfflineMode) {
      setMessages((prev) => [
        ...prev,
        { sender: 'user', text: textToSend },
        {
          sender: 'ai',
          text: 'You are currently in Offline Mode. Live AI doubt resolution requires an internet connection — your previous chat history stays available here.',
        },
      ]);
      setInput('');
      return;
    }

    const historyPayload = messages.slice(-8).map((m) => ({
      role: (m.sender === 'user' ? 'user' : 'model') as 'user' | 'model',
      text: m.text,
    }));

    const displayUserText = codeSnippet.trim()
      ? `${textToSend}\n\n[Attached Code / Error Snippet]`
      : textToSend;

    setMessages((prev) => [...prev, { sender: 'user', text: displayUserText }]);
    setInput('');
    setIsLoading(true);

    try {
      const res = await api.askAI({
        message: textToSend,
        topic: courseTitle,
        code: codeSnippet.trim() || undefined,
        history: historyPayload,
      });
      setMessages((prev) => [...prev, { sender: 'ai', text: res.reply }]);
      if (codeSnippet.trim()) {
        setCodeSnippet('');
        setShowCodeBox(false);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          sender: 'ai',
          text: err?.message || 'Unable to connect to the educational AI service right now. Please try again.',
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-6 sm:p-8 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold text-purple-700 mb-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>24/7 Course-Aware Educational Tutor</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            AI Academic Doubt Assistant
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Contextual explanations, code debugging, and interview prep aligned with <span className="font-bold text-slate-700">{courseTitle}</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            setMessages([
              {
                sender: 'ai',
                text: `Started a fresh doubt session for **${courseTitle}**. What can I help you solve next?`,
              },
            ])
          }
          className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>New Thread</span>
        </button>
      </div>

      {isOfflineMode && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-medium flex items-center gap-2.5">
          <WifiOff className="w-4 h-4 shrink-0" />
          <span>Offline Mode active — AI Assistant responses resume automatically when back online.</span>
        </div>
      )}

      {/* Course-Matched Quick Doubt Prompts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {coursePrompts.map((prompt, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => handleAsk(prompt)}
            className="px-4 py-2.5 rounded-2xl bg-white hover:bg-purple-50 hover:text-purple-700 border border-slate-200/80 text-xs font-semibold text-slate-700 transition-all text-left shadow-2xs cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Chat Container */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-100 flex flex-col h-[540px] overflow-hidden">
        <div className="flex-1 p-5 sm:p-6 overflow-y-auto space-y-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3 ${m.sender === 'user' ? 'flex-row-reverse' : ''}`}
            >
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  m.sender === 'user'
                    ? 'bg-purple-600 text-white'
                    : 'bg-purple-100 text-purple-700'
                }`}
              >
                {m.sender === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div
                className={`p-4 rounded-3xl text-xs max-w-2xl leading-relaxed ${
                  m.sender === 'user'
                    ? 'bg-purple-600 text-white rounded-tr-xs whitespace-pre-line'
                    : 'bg-slate-50 border border-slate-100 text-slate-800 rounded-tl-xs'
                }`}
              >
                {m.sender === 'ai' ? renderAssistantMarkdown(m.text) : m.text}
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <div className="p-4 rounded-3xl bg-slate-50 border border-slate-100 text-xs text-slate-500 font-medium">
                Analyzing your question against {courseTitle}...
              </div>
            </div>
          )}
        </div>

        {showCodeBox && (
          <div className="px-4 pt-3 pb-2 border-t border-slate-100 bg-slate-50">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-bold text-slate-600">
                Attach Code or Error Stack Trace
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowCodeBox(false);
                  setCodeSnippet('');
                }}
                className="text-[11px] font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                Remove
              </button>
            </div>
            <textarea
              value={codeSnippet}
              onChange={(e) => setCodeSnippet(e.target.value)}
              rows={4}
              placeholder="Paste your code snippet or compiler/runtime error here..."
              className="w-full p-2.5 bg-white border border-slate-200 rounded-xl font-mono text-[11px] text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-purple-500"
            />
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk('');
          }}
          className="p-4 border-t border-slate-100 flex items-center gap-2 bg-slate-50/50"
        >
          <button
            type="button"
            onClick={() => setShowCodeBox((p) => !p)}
            title="Attach code or error log"
            className={`p-2.5 rounded-2xl border text-xs font-bold transition-colors cursor-pointer ${
              showCodeBox
                ? 'bg-purple-100 border-purple-300 text-purple-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Code className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Ask any doubt on ${courseTitle}...`}
            className="flex-1 px-4 py-2.5 bg-white border border-slate-200/80 rounded-2xl text-xs text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-purple-500 shadow-2xs"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="p-2.5 rounded-2xl bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white shadow-xs transition-all cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
