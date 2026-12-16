import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  FilePlus2,
  Globe,
  Maximize2,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { AiChatMessage, AiChatThread } from '../types/browser';
import { formatRelativeTime, getDomainFromUrl } from '../utils/storage';

interface AiChatViewProps {
  compact?: boolean;
  isDark: boolean;
  threads: AiChatThread[];
  activeThreadId: string;
  activePageTitle: string;
  activePageUrl: string;
  isStreaming: boolean;
  onSelectThread: (threadId: string) => void;
  onNewThread: () => void;
  onDeleteThread: (threadId: string) => void;
  onSendMessage: (
    prompt: string,
    options: {
      includePageContext: boolean;
      thinkingLevel: 'low' | 'medium' | 'high';
    }
  ) => void;
  onStopStreaming: () => void;
  onRetryLast: (thinkingLevel: 'low' | 'medium' | 'high') => void;
  onSaveToNote: (title: string, content: string) => void;
  onOpenFullTab?: () => void;
  onOpenUrl?: (url: string) => void;
}

function renderInlineMarkdown(
  line: string,
  onOpenUrl?: (url: string) => void
): React.ReactNode[] {
  const tokens = line.split(/(`[^`]+`|\*\*[^*]+\*\*|https?:\/\/[^\s)]+)/g);
  return tokens.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-current/10 font-mono text-[0.88em]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (/^https?:\/\/\S+$/i.test(part)) {
      const cleanUrl = part.replace(/[.,;!?]+$/, '');
      const trailing = part.slice(cleanUrl.length);
      return (
        <React.Fragment key={idx}>
          <button
            type="button"
            onClick={() => onOpenUrl?.(cleanUrl)}
            className="text-blue-500 hover:underline break-all text-left inline"
          >
            {cleanUrl}
          </button>
          {trailing}
        </React.Fragment>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

const FormattedMessageContent: React.FC<{
  content: string;
  isDark: boolean;
  onOpenUrl?: (url: string) => void;
}> = ({ content, isDark, onOpenUrl }) => {
  const [copiedCodeIdx, setCopiedCodeIdx] = useState<number | null>(null);
  const segments = content.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-2 leading-relaxed break-words">
      {segments.map((seg, sIdx) => {
        if (seg.startsWith('```') && seg.endsWith('```')) {
          const inner = seg.slice(3, -3);
          const firstNewline = inner.indexOf('\n');
          const lang = firstNewline > 0 ? inner.slice(0, firstNewline).trim() : '';
          const code = firstNewline >= 0 ? inner.slice(firstNewline + 1) : inner;
          return (
            <div
              key={sIdx}
              className={`rounded-xl border overflow-hidden my-1.5 ${
                isDark
                  ? 'bg-zinc-950 border-zinc-800 text-zinc-100'
                  : 'bg-slate-900 border-slate-800 text-slate-100'
              }`}
            >
              <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/10 text-[11px] text-slate-400">
                <span className="font-mono">{lang || 'code'}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(code);
                    setCopiedCodeIdx(sIdx);
                    setTimeout(() => setCopiedCodeIdx(null), 1500);
                  }}
                  className="inline-flex items-center gap-1 hover:text-white"
                >
                  {copiedCodeIdx === sIdx ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-3 overflow-x-auto text-xs font-mono leading-relaxed">
                <code>{code}</code>
              </pre>
            </div>
          );
        }

        const lines = seg.split('\n');
        return (
          <div key={sIdx} className="space-y-1.5">
            {lines.map((rawLine, lIdx) => {
              const trimmed = rawLine.trim();
              if (!trimmed) return <div key={lIdx} className="h-1" />;
              if (trimmed.startsWith('### ')) {
                return (
                  <h4 key={lIdx} className="text-sm font-semibold pt-1">
                    {renderInlineMarkdown(trimmed.slice(4), onOpenUrl)}
                  </h4>
                );
              }
              if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
                const text = trimmed.replace(/^#{1,3}\s+/, '');
                return (
                  <h3 key={lIdx} className="text-sm font-semibold pt-1">
                    {renderInlineMarkdown(text, onOpenUrl)}
                  </h3>
                );
              }
              if (/^[-*]\s+/.test(trimmed)) {
                return (
                  <div key={lIdx} className="flex items-start gap-2 pl-1">
                    <span className="opacity-55 select-none">•</span>
                    <div className="flex-1 min-w-0">
                      {renderInlineMarkdown(trimmed.replace(/^[-*]\s+/, ''), onOpenUrl)}
                    </div>
                  </div>
                );
              }
              if (/^\d+\.\s+/.test(trimmed)) {
                const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
                if (match) {
                  return (
                    <div key={lIdx} className="flex items-start gap-2 pl-1">
                      <span className="opacity-65 font-mono tabular-nums text-[0.9em] shrink-0">
                        {match[1]}
                      </span>
                      <div className="flex-1 min-w-0">
                        {renderInlineMarkdown(match[2], onOpenUrl)}
                      </div>
                    </div>
                  );
                }
              }
              return <p key={lIdx}>{renderInlineMarkdown(rawLine, onOpenUrl)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
};

export const AiChatView: React.FC<AiChatViewProps> = ({
  compact = false,
  isDark,
  threads,
  activeThreadId,
  activePageTitle,
  activePageUrl,
  isStreaming,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  onSendMessage,
  onStopStreaming,
  onRetryLast,
  onSaveToNote,
  onOpenFullTab,
  onOpenUrl,
}) => {
  const hasExternalPage =
    activePageUrl.startsWith('http://') || activePageUrl.startsWith('https://');
  const activeDomain = hasExternalPage ? getDomainFromUrl(activePageUrl) : '';

  const [draft, setDraft] = useState('');
  const [includePageContext, setIncludePageContext] = useState(hasExternalPage);
  const [thinkingLevel, setThinkingLevel] = useState<'low' | 'medium' | 'high'>('medium');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedNoteId, setSavedNoteId] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement>(null);

  const activeThread = threads.find((th) => th.id === activeThreadId) || threads[0];
  const messages: AiChatMessage[] = activeThread?.messages || [];

  useEffect(() => {
    setIncludePageContext(hasExternalPage);
  }, [activePageUrl, hasExternalPage]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, messages[messages.length - 1]?.content]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || isStreaming) return;
    setDraft('');
    onSendMessage(text, {
      includePageContext: hasExternalPage && includePageContext,
      thinkingLevel,
    });
  };

  const quickPrompts = hasExternalPage
    ? [
        'Summarize this page clearly in bullet points.',
        'What are the key takeaways from this page?',
        'Explain the main concepts on this page simply.',
      ]
    : [
        'Help me plan a structured research outline.',
        'Explain a tricky programming concept step by step.',
        'Draft a clear checklist for my next project.',
      ];

  const surfaceBg = isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-white text-slate-900';
  const cardBg = isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-slate-50 border-slate-200';
  const inputBg = isDark
    ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
    : 'bg-slate-50 border-slate-200 text-slate-900';

  const renderMessageRow = (msg: AiChatMessage) => {
    const isUser = msg.role === 'user';
    return (
      <div key={msg.id} className={`flex flex-col gap-1 ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] ${
            isUser
              ? 'bg-blue-600 text-white'
              : msg.error
              ? isDark
                ? 'bg-rose-950/50 border border-rose-500/40 text-rose-200'
                : 'bg-rose-50 border border-rose-200 text-rose-900'
              : isDark
              ? 'bg-zinc-900 border border-zinc-800 text-zinc-100'
              : 'bg-slate-50 border border-slate-200 text-slate-900'
          }`}
        >
          {isUser && msg.pageTitle && (
            <div className="flex items-center gap-1.5 text-[11px] opacity-80 mb-1 pb-1 border-b border-white/20">
              <Globe className="w-3 h-3 shrink-0" />
              <span className="truncate">{msg.pageTitle}</span>
            </div>
          )}

          {msg.error ? (
            <div className="space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                <span>{msg.error}</span>
              </div>
              <button
                type="button"
                onClick={() => onRetryLast(thinkingLevel)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-medium hover:bg-rose-700"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Retry</span>
              </button>
            </div>
          ) : msg.content ? (
            <FormattedMessageContent
              content={msg.content}
              isDark={isDark}
              onOpenUrl={onOpenUrl}
            />
          ) : (
            <span className="opacity-65 italic">Thinking...</span>
          )}
        </div>

        {!isUser && msg.content && !msg.error && (
          <div className="flex items-center gap-2 px-1 text-[11px] opacity-65">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(msg.content);
                setCopiedId(msg.id);
                setTimeout(() => setCopiedId(null), 1500);
              }}
              className="inline-flex items-center gap-1 hover:opacity-100"
            >
              {copiedId === msg.id ? (
                <Check className="w-3 h-3 text-emerald-500" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
            </button>

            <span>·</span>

            <button
              type="button"
              onClick={() => {
                onSaveToNote(
                  activeThread?.title || 'AI Research Note',
                  msg.content.slice(0, 1800)
                );
                setSavedNoteId(msg.id);
                setTimeout(() => setSavedNoteId(null), 1800);
              }}
              className="inline-flex items-center gap-1 hover:opacity-100"
            >
              {savedNoteId === msg.id ? (
                <Check className="w-3 h-3 text-emerald-500" />
              ) : (
                <FilePlus2 className="w-3 h-3" />
              )}
              <span>{savedNoteId === msg.id ? 'Saved to Notes' : 'Save to Notes'}</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`flex h-full w-full min-h-0 ${compact ? 'flex-col' : 'flex-row'} ${surfaceBg}`}>
      {/* Full-Tab Left Conversations Sidebar */}
      {!compact && (
        <aside
          className={`hidden md:flex w-68 shrink-0 flex-col border-r ${
            isDark ? 'border-zinc-800 bg-zinc-950' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="p-3.5 border-b border-current/10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bot className="w-4 h-4 text-blue-500 shrink-0" />
              <span className="text-sm font-semibold">AI Conversations</span>
            </div>
            <button
              type="button"
              onClick={onNewThread}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto velo-scroll p-2.5 space-y-1">
            {threads.map((th) => {
              const active = th.id === activeThread?.id;
              return (
                <div
                  key={th.id}
                  className={`group flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs transition-colors ${
                    active
                      ? isDark
                        ? 'bg-zinc-800 text-white font-medium'
                        : 'bg-white text-slate-900 border border-slate-200 font-medium'
                      : isDark
                      ? 'text-zinc-400 hover:bg-zinc-900'
                      : 'text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectThread(th.id)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div className="truncate">{th.title}</div>
                    <div className="text-[11px] opacity-60 tabular-nums mt-0.5">
                      {th.messages.length} msg · {formatRelativeTime(th.updatedAt)}
                    </div>
                  </button>
                  {threads.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onDeleteThread(th.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:text-rose-500 shrink-0"
                      title="Delete conversation"
                      aria-label={`Delete ${th.title}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      )}

      {/* Main Chat Pane */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Top Controls Bar */}
        <div
          className={`shrink-0 flex items-center justify-between gap-2 px-3 py-2 border-b ${
            isDark ? 'border-zinc-800' : 'border-slate-200'
          }`}
        >
          {compact ? (
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <select
                value={activeThread?.id || ''}
                onChange={(e) => onSelectThread(e.target.value)}
                aria-label="Select AI conversation"
                className={`flex-1 min-w-0 rounded-lg border px-2 py-1 text-xs font-medium truncate ${inputBg}`}
              >
                {threads.map((th) => (
                  <option key={th.id} value={th.id}>
                    {th.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onNewThread}
                className="p-1.5 rounded-lg border border-current/15 hover:bg-current/5 shrink-0"
                title="New AI chat"
                aria-label="New AI chat"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              {threads.length > 1 && activeThread && (
                <button
                  type="button"
                  onClick={() => onDeleteThread(activeThread.id)}
                  className="p-1.5 rounded-lg opacity-65 hover:opacity-100 hover:text-rose-500 shrink-0"
                  title="Delete chat"
                  aria-label="Delete chat"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              {onOpenFullTab && (
                <button
                  type="button"
                  onClick={onOpenFullTab}
                  className="p-1.5 rounded-lg opacity-65 hover:opacity-100 hover:bg-current/5 shrink-0"
                  title="Open AI Chat in Full Tab"
                  aria-label="Open AI Chat in Full Tab"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 w-full max-w-4xl mx-auto">
              <div className="flex items-center gap-2 min-w-0">
                <MessageSquare className="w-4 h-4 text-blue-500 shrink-0" />
                <h1 className="text-sm sm:text-base font-semibold truncate">
                  {activeThread?.title || 'AI Chat'}
                </h1>
              </div>
              <button
                type="button"
                onClick={onNewThread}
                className="md:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-medium shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Chat</span>
              </button>
            </div>
          )}
        </div>

        {/* Messages Feed */}
        <div className="flex-1 min-h-0 overflow-y-auto velo-scroll">
          <div
            className={`${
              compact ? 'p-3 space-y-3' : 'max-w-4xl mx-auto px-4 sm:px-8 py-6 space-y-4'
            }`}
          >
            {messages.length === 0 ? (
              <div className={`rounded-2xl border p-5 space-y-4 ${cardBg}`}>
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isDark ? 'bg-blue-500/15 text-blue-400' : 'bg-blue-50 text-blue-600'
                    }`}
                  >
                    <Bot className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-sm font-semibold">Chat With AI</h2>
                    <p className="text-xs opacity-70 leading-relaxed">
                      Ask questions, brainstorm, debug code, or summarize and analyze the webpage
                      open in your active tab.
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium opacity-60">Try asking</div>
                  <div className="flex flex-col gap-1.5">
                    {quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() =>
                          onSendMessage(prompt, {
                            includePageContext: hasExternalPage && includePageContext,
                            thinkingLevel,
                          })
                        }
                        className={`text-left px-3 py-2 rounded-xl border text-xs transition-colors ${
                          isDark
                            ? 'border-zinc-800 bg-zinc-950/60 hover:bg-zinc-800'
                            : 'border-slate-200 bg-white hover:bg-slate-100'
                        }`}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map(renderMessageRow)
            )}
            <div ref={scrollEndRef} />
          </div>
        </div>

        {/* Composer Footer */}
        <div
          className={`shrink-0 border-t ${
            isDark ? 'border-zinc-800 bg-zinc-950' : 'border-slate-200 bg-white'
          } ${compact ? 'p-2.5' : 'px-4 sm:px-8 py-3.5'}`}
        >
          <form
            onSubmit={handleSubmit}
            className={`${compact ? '' : 'max-w-4xl mx-auto'} space-y-2`}
          >
            {/* Context & Thinking Level Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              {hasExternalPage ? (
                <label className="flex items-center gap-1.5 cursor-pointer min-w-0">
                  <input
                    type="checkbox"
                    checked={includePageContext}
                    onChange={(e) => setIncludePageContext(e.target.checked)}
                    className="accent-blue-600 shrink-0"
                  />
                  <Globe className="w-3 h-3 text-blue-500 shrink-0" />
                  <span className="truncate opacity-80">
                    Read {activeDomain || activePageTitle}
                  </span>
                </label>
              ) : (
                <span className="opacity-55">Velo AI Assistant</span>
              )}

              <div
                className={`flex items-center gap-0.5 p-0.5 rounded-lg border ${
                  isDark ? 'border-zinc-800 bg-zinc-900' : 'border-slate-200 bg-slate-100'
                }`}
              >
                {(
                  [
                    { id: 'low', label: 'Fast' },
                    { id: 'medium', label: 'Balanced' },
                    { id: 'high', label: 'Deep' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setThinkingLevel(opt.id)}
                    className={`px-2 py-0.5 rounded-md font-medium transition-colors whitespace-nowrap shrink-0 ${
                      thinkingLevel === opt.id
                        ? isDark
                          ? 'bg-zinc-800 text-white'
                          : 'bg-white text-slate-900 shadow-2xs'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`flex items-end gap-2 rounded-xl border px-3 py-2 ${
                isDark
                  ? 'bg-zinc-900 border-zinc-800 focus-within:border-blue-500'
                  : 'bg-slate-50 border-slate-200 focus-within:border-blue-500'
              }`}
            >
              <textarea
                rows={compact ? 2 : 2}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder={
                  hasExternalPage && includePageContext
                    ? `Ask AI about ${activeDomain}...`
                    : 'Ask AI anything...'
                }
                className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm focus:outline-none resize-none max-h-32"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStopStreaming}
                  className="p-2 rounded-lg bg-rose-600 text-white hover:bg-rose-700 shrink-0"
                  title="Stop generating"
                  aria-label="Stop generating"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-40 shrink-0"
                  title="Send message"
                  aria-label="Send message"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
