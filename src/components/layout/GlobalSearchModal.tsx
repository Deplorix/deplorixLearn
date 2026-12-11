import React, { useState, useEffect, useRef } from 'react';
import { api } from '../../services/api.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import {
  Search,
  X,
  ArrowRight,
  BookOpen,
  User,
  FolderGit2,
  Code,
  Layers,
  BarChart3,
  FileText,
  ShieldCheck,
  Video,
  Clock,
  Sparkles,
  Command,
  Compass,
  FileCheck2,
  Calendar,
  Award,
} from 'lucide-react';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (link: string) => void;
}

export type SearchCategoryFilter = 'ALL' | 'Course' | 'Material' | 'Section' | 'Project' | 'Other';

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
}) => {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<SearchCategoryFilter>('ALL');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setResults([]);
      setSelectedIndex(0);
      setCategoryFilter('ALL');
    }
  }, [isOpen]);

  // Keyboard navigation: Escape to close, Up/Down to navigate, Enter to select
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filteredResults.length > 0 ? (prev + 1) % filteredResults.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filteredResults.length > 0 ? (prev - 1 + filteredResults.length) % filteredResults.length : 0
        );
      } else if (e.key === 'Enter') {
        if (filteredResults.length > 0 && filteredResults[selectedIndex]) {
          e.preventDefault();
          const target = filteredResults[selectedIndex];
          onClose();
          onNavigate(target.link);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, onNavigate, results, selectedIndex, categoryFilter]);

  // Search fetch with debounce
  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      setSelectedIndex(0);
      return;
    }

    const timer = setTimeout(async () => {
      setIsLoading(true);
      try {
        const data = await api.searchGlobal(query);
        setResults(data.results || []);
        setSelectedIndex(0);
      } catch (err) {
        console.error('Search error:', err);
      } finally {
        setIsLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query]);

  if (!isOpen) return null;

  const filteredResults = results.filter((item) => {
    if (categoryFilter === 'ALL') return true;
    if (categoryFilter === 'Course') return item.type === 'Course';
    if (categoryFilter === 'Material') return item.type === 'Material';
    if (categoryFilter === 'Section') return item.type === 'Section';
    if (categoryFilter === 'Project') return item.type === 'Project';
    return item.type !== 'Course' && item.type !== 'Material' && item.type !== 'Section' && item.type !== 'Project';
  });

  const getItemIcon = (type: string) => {
    const t = (type || '').toLowerCase();
    if (t.includes('section')) return <Compass className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
    if (t.includes('material') || t.includes('pdf')) return <FolderGit2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />;
    if (t.includes('course')) return <BookOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
    if (t.includes('leetcode') || t.includes('code') || t.includes('dsa')) return <Code className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    if (t.includes('project')) return <FolderGit2 className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    if (t.includes('batch')) return <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    if (t.includes('meeting')) return <Video className="w-4 h-4 text-teal-600 dark:text-teal-400" />;
    if (t.includes('profile') || t.includes('student') || t.includes('user') || t.includes('mentor'))
      return <User className="w-4 h-4 text-purple-600 dark:text-purple-400" />;
    return <FileText className="w-4 h-4 text-slate-500" />;
  };

  const getRoleSuggestions = () => {
    if (user?.role === 'STUDENT') {
      return [
        { label: 'Courses: Java & Cloud', q: 'course' },
        { label: 'Materials: Handbooks & PDFs', q: 'materials' },
        { label: 'Profile: Academic Dossier', q: 'profile' },
        { label: 'Resume: 5-Template Builder', q: 'resume' },
        { label: 'LeetCode 90-Day Arena', q: 'leetcode' },
        { label: 'Certificates & Credentials', q: 'certificate' },
      ];
    }
    if (user?.role === 'MENTOR') {
      return [
        { label: 'Mentor Reviews Queue', q: 'reviews' },
        { label: 'Course Materials', q: 'materials' },
        { label: 'Students Roster', q: 'students' },
        { label: '1-on-1 Sessions', q: 'classes' },
      ];
    }
    return [
      { label: 'Students Roster', q: 'students' },
      { label: 'Course Materials & PDFs', q: 'materials' },
      { label: 'Academic Courses', q: 'courses' },
      { label: 'Mentors Directory', q: 'mentors' },
    ];
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-14 sm:pt-20 px-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Search Modal Dialog */}
      <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[82vh]">
        {/* Search Input Bar */}
        <div className="relative border-b border-slate-100 dark:border-slate-800 flex items-center px-4 bg-white dark:bg-slate-900">
          <Search className="w-5 h-5 text-purple-600 dark:text-purple-400 shrink-0 mr-1.5" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search courses, course materials, student profile sections, and capstones..."
            className="w-full px-2 py-4 text-sm text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 bg-transparent focus:outline-none"
          />
          {query && (
            <button
              onClick={() => {
                setQuery('');
                setResults([]);
                inputRef.current?.focus();
              }}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer mr-1.5"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 rounded-md border border-slate-200 dark:border-slate-700">
            ESC
          </kbd>
        </div>

        {/* Category Filter Pills (When search results exist) */}
        {results.length > 0 && (
          <div className="px-4 py-2 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'ALL', label: 'All Results' },
                { id: 'Course', label: 'Courses' },
                { id: 'Material', label: 'Materials (PDFs)' },
                { id: 'Section', label: 'Profile Sections' },
                { id: 'Project', label: 'Projects' },
              ] as const
            ).map((cat) => {
              const count = results.filter((r) => {
                if (cat.id === 'ALL') return true;
                return r.type === cat.id;
              }).length;

              const isSelected = categoryFilter === cat.id;
              if (count === 0 && cat.id !== 'ALL') return null;

              return (
                <button
                  key={cat.id}
                  onClick={() => {
                    setCategoryFilter(cat.id);
                    setSelectedIndex(0);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-bold whitespace-nowrap transition-all cursor-pointer flex items-center gap-1 ${
                    isSelected
                      ? 'bg-purple-600 text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{cat.label}</span>
                  <span
                    className={`text-[9px] px-1 rounded-full ${
                      isSelected
                        ? 'bg-purple-700 text-purple-100'
                        : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Results Container */}
        <div className="flex-1 overflow-y-auto p-3 scrollbar-thin">
          {isLoading ? (
            <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500 flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 border-purple-600 border-t-transparent rounded-full animate-spin" />
              <span>Searching permissions-filtered academy records...</span>
            </div>
          ) : filteredResults.length > 0 ? (
            <div className="space-y-1">
              <div className="px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center justify-between">
                <span>Matching Records ({filteredResults.length})</span>
                <span className="text-[9px] text-slate-400 lowercase font-normal">Use ↑↓ arrows and Enter</span>
              </div>
              {filteredResults.map((item, idx) => {
                const isSelected = idx === selectedIndex;
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      onClose();
                      onNavigate(item.link);
                    }}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl transition-all text-left group cursor-pointer border ${
                      isSelected
                        ? 'bg-purple-50 dark:bg-purple-950/60 border-purple-200 dark:border-purple-800/80 shadow-2xs'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'bg-purple-100 dark:bg-purple-900/60'
                            : 'bg-slate-100 dark:bg-slate-800 group-hover:bg-purple-100 dark:group-hover:bg-purple-900/40'
                        }`}
                      >
                        {getItemIcon(item.type)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-xs font-bold truncate ${
                              isSelected
                                ? 'text-purple-900 dark:text-purple-200'
                                : 'text-slate-800 dark:text-slate-200 group-hover:text-purple-600 dark:group-hover:text-purple-400'
                            }`}
                          >
                            {item.title}
                          </span>
                          <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 shrink-0">
                            {item.type}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 ml-2">
                      {isSelected && (
                        <span className="hidden sm:inline-block text-[10px] font-bold text-purple-600 dark:text-purple-400 bg-purple-100/80 dark:bg-purple-950 px-2 py-0.5 rounded">
                          Enter ↵
                        </span>
                      )}
                      <ArrowRight
                        className={`w-4 h-4 transition-all ${
                          isSelected
                            ? 'text-purple-600 dark:text-purple-400 translate-x-1'
                            : 'text-slate-300 dark:text-slate-600 group-hover:text-purple-600 group-hover:translate-x-0.5'
                        }`}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : query ? (
            <div className="py-12 text-center text-xs text-slate-400 dark:text-slate-500 space-y-1.5">
              <p className="font-bold text-slate-700 dark:text-slate-300">
                No matching records found for &ldquo;{query}&rdquo;
              </p>
              <p className="text-[11px]">
                Try searching for &ldquo;course&rdquo;, &ldquo;materials&rdquo;, &ldquo;profile&rdquo;, &ldquo;resume&rdquo;, or &ldquo;leetcode&rdquo;
              </p>
            </div>
          ) : (
            <div className="p-3 text-xs text-slate-400 dark:text-slate-500 space-y-3">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-bold text-xs">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <span>Quick Navigation: Courses, Materials & Profile Sections</span>
              </div>
              <div className="flex flex-wrap gap-2 pt-0.5">
                {getRoleSuggestions().map((item) => (
                  <button
                    key={item.label}
                    onClick={() => {
                      setQuery(item.q);
                      inputRef.current?.focus();
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-purple-50 dark:hover:bg-purple-950/60 hover:text-purple-700 dark:hover:text-purple-300 text-slate-600 dark:text-slate-400 text-xs font-semibold transition-all cursor-pointer border border-transparent hover:border-purple-200 dark:hover:border-purple-800"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400 dark:text-slate-500">
          <div className="flex items-center gap-2">
            <span>Press</span>
            <kbd className="font-mono bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-bold">
              ↑↓
            </kbd>
            <span>to navigate</span>
            <span>·</span>
            <kbd className="font-mono bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-bold">
              ↵
            </kbd>
            <span>to open</span>
          </div>
          <div className="flex items-center gap-2">
            <span>Shortcut:</span>
            <kbd className="font-mono bg-white dark:bg-slate-800 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-bold">
              ⌘K / Ctrl+K
            </kbd>
          </div>
        </div>
      </div>
    </div>
  );
};
