'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { marked } from 'marked';
import { backendApi } from './services/backendApi';
import './styles/markdown.css';
import NewSubjectModal from './components/NewSubjectModal';
import ConfirmModal from './components/ConfirmModal';
import SubjectSidebar from './components/SubjectSidebar';
import QuizSection from './components/quiz/QuizSection';
import { QuizData, parseQuizContent } from './components/quiz/types';
import {
  ArrowUpIcon,
  CheckIcon,
  ChevronIcon,
  CrossIcon,
  SidebarIcon,
  StopIcon,
} from './components/icons';
// ── Types ──────────────────────────────────────────────────────────────────────

type StepStatus = 'running' | 'done' | 'error';

interface Step {
  id: string;
  label: string;
  status: StepStatus;
  startedAt: number;
  endedAt?: number;
}

interface ChatMessage {
  id: string;
  question: string;
  steps: Step[];
  answer: string | null;
  quiz?: QuizData | null;
  phase: 'working' | 'answering' | 'done';
}

// ── Constants ──────────────────────────────────────────────────────────────────

const WS_BASE = 'ws://localhost:8000/msg';
const STEP_WINDOW = 3;

// ── Helpers ────────────────────────────────────────────────────────────────────

function renderMd(content: string | unknown[]): { __html: string } {
  const text = Array.isArray(content)
    ? content.map((part: any) => (typeof part === 'string' ? part : part?.text ?? '')).join('')
    : content;
  const result = marked.parse(text ?? '');
  return { __html: typeof result === 'string' ? result : text };
}

function applyStepEvent(steps: Step[], label: string): Step[] {
  const now = Date.now();
  const closed = steps.map((s) =>
    s.status === 'running' ? { ...s, status: 'done' as const, endedAt: now } : s
  );
  return [
    ...closed,
    {
      id: `${steps.length}-${label}`,
      label,
      status: 'running',
      startedAt: now,
    },
  ];
}

function finishSteps(steps: Step[]): Step[] {
  const now = Date.now();
  return steps.map((s) => (s.status === 'running' ? { ...s, status: 'done' as const, endedAt: now } : s));
}

// ── useElapsed (live seconds counter for running steps) ────────────────────────

function useElapsed(step: Step) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (step.status !== 'running') return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [step.status]);
  const end = step.endedAt ?? Date.now();
  return Math.max(0, Math.round((end - step.startedAt) / 1000));
}

// ── StepRow ────────────────────────────────────────────────────────────────────

function StepRow({ step }: { step: Step }) {
  const secs = useElapsed(step);
  return (
    <li className={`step step--${step.status}`}>
      <span className="step__icon">
        {step.status === 'running' && <span className="spinner" />}
        {step.status === 'done' && <CheckIcon />}
        {step.status === 'error' && <CrossIcon />}
      </span>
      <span className="step__label">
        {step.label}
        {step.status === 'running' && <span className="sr-only"> (in progress)</span>}
      </span>
      {step.status === 'running' && secs >= 2 && <span className="step__time">{secs}s</span>}
    </li>
  );
}

// ── StepTimeline (live: last 3 steps) ──────────────────────────────────────────

function StepTimeline({ steps }: { steps: Step[] }) {
  const hidden = Math.max(0, steps.length - STEP_WINDOW);
  const visible = steps.slice(-STEP_WINDOW);
  return (
    <div className="steps" aria-live="polite">
      {hidden > 0 && (
        <div className="steps__more">
          {hidden} earlier {hidden === 1 ? 'step' : 'steps'}
        </div>
      )}
      <ul className="steps__list" role="list">
        {visible.map((s) => (
          <StepRow key={s.id} step={s} />
        ))}
      </ul>
    </div>
  );
}

// ── StepSummary (collapsed history after the answer) ───────────────────────────

