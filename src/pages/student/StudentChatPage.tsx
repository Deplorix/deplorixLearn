import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import { ChatMessage } from '../../types/index.ts';
import {
  Send,
  MessageSquare,
  Paperclip,
  Code,
  User,
  CheckCheck,
  Clock,
  Search,
  Video,
  Phone,
  MoreVertical,
  Check,
  Sparkles,
  Smile
} from 'lucide-react';

interface Contact {
  id: string;
  name: string;
  role: string;
  avatar: string;
  lastMessage: string;
  lastTime: string;
  unreadCount?: number;
  isOnline: boolean;
  lastActiveAt?: string | null;
}

function formatLastSeenLabel(iso?: string | null): string {
  if (!iso) return 'Offline';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Offline';
  const diffMins = Math.max(1, Math.floor((Date.now() - ts) / 60000));
  if (diffMins < 60) return `Offline · Last seen ${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `Offline · Last seen ${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `Offline · Last seen ${diffDays}d ago`;
}

export const StudentChatPage: React.FC = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [showCodeInput, setShowCodeInput] = useState(false);
  const [codeSnippet, setCodeSnippet] = useState('');
  const [searchContact, setSearchContact] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [activeContact, setActiveContact] = useState<Contact | null>(null);

  const loadChatData = async (silent = false) => {
    if (!silent) setIsLoading(true);
    try {
      const [msgsData, mentorsData, studentsData] = await Promise.all([
        api.getMessages().catch(() => []),
        api.getMentors().catch(() => []),
        user?.role === 'MENTOR' || user?.role === 'ADMIN' || user?.role === 'SUPER_ADMIN'
          ? api.getStudents().catch(() => [])
          : Promise.resolve([]),
      ]);

      const msgsList: ChatMessage[] = Array.isArray(msgsData) ? msgsData : [];
      setMessages(msgsList);

      const contactMap = new Map<string, Contact>();
      const addContact = (
        id: string,
        name: string,
        roleLabel: string,
        avatar?: string,
        isOnline = false,
        lastActiveAt?: string | null
      ) => {
        if (!id || id === user?.id || contactMap.has(id)) return;
        const threadMsgs = msgsList.filter(
          (m) => m.sender_id === id || m.receiver_id === id
        );
        const last = threadMsgs[threadMsgs.length - 1];
        contactMap.set(id, {
          id,
          name,
          role: roleLabel,
          avatar: avatar || '/assets/images/avatar_mentor_lead_1790700055705.jpg',
          lastMessage: last ? last.content : 'Start a 1-on-1 mentorship conversation',
          lastTime: last
            ? new Date(last.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            : '',
          unreadCount: threadMsgs.filter((m) => m.sender_id === id && !m.is_read).length || undefined,
          isOnline: Boolean(isOnline),
          lastActiveAt: lastActiveAt || null,
        });
      };

      if (Array.isArray(mentorsData)) {
        mentorsData.forEach((m: any) =>
          addContact(
            m.id,
            m.name,
            m.designation || 'Faculty Mentor',
            m.avatar,
            Boolean(m.is_online),
            m.last_active_at || null
          )
        );
      }

      if (Array.isArray(studentsData)) {
        studentsData.forEach((s: any) =>
          addContact(
            s.user_id || s.id,
            s.name,
            `Student · ${s.course_title || 'Enrolled Track'}`,
            s.avatar,
            Boolean(s.is_online),
            s.last_active_at || null
          )
        );
      }

      // Include anyone who messaged the current user even if not in mentor/student list
      msgsList.forEach((m) => {
        const peerId = m.sender_id === user?.id ? m.receiver_id : m.sender_id;
        const peerName = m.sender_id === user?.id ? 'Contact' : m.sender_name;
        const peerRole = m.sender_id === user?.id ? 'Recipient' : m.sender_role || 'Member';
        if (peerId && !contactMap.has(peerId)) {
          addContact(peerId, peerName, peerRole);
        }
      });

      const list = Array.from(contactMap.values());
      setContacts(list);
      setActiveContact((prev) => {
        if (prev && list.some((c) => c.id === prev.id)) {
          return list.find((c) => c.id === prev.id) || list[0] || null;
        }
        return list[0] || null;
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadChatData(false);
    const onRealtime = (evt: Event) => {
      const detail = (evt as CustomEvent)?.detail;
      if (!detail || detail.event === 'connected') return;
      if (detail.entity && detail.entity !== 'MESSAGE' && detail.entity !== 'CHAT' && detail.entity !== 'NOTIFICATION') return;
      loadChatData(true);
    };
    window.addEventListener('dlx:realtime', onRealtime);
    const presenceTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadChatData(true);
      }
    }, 60 * 1000);
    return () => {
      window.removeEventListener('dlx:realtime', onRealtime);
      window.clearInterval(presenceTimer);
    };
  }, [user?.id]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeContact]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeContact || (!input.trim() && !codeSnippet.trim())) return;

    setIsSending(true);
    const contentToSend = input.trim() || 'Code snippet attached.';
    const snippetToSend = codeSnippet.trim() || undefined;

    try {
      const saved = await api.sendMessage({
        receiver_id: activeContact.id,
        content: contentToSend,
        code_snippet: snippetToSend,
      });
      setMessages((prev) => [...prev, saved]);
      setInput('');
      setCodeSnippet('');
      setShowCodeInput(false);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSending(false);
    }
  };

  const activeMessages = activeContact
    ? messages.filter(
        (m) =>
          (m.sender_id === user?.id && m.receiver_id === activeContact.id) ||
          (m.sender_id === activeContact.id && m.receiver_id === user?.id) ||
          (m.receiver_id === activeContact.id && !m.sender_id)
      )
    : [];

  const filteredContacts = contacts.filter((c) =>
    c.name.toLowerCase().includes(searchContact.toLowerCase()) ||
    c.role.toLowerCase().includes(searchContact.toLowerCase())
  );

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* Top Banner */}
      <div className="bg-white/90 backdrop-blur-xl rounded-3xl p-5 sm:p-6 shadow-sm border border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold mb-1.5">
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Direct Faculty & Peer Messaging</span>
          </div>
          <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
            1-on-1 Academic Mentorship Chat
          </h1>
          <p className="text-xs text-slate-500">
            {user?.role === 'MENTOR'
              ? 'Select individual enrolled students from your roster to conduct 1-on-1 code reviews and mentorship.'
              : 'Chat directly with your assigned faculty mentor in real-time with code snippet sharing.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-bold text-emerald-700">Encrypted Institutional Channel</span>
        </div>
      </div>

      {/* Main WhatsApp-Style Split Layout */}
      <div className="bg-white rounded-3xl shadow-sm border border-slate-200/80 grid grid-cols-1 md:grid-cols-12 h-[620px] overflow-hidden">
        {/* Left Column: WhatsApp Contact List (4 cols) */}
        <div className="md:col-span-4 border-r border-slate-200/80 flex flex-col bg-slate-50/50">
          {/* Search Contacts Bar */}
          <div className="p-3.5 border-b border-slate-200/80 bg-white">
            <div className="relative">
              <input
                type="text"
                value={searchContact}
                onChange={(e) => setSearchContact(e.target.value)}
                placeholder="Search mentors or students..."
                className="w-full pl-9 pr-3 py-2 bg-slate-100 border border-transparent rounded-xl text-xs focus:bg-white focus:border-slate-300 focus:outline-none"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>

          {/* Contacts List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {filteredContacts.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                {isLoading ? 'Loading contacts...' : 'No mentor contacts available yet.'}
              </div>
            ) : (
              filteredContacts.map((contact) => {
                const isSelected = activeContact?.id === contact.id;
                return (
                  <div
                    key={contact.id}
                    onClick={() => setActiveContact(contact)}
                    className={`p-3.5 flex items-center gap-3 cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-purple-50/80 border-l-4 border-purple-600'
                        : 'hover:bg-slate-100/70'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={contact.avatar}
                        alt={contact.name}
                        className="w-11 h-11 rounded-full object-cover border border-slate-200"
                      />
                      {contact.isOnline && (
                        <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between mb-0.5">
                        <h4 className={`text-xs font-bold truncate ${isSelected ? 'text-purple-900' : 'text-slate-900'}`}>
                          {contact.name}
                        </h4>
                        <span className="text-[10px] text-slate-400 shrink-0 font-mono">
                          {contact.lastTime}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 truncate">
                        {contact.lastMessage}
                      </p>

                      <span className="text-[10px] text-purple-700 font-semibold block truncate">
                        {contact.role}
                      </span>
                    </div>

                    {contact.unreadCount ? (
                      <span className="w-5 h-5 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                        {contact.unreadCount}
                      </span>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Active Conversation (8 cols) */}
        <div className="md:col-span-8 flex flex-col bg-white">
          {/* Active Contact Header */}
          <div className="p-3.5 px-5 border-b border-slate-200/80 bg-slate-50/70 flex items-center justify-between">
            {activeContact ? (
              <div className="flex items-center gap-3">
                <div className="relative">
                  <img
                    src={activeContact.avatar}
                    alt={activeContact.name}
                    className="w-10 h-10 rounded-full object-cover border border-purple-100"
                  />
                  {activeContact.isOnline && (
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border-2 border-white" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">{activeContact.name}</h3>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        activeContact.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    <span>
                      {activeContact.isOnline
                        ? 'Online · Direct Mentorship'
                        : `${formatLastSeenLabel(activeContact.lastActiveAt)} · Direct Mentorship`}
                    </span>
                  </p>
                </div>
              </div>
            ) : (
              <div className="text-xs font-bold text-slate-500">Select a contact to chat</div>
            )}

            <div className="flex items-center gap-2">
              <a
                href="https://meet.google.com/dxl-live-cohort"
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 text-xs font-bold flex items-center gap-1.5 transition-colors"
                title="Start 1-on-1 Google Meet Call"
              >
                <Video className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">1-on-1 Meet</span>
              </a>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="flex-1 p-5 overflow-y-auto space-y-4 bg-[#F8F9FD]">
            {!activeContact ? (
              <div className="py-24 text-center text-xs text-slate-400">
                No mentorship messages yet. Select a mentor or student on the left to start chatting.
              </div>
            ) : activeMessages.length === 0 ? (
              <div className="py-24 text-center text-xs text-slate-400">
                No previous messages with {activeContact.name} (0 messages). Send a technical question or code snippet below.
              </div>
            ) : (
              activeMessages.map((m) => {
                const isMe = m.sender_id === user?.id || m.sender_name === user?.name || m.sender_name === 'Me';
                return (
                  <div
                    key={m.id}
                    className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-1 px-1">
                      <span className="font-semibold text-slate-600">{m.sender_name}</span>
                      <span>·</span>
                      <span>
                        {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div
                      className={`max-w-md p-3.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                        isMe
                          ? 'bg-purple-600 text-white rounded-tr-xs'
                          : 'bg-white text-slate-800 border border-slate-100 rounded-tl-xs'
                      }`}
                    >
                      <p>{m.content}</p>

                      {m.code_snippet && (
                        <div className="mt-2 p-3 rounded-xl bg-slate-900 text-emerald-300 font-mono text-[11px] overflow-x-auto border border-slate-800">
                          <pre>{m.code_snippet}</pre>
                        </div>
                      )}

                      <div className="flex items-center justify-end gap-1 mt-1 text-[9px] opacity-75">
                        {isMe && <CheckCheck className="w-3 h-3" />}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={scrollRef} />
          </div>

          {/* Code Input Box (Collapsible) */}
          {showCodeInput && (
            <div className="p-3 bg-slate-900 border-t border-slate-800 animate-in fade-in">
              <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                <span className="font-mono text-emerald-400">TypeScript / Shell Snippet</span>
                <button
                  type="button"
                  onClick={() => setShowCodeInput(false)}
                  className="text-rose-400 hover:underline"
                >
                  Cancel
                </button>
              </div>
              <textarea
                value={codeSnippet}
                onChange={(e) => setCodeSnippet(e.target.value)}
                rows={4}
                placeholder="Paste code snippet (e.g. Dockerfile, Express route, SQL query)..."
                className="w-full p-2.5 bg-slate-950 text-emerald-300 font-mono text-xs rounded-xl focus:outline-none border border-slate-800"
              />
            </div>
          )}

          {/* Bottom Chat Input Bar */}
          <form onSubmit={handleSend} className="p-3 border-t border-slate-200/80 bg-white flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowCodeInput(!showCodeInput)}
              className={`p-2 rounded-xl transition-colors ${
                showCodeInput ? 'bg-purple-100 text-purple-700' : 'text-slate-400 hover:text-purple-600 hover:bg-slate-100'
              }`}
              title="Attach Code Snippet"
            >
              <Code className="w-4 h-4" />
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={activeContact ? `Message ${activeContact.name}...` : 'Select a contact to start messaging...'}
              disabled={!activeContact}
              className="flex-1 px-4 py-2.5 bg-slate-100 border border-transparent rounded-2xl text-xs text-slate-900 placeholder:text-slate-500 focus:bg-white focus:border-purple-300 focus:outline-none disabled:opacity-50"
            />

            <button
              type="submit"
              disabled={!activeContact || isSending || (!input.trim() && !codeSnippet.trim())}
              className="px-4 py-2.5 rounded-2xl bg-purple-600 text-white hover:bg-purple-700 transition-colors disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1.5 font-bold text-xs shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
export default StudentChatPage;