function StepSummary({ steps }: { steps: Step[] }) {
  const [open, setOpen] = useState(false);
  if (steps.length === 0) return null;
  const total = Math.round(
    ((steps.at(-1)?.endedAt ?? Date.now()) - steps[0].startedAt) / 1000
  );
  const failed = steps.some((s) => s.status === 'error');
  return (
    <div className="stepsummary" data-open={open}>
      <button
        type="button"
        className="stepsummary__btn"
        aria-expanded={open}
        aria-controls="step-history"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="stepsummary__icon">{failed ? <CrossIcon /> : <CheckIcon />}</span>
        <span>
          {failed ? 'Finished with errors' : 'Completed'} {steps.length}{' '}
          {steps.length === 1 ? 'step' : 'steps'}
          {total > 0 && <span className="stepsummary__time"> · {total}s</span>}
        </span>
        <span className="stepsummary__chev"><ChevronIcon /></span>
      </button>
      <div className="stepsummary__body" id="step-history">
        <div className="stepsummary__inner">
          <ul className="steps__list" role="list">
            {steps.map((s) => (
              <StepRow key={s.id} step={s} />
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

// ── Composer ───────────────────────────────────────────────────────────────────

interface ComposerProps {
  online: boolean;
  busy: boolean;
  onSend: (text: string) => void;
  onStop: () => void;
}

function Composer({ online, busy, onSend, onStop }: ComposerProps) {
  const [value, setValue] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = '0px';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  }, [value]);

  const canSend = online && !busy && value.trim().length > 0;

  function submit() {
    if (!canSend) return;
    onSend(value.trim());
    setValue('');
  }

  return (
    <div className="composer-dock">
      <div className="composer" data-offline={!online}>
        <textarea
          ref={ref}
          className="composer__input"
          rows={1}
          value={value}
          placeholder="Ask anything"
          aria-label="Message"
          disabled={!online}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <div className="composer__bar">
          <span className="status" role="status">
            <span className={`status__dot ${online ? 'is-online' : 'is-offline'}`} aria-hidden="true" />
            {online ? 'Online' : 'Offline'}
          </span>

          <span className="composer__spacer" />

          {!online && (
            <span className="offline-notice">Reconnecting…</span>
          )}

          {busy ? (
            <button type="button" className="send send--stop" onClick={onStop} aria-label="Stop generating">
              <StopIcon />
            </button>
          ) : (
            <button type="button" className="send" onClick={submit} disabled={!canSend} aria-label="Send message">
              <ArrowUpIcon />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Empty state ────────────────────────────────────────────────────────────────

function EmptyState({ subject, onSuggestion }: { subject: string; onSuggestion: (q: string) => void }) {
  const suggestions = [
    `Summarize ${subject || 'my notes'}`,
    'Explain the key concepts',
    'Quiz me on this topic',
  ];
  return (
    <div className="empty-state">
      <p className="empty-state__title">What would you like to know?</p>
      <p className="empty-state__hint">
        Ask anything about {subject || 'your notes'}
      </p>
      <div className="empty-state__chips">
        {suggestions.map((s) => (
          <button key={s} className="empty-state__chip" onClick={() => onSuggestion(s)}>
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function StudyChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [folderStructure, setFolderStructure] = useState<Record<string, string[]>>({});
  const [subject, setSubject] = useState<string>('');
  const [isConnected, setIsConnected] = useState(false);

  const socketRef = useRef<WebSocket | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const [showJump, setShowJump] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showNewSubject, setShowNewSubject] = useState(false);
  const [uploadTargetSubject, setUploadTargetSubject] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    folderName: string;
    fileName?: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Derived state
  const isWaiting = messages.length > 0 && messages[messages.length - 1].phase === 'working';

  // ── Autoscroll ──────────────────────────────────────────────────────────────

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (isNearBottom) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Track scroll position for "jump to latest"
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    function onScroll() {
      const gap = el!.scrollHeight - el!.scrollTop - el!.clientHeight;
      setShowJump(gap > 200);
    }
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => el.removeEventListener('scroll', onScroll);
  }, []);

  function jumpToBottom() {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }

  // ── WebSocket ───────────────────────────────────────────────────────────────

  const connectWebSocket = useCallback((targetSubject: string) => {
    if (!targetSubject) return;
    socketRef.current?.close();

    const ws = new WebSocket(`${WS_BASE}?subject=${encodeURIComponent(targetSubject)}`);
    socketRef.current = ws;

    ws.onopen = () => setIsConnected(true);
    ws.onclose = () => setIsConnected(false);
    ws.onerror = () => setIsConnected(false);

    ws.onmessage = (e: MessageEvent) => {
      try {
        const data = JSON.parse(e.data) as {
          type: string;
          msg?: string;
          content?: unknown;
        };
        const msgId = activeIdRef.current;
        if (!msgId) return;

        if (data.type === 'STEP' && data.msg) {
          const stepLabel = data.msg;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === msgId
                ? { ...m, steps: applyStepEvent(m.steps, stepLabel) }
                : m
            )
          );
        } else if (data.type === 'ANS') {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === msgId
                ? { ...m, steps: finishSteps(m.steps), answer: data.msg ?? null, phase: 'done' }
                : m
            )
          );
          activeIdRef.current = null;
        } else if (data.type === 'TEST') {
          const parsedQuiz = parseQuizContent(data.content ?? data.msg);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === msgId
                ? {
                    ...m,
                    steps: finishSteps(m.steps),
                    quiz: parsedQuiz,
                    answer: parsedQuiz ? m.answer : 'Failed to load quiz questions.',
                    phase: 'done',
                  }
                : m
            )
          );
          activeIdRef.current = null;
        }
      } catch {
        // ignore non-JSON frames
      }
    };
  }, []);

  useEffect(() => {
    if (subject) connectWebSocket(subject);
    return () => socketRef.current?.close();
  }, [subject, connectWebSocket]);

  // ── Send ────────────────────────────────────────────────────────────────────

  const sendMessage = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed || socketRef.current?.readyState !== WebSocket.OPEN) return;

    const newId = `msg-${Date.now()}`;
    activeIdRef.current = newId;

    setMessages((prev) => [
      ...prev,
      { id: newId, question: trimmed, steps: [], answer: null, phase: 'working' },
    ]);

    socketRef.current!.send(JSON.stringify({ query: trimmed }));
  }, []);

  const handleStop = useCallback(() => {
    // Close and reconnect to stop generation
    socketRef.current?.close();
    if (activeIdRef.current) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === activeIdRef.current
            ? { ...m, steps: finishSteps(m.steps), phase: 'done' }
            : m
        )
      );
      activeIdRef.current = null;
    }
    if (subject) connectWebSocket(subject);
  }, [subject, connectWebSocket]);

  const handleSubjectChange = useCallback(
    (newSubject: string) => {
      if (newSubject === subject) return;
      setMessages([]);
      setSubject(newSubject);
    },
    [subject]
  );

  // ── Fetch subjects ──────────────────────────────────────────────────────────

  const loadSubjects = useCallback(async (selectSubject?: string) => {
    try {
      const res = await backendApi.get('/getFolderStructure');
      const rawData = (res.data ?? {}) as Record<string, string[]>;
      const data = Object.fromEntries(
        Object.entries(rawData).filter(([key]) => key.toLowerCase() !== 'root')
      );
      const keys = Object.keys(data);
      setFolderStructure(data);
      if (selectSubject && keys.includes(selectSubject)) {
        setSubject((cur) => {
          if (cur !== selectSubject) {
            setMessages([]);
          }
          return selectSubject;
        });
      } else if (!selectSubject) {
        setSubject((cur) => (cur && keys.includes(cur) ? cur : keys[0] ?? ''));
      }
    } catch (err) {
      console.error('Failed to load subjects:', err);
    }
  }, []);

  useEffect(() => {
    loadSubjects();
  }, [loadSubjects]);

  const handleConfirmDelete = useCallback(async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const params = deleteTarget.fileName
        ? { folderName: deleteTarget.folderName, fileName: deleteTarget.fileName }
        : { folderName: deleteTarget.folderName };

      await backendApi.delete('/delete', { params });

      if (!deleteTarget.fileName && deleteTarget.folderName === subject) {
        setMessages([]);
      }
      await loadSubjects();
      setDeleteTarget(null);
    } catch (err) {
      console.error('Failed to delete:', err);
      setDeleteError('Failed to delete. Please try again.');
    } finally {
      setDeleting(false);
    }
  }, [deleteTarget, subject, loadSubjects]);

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="chat-shell">
      <SubjectSidebar
        open={sidebarOpen}
        onToggle={() => setSidebarOpen((v) => !v)}
        folderStructure={folderStructure}
        activeSubject={subject}
        onSelectSubject={handleSubjectChange}
        onAddSubject={() => {
          setUploadTargetSubject(null);
          setShowNewSubject(true);
        }}
        onUploadToSubject={(target) => {
          setUploadTargetSubject(target);
          setShowNewSubject(true);
        }}
        onDeleteSubject={(folderName) => {
          setDeleteError(null);
          setDeleteTarget({ folderName });
        }}
        onDeleteFile={(folderName, fileName) => {
          setDeleteError(null);
          setDeleteTarget({ folderName, fileName });
        }}
      />

      <div className="chat-main">
        {/* Header — minimal */}
        <header className="chat-header">
          <div className="flex items-center gap-2">
            {!sidebarOpen && (
              <button
                type="button"
                className="sidebar-icon-btn"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open subjects sidebar"
                title="Open subjects sidebar"
              >
                <SidebarIcon />
              </button>
            )}
            <span className="chat-header__brand">StudyBuddy</span>
          </div>
          {subject && (
            <span className="pill" title={`Active subject: ${subject}`}>
              <span className="pill__label">Subject:</span>
              <span className="pill__value">{subject}</span>
            </span>
          )}
        </header>

      {/* Messages */}
      <main className="chat-scroll" ref={scrollRef}>
        {messages.length === 0 ? (
          <EmptyState subject={subject} onSuggestion={sendMessage} />
        ) : (
          <div className="chat-column">
            {messages.map((msg) => (
              <div key={msg.id} className="msg-pair">
                {/* User message */}
                <div className="msg-user">
                  <div className="msg-user__bubble">{msg.question}</div>
                </div>

                {/* Assistant message */}
                <div className="msg-assistant">
                  {/* Live step timeline while working */}
                  {msg.phase === 'working' && <StepTimeline steps={msg.steps} />}

                  {/* Collapsed step summary after answer */}
                  {msg.phase !== 'working' && msg.steps.length > 0 && (
                    <StepSummary steps={msg.steps} />
                  )}

                  {/* Markdown answer */}
                  {msg.answer && (
                    <div
                      className="markdown"
                      dangerouslySetInnerHTML={renderMd(msg.answer)}
                    />
                  )}

                  {/* Interactive quiz */}
                  {msg.quiz && <QuizSection quiz={msg.quiz} />}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </main>

      {/* Jump to bottom */}
      {showJump && messages.length > 0 && (
        <button className="jump-bottom" onClick={jumpToBottom}>
          ↓ Jump to latest
        </button>
      )}

      {/* Composer */}
      <Composer
        online={isConnected}
        busy={isWaiting}
        onSend={sendMessage}
        onStop={handleStop}
      />

      {/* New subject / upload modal */}
      <NewSubjectModal
        open={showNewSubject}
        targetSubject={uploadTargetSubject}
        onClose={() => {
          setShowNewSubject(false);
          setUploadTargetSubject(null);
        }}
        onCreated={(s) => loadSubjects(s)}
      />

      {/* Delete confirmation modal */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title={deleteTarget?.fileName ? 'Delete file' : 'Delete subject'}
        message={
          deleteTarget?.fileName ? (
            <>
              Are you sure you want to delete <strong>{deleteTarget.fileName}</strong> from{' '}
              <strong>{deleteTarget.folderName}</strong>? Its data will also be removed from
              ChromaDB.
            </>
          ) : (
            <>
              Are you sure you want to delete the subject{' '}
              <strong>{deleteTarget?.folderName}</strong>? The entire folder and its collection
              will be permanently deleted.
            </>
          )
        }
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        error={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
      />
      </div>
    </div>
  );
}