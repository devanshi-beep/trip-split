import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  FileText,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Wallet,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { AiMarkdownMessage } from '../components/ai/AiMarkdownMessage';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/StateViews';
import { useTrips } from '../context/TripContext';
import { aiApi, extractApiErrorMessage } from '../services/api';
import { formatPaise } from '../utils/currency';

const SUGGESTED_PROMPTS = [
  'Analyze my trip spending.',
  'Who owes me money?',
  'Explain my settlements.',
  'Are we exceeding our budget?',
  'Show our biggest expenses.',
  'Generate my trip summary.',
];

export function TripMateAiPage() {
  const { trips, computedByTrip, viewState, isPreviewMode, showToast } = useTrips();
  const [searchParams, setSearchParams] = useSearchParams();

  const paramTripId = searchParams.get('tripId') || '';
  const [selectedTripId, setSelectedTripId] = useState(() => paramTripId || trips[0]?.id || '');

  const [messages, setMessages] = useState([]);
  const [aiStatus, setAiStatus] = useState(null);
  const [insightsData, setInsightsData] = useState(null);
  const [summaryData, setSummaryData] = useState(null);

  const [loadingContext, setLoadingContext] = useState(false);
  const [sending, setSending] = useState(false);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [chatError, setChatError] = useState('');
  const [lastFailedMessage, setLastFailedMessage] = useState('');
  const [input, setInput] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [feedbackByMsgId, setFeedbackByMsgId] = useState({});
  const [regeneratingMsgId, setRegeneratingMsgId] = useState(null);

  const chatEndRef = useRef(null);

  // Sync default tripId when trips arrive
  useEffect(() => {
    if (trips.length === 0) return;
    if (paramTripId && trips.some((t) => t.id === paramTripId)) {
      setSelectedTripId(paramTripId);
      return;
    }
    if (!selectedTripId || !trips.some((t) => t.id === selectedTripId)) {
      setSelectedTripId(trips[0].id);
    }
  }, [trips, paramTripId, selectedTripId]);

  const activeTrip = useMemo(
    () => trips.find((t) => t.id === selectedTripId) || trips[0] || null,
    [trips, selectedTripId]
  );
  const activeComputed = activeTrip ? computedByTrip[activeTrip.id] : null;

  const loadTripAiState = useCallback(
    async (tripIdToLoad) => {
      if (!tripIdToLoad || isPreviewMode) return;
      setLoadingContext(true);
      setChatError('');
      try {
        const [convRes, insightsRes] = await Promise.all([
          aiApi.getConversation(tripIdToLoad),
          aiApi.getInsights(tripIdToLoad),
        ]);
        setMessages(convRes.messages || []);
        setAiStatus(convRes.aiStatus || insightsRes.aiStatus || null);
        setSummaryData(convRes.lastSummary || null);
        setInsightsData(insightsRes);
      } catch (err) {
        setChatError(extractApiErrorMessage(err, 'Could not load TripMate AI for this trip.'));
      } finally {
        setLoadingContext(false);
      }
    },
    [isPreviewMode]
  );

  useEffect(() => {
    if (activeTrip?.id && !isPreviewMode && viewState === 'ready') {
      loadTripAiState(activeTrip.id);
    }
  }, [activeTrip?.id, isPreviewMode, viewState, loadTripAiState]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
  }, [messages, sending]);

  const handleTripSelect = (nextId) => {
    setSelectedTripId(nextId);
    setSearchParams(nextId ? { tripId: nextId } : {});
    setMessages([]);
    setSummaryData(null);
    setChatError('');
    setLastFailedMessage('');
  };

  const sendPrompt = async (promptText) => {
    const trimmed = String(promptText || '').trim();
    if (!trimmed || !activeTrip || sending) return;

    if (isPreviewMode) {
      setChatError('Sign in to connect TripMate AI to your live trip ledger and free AI provider.');
      return;
    }

    setChatError('');
    setLastFailedMessage('');
    setSending(true);

    const optimisticUserMsg = {
      id: `temp-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setInput('');

    try {
      const res = await aiApi.chat(activeTrip.id, trimmed);
      setMessages(res.messages || []);
      if (res.provider || res.model) {
        setAiStatus((prev) => ({
          ...(prev || {}),
          configured: true,
          provider: res.provider,
          model: res.model,
        }));
      }
    } catch (err) {
      const msg = extractApiErrorMessage(
        err,
        'AI service is temporarily unavailable. Please try again later.'
      );
      setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
      setChatError(msg);
      setLastFailedMessage(trimmed);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendPrompt(input);
  };

  const handleCopyMessage = (msg) => {
    navigator.clipboard?.writeText(msg.content || '');
    setCopiedMsgId(msg.id);
    window.setTimeout(() => {
      setCopiedMsgId((prev) => (prev === msg.id ? null : prev));
    }, 1800);
    showToast('Response copied');
  };

  const handleFeedback = (msgId, vote) => {
    setFeedbackByMsgId((prev) => ({
      ...prev,
      [msgId]: prev[msgId] === vote ? null : vote,
    }));
  };

  const handleRegenerateMessage = async (assistantIndex) => {
    if (!activeTrip || sending || isPreviewMode) return;
    const assistantMsg = messages[assistantIndex];
    if (!assistantMsg || assistantMsg.role !== 'assistant') return;

    let promptText = '';
    for (let i = assistantIndex - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'user') {
        promptText = messages[i].content;
        break;
      }
    }
    if (!promptText) return;

    const isLatestAssistant = assistantIndex === messages.length - 1;
    setChatError('');
    setLastFailedMessage('');
    setSending(true);
    setRegeneratingMsgId(assistantMsg.id);

    try {
      const res = await aiApi.chat(activeTrip.id, promptText, {
        regenerate: isLatestAssistant,
      });
      setMessages(res.messages || []);
      if (res.provider || res.model) {
        setAiStatus((prev) => ({
          ...(prev || {}),
          configured: true,
          provider: res.provider,
          model: res.model,
        }));
      }
    } catch (err) {
      const msg = extractApiErrorMessage(
        err,
        'AI service is temporarily unavailable. Please try again later.'
      );
      setChatError(msg);
      setLastFailedMessage(promptText);
    } finally {
      setSending(false);
      setRegeneratingMsgId(null);
    }
  };

  const handleClearHistory = async () => {
    if (!activeTrip || isPreviewMode) return;
    try {
      await aiApi.clearConversation(activeTrip.id);
      setMessages([]);
      setChatError('');
      setLastFailedMessage('');
      showToast('TripMate AI conversation cleared');
    } catch (err) {
      showToast(extractApiErrorMessage(err, 'Could not clear conversation'), 'error');
    }
  };

  const handleGenerateSummary = async () => {
    if (!activeTrip || loadingSummary || isPreviewMode) return;
    setLoadingSummary(true);
    setChatError('');
    try {
      const res = await aiApi.generateSummary(activeTrip.id);
      setSummaryData(res.summary);
      showToast('Financial trip summary generated');
    } catch (err) {
      const msg = extractApiErrorMessage(
        err,
        'AI service is temporarily unavailable. Please try again later.'
      );
      setChatError(msg);
    } finally {
      setLoadingSummary(false);
    }
  };

  return (
    <AppShell
      title={
        <h1 className="editorial-heading" style={{ fontSize: 'clamp(1.65rem, 2.7vw, 2.2rem)' }}>
          TripMate <strong>AI Assistant</strong>
        </h1>
      }
      subtitle="Ask natural questions, inspect budget warnings, and understand your exact settlements."
      headerActions={
        aiStatus && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '7px 12px',
              borderRadius: 'var(--radius-pill)',
              background: aiStatus.configured ? 'var(--accent-success-soft)' : 'var(--accent-gold-soft)',
              color: aiStatus.configured ? 'var(--accent-success)' : 'var(--accent-gold)',
              fontSize: '0.76rem',
              fontWeight: 700,
              border: '1px solid var(--border-subtle)',
            }}
          >
            <Sparkles size={13} />
            {aiStatus.configured
              ? `${String(aiStatus.provider || '').toUpperCase()} · ${aiStatus.model || 'Free Tier'}`
              : 'AI Key Not Set'}
          </span>
        )
      }
    >
      {viewState === 'loading' && <LoadingState rows={4} />}
      {viewState === 'error' && (
        <ErrorState onRetry={() => activeTrip && loadTripAiState(activeTrip.id)} />
      )}

      {viewState === 'ready' && !activeTrip && (
        <EmptyState
          title="Create or join a trip first"
          description="TripMate AI answers questions strictly from your authorized trip expenses, budgets, and settlements."
          actionLabel="Go to My Trips"
          onAction={() => {
            window.location.href = '/trips';
          }}
        />
      )}

      {viewState === 'ready' && activeTrip && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 340px), 1fr))',
            gap: 20,
            alignItems: 'start',
          }}
        >
          {/* Left / Main Conversational Chat Panel */}
          <section
            style={{
              gridColumn: 'span 1',
              background: 'var(--surface-white)',
              borderRadius: 'var(--radius-xl)',
              border: '1px solid var(--border-medium)',
              boxShadow: 'var(--shadow-card)',
              display: 'grid',
              gridTemplateRows: 'auto 1fr auto',
              minHeight: 'clamp(420px, 60vh, 560px)',
              minWidth: 0,
              overflow: 'hidden',
            }}
          >
            {/* Chat Header: Trip Context Switcher & Clear Button */}
            <div
              style={{
                padding: '16px 20px',
                borderBottom: '1px solid var(--border-subtle)',
                background: 'var(--bg-mint)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    background: 'var(--btn-ink)',
                    color: '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Bot size={18} />
                </span>
                <div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--ink-primary)' }}>
                    Trip Context
                  </div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--ink-muted)' }}>
                    Backed by integer-paise ledger &amp; minimum settlements
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', maxWidth: '100%' }}>
                <select
                  aria-label="Select trip for TripMate AI"
                  className="ts-select"
                  value={activeTrip.id}
                  onChange={(e) => handleTripSelect(e.target.value)}
                  style={{ width: 'auto', flex: '1 1 160px', minWidth: 0, maxWidth: '100%', borderRadius: 9999 }}
                >
                  {trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleClearHistory}
                  disabled={messages.length === 0 || sending}
                  title="Clear chat history"
                  aria-label="Clear chat history"
                  style={{
                    border: '1px solid var(--border-medium)',
                    background: 'var(--surface-soft)',
                    color: 'var(--ink-secondary)',
                    borderRadius: 'var(--radius-pill)',
                    padding: '8px 12px',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Trash2 size={13} />
                  Clear
                </button>
              </div>
            </div>

            {/* Scrollable Messages Area */}
            <div
              style={{
                padding: 18,
                overflowY: 'auto',
                maxHeight: 460,
                display: 'grid',
                gap: 12,
                alignContent: 'start',
              }}
            >
              {loadingContext ? (
                <LoadingState rows={3} label="Loading TripMate AI context..." />
              ) : messages.length === 0 ? (
                <div
                  style={{
                    background: 'var(--surface-soft)',
                    borderRadius: 'var(--radius-lg)',
                    padding: 20,
                    border: '1px dashed var(--border-medium)',
                    display: 'grid',
                    gap: 12,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: '0.96rem', color: 'var(--ink-primary)' }}>
                    Ask anything about “{activeTrip.title}”
                  </div>
                  <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--ink-secondary)', lineHeight: 1.55 }}>
                    Every answer uses live MongoDB figures calculated by Trip Split’s backend engine—your settlements and balances are never guessed or altered by AI.
                  </p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {SUGGESTED_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="pill-chip"
                        onClick={() => {
                          if (prompt === 'Generate my trip summary.') {
                            handleGenerateSummary();
                          } else {
                            sendPrompt(prompt);
                          }
                        }}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                messages.map((msg, msgIndex) => {
                  const isUser = msg.role === 'user';
                  const isCopied = copiedMsgId === msg.id;
                  const vote = feedbackByMsgId[msg.id] || null;

                  if (isUser) {
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        style={{
                          justifySelf: 'end',
                          maxWidth: '82%',
                          background: 'var(--btn-ink)',
                          color: '#FFFFFF',
                          borderRadius: '18px 18px 4px 18px',
                          padding: '10px 15px',
                          fontSize: '0.89rem',
                          lineHeight: 1.55,
                          whiteSpace: 'pre-wrap',
                          boxShadow: '0 8px 20px rgba(37, 99, 235, 0.24)',
                        }}
                      >
                        {msg.content}
                      </motion.div>
                    );
                  }

                  return (
                    <motion.article
                      key={msg.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      style={{
                        justifySelf: 'stretch',
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 12,
                        padding: '10px 4px',
                        borderBottom: '1px solid rgba(147, 197, 253, 0.08)',
                      }}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 10,
                          background: 'rgba(240, 138, 85, 0.16)',
                          border: '1px solid rgba(240, 138, 85, 0.35)',
                          color: 'var(--accent-terracotta)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginTop: 2,
                        }}
                      >
                        <Bot size={15} />
                      </span>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <AiMarkdownMessage
                          content={msg.content}
                          isStreaming={regeneratingMsgId === msg.id}
                        />

                        {/* Subtle ChatGPT-style Action Row */}
                        <div className="ts-ai-action-row">
                          <button
                            type="button"
                            className={`ts-ai-action-btn ${isCopied ? 'active' : ''}`}
                            aria-label="Copy response"
                            onClick={() => handleCopyMessage(msg)}
                          >
                            {isCopied ? <Check size={13} /> : <Copy size={13} />}
                            <span>{isCopied ? 'Copied' : 'Copy'}</span>
                          </button>
                          <button
                            type="button"
                            className="ts-ai-action-btn"
                            aria-label="Regenerate response"
                            disabled={sending}
                            onClick={() => handleRegenerateMessage(msgIndex)}
                          >
                            <RefreshCw size={13} />
                            <span>
                              {regeneratingMsgId === msg.id ? 'Regenerating...' : 'Regenerate'}
                            </span>
                          </button>
                          <button
                            type="button"
                            className={`ts-ai-action-btn ${vote === 'like' ? 'active' : ''}`}
                            aria-label="Like response"
                            aria-pressed={vote === 'like'}
                            onClick={() => handleFeedback(msg.id, 'like')}
                          >
                            <ThumbsUp size={13} />
                          </button>
                          <button
                            type="button"
                            className={`ts-ai-action-btn ${vote === 'dislike' ? 'active' : ''}`}
                            aria-label="Dislike response"
                            aria-pressed={vote === 'dislike'}
                            onClick={() => handleFeedback(msg.id, 'dislike')}
                          >
                            <ThumbsDown size={13} />
                          </button>

                          {msg.meta?.model && (
                            <span
                              style={{
                                marginLeft: 'auto',
                                fontSize: '0.68rem',
                                color: 'var(--ink-muted)',
                                fontWeight: 600,
                              }}
                            >
                              {msg.meta.provider} · {msg.meta.model}
                            </span>
                          )}
                        </div>
                      </div>
                    </motion.article>
                  );
                })
              )}

              {sending && (
                <div
                  role="status"
                  style={{
                    justifySelf: 'start',
                    padding: '10px 6px',
                    fontSize: '0.83rem',
                    color: 'var(--ink-secondary)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                  }}
                >
                  <span
                    className="ts-ai-typing-dots"
                    style={{ display: 'inline-flex', gap: 4, alignItems: 'center' }}
                  >
                    <span />
                    <span />
                    <span />
                  </span>
                  <span>
                    {regeneratingMsgId
                      ? 'Regenerating structured response...'
                      : 'TripMate AI is analyzing your trip ledger...'}
                  </span>
                </div>
              )}

              {chatError && (
                <div
                  role="alert"
                  style={{
                    background: 'var(--accent-danger-soft)',
                    border: '1px solid rgba(251, 113, 133, 0.3)',
                    color: 'var(--accent-danger)',
                    borderRadius: 14,
                    padding: '11px 14px',
                    fontSize: '0.83rem',
                    fontWeight: 600,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                  }}
                >
                  <span>{chatError}</span>
                  {lastFailedMessage && (
                    <button
                      type="button"
                      onClick={() => sendPrompt(lastFailedMessage)}
                      style={{
                        border: 'none',
                        borderRadius: 'var(--radius-pill)',
                        background: 'var(--surface-white)',
                        color: 'var(--ink-primary)',
                        padding: '6px 12px',
                        fontSize: '0.76rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <RefreshCw size={12} />
                      Retry
                    </button>
                  )}
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Suggested Chips + Input Bar */}
            <div
              style={{
                borderTop: '1px solid var(--border-subtle)',
                padding: '12px 16px',
                background: 'var(--surface-soft)',
                display: 'grid',
                gap: 10,
              }}
            >
              {messages.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {SUGGESTED_PROMPTS.slice(0, 4).map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="pill-chip"
                      style={{ padding: '5px 10px', fontSize: '0.74rem' }}
                      onClick={() => sendPrompt(prompt)}
                      disabled={sending}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  aria-label="Ask TripMate AI"
                  className="ts-input"
                  placeholder={`Ask about "${activeTrip.title}" (e.g., Who owes me money?)`}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={sending}
                  style={{ flex: 1, borderRadius: 9999 }}
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label="Send question"
                  style={{
                    border: 'none',
                    borderRadius: 'var(--radius-pill)',
                    background: 'var(--accent-terracotta)',
                    color: '#FFFFFF',
                    padding: '10px 18px',
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <Send size={15} />
                  Send
                </button>
              </form>
            </div>
          </section>

          {/* Right Column: Insights, Budget Advisor & Summary */}
          <aside style={{ display: 'grid', gap: 18 }}>
            {/* Quick Grounded Metrics Card */}
            <div
              style={{
                background: 'var(--bg-blush)',
                borderRadius: 'var(--radius-xl)',
                padding: 18,
                border: '1px solid var(--border-subtle)',
                display: 'grid',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 className="editorial-heading" style={{ fontSize: '1.15rem' }}>
                  Verified Trip Figures
                </h2>
                <Link
                  to={`/trips/${activeTrip.id}`}
                  style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--accent-terracotta)' }}
                >
                  Open Trip →
                </Link>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 130px), 1fr))', gap: 10 }}>
                <div style={{ background: 'var(--surface-white)', borderRadius: 14, padding: 12 }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>Total Spent</div>
                  <div className="tabular-nums" style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: 2 }}>
                    {formatPaise(activeComputed?.totalSpentPaise || 0)}
                  </div>
                </div>
                <div style={{ background: 'var(--surface-white)', borderRadius: 14, padding: 12 }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>Your Net Balance</div>
                  <div
                    className="tabular-nums"
                    style={{
                      fontWeight: 800,
                      fontSize: '1.05rem',
                      marginTop: 2,
                      color:
                        (activeComputed?.userNetPaise || 0) >= 0
                          ? 'var(--accent-success)'
                          : 'var(--accent-danger)',
                    }}
                  >
                    {formatPaise(activeComputed?.userNetPaise || 0, { showSign: true })}
                  </div>
                </div>
                <div style={{ background: 'var(--surface-white)', borderRadius: 14, padding: 12 }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>Group Budget</div>
                  <div className="tabular-nums" style={{ fontWeight: 800, fontSize: '0.96rem', marginTop: 2 }}>
                    {activeTrip.budgetPaise > 0 ? formatPaise(activeTrip.budgetPaise) : 'Not set'}
                  </div>
                </div>
                <div style={{ background: 'var(--surface-white)', borderRadius: 14, padding: 12 }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>Pending Transfers</div>
                  <div className="tabular-nums" style={{ fontWeight: 800, fontSize: '0.96rem', marginTop: 2 }}>
                    {activeComputed?.settlementPlan?.transfers?.length || 0}
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                <ShieldCheck size={14} color="var(--accent-success)" />
                AI never alters balances or settlement counts.
              </div>
            </div>

            {/* AI Insights & Budget Advisor */}
            <div
              style={{
                background: 'var(--surface-white)',
                borderRadius: 'var(--radius-xl)',
                padding: 18,
                border: '1px solid var(--border-medium)',
                display: 'grid',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <Wallet size={17} color="var(--accent-terracotta)" />
                  <h2 className="editorial-heading" style={{ fontSize: '1.15rem' }}>
                    Spending &amp; Budget Advisor
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => loadTripAiState(activeTrip.id)}
                  disabled={loadingContext}
                  style={{
                    border: '1px solid var(--border-subtle)',
                    background: 'var(--surface-soft)',
                    color: 'var(--ink-secondary)',
                    borderRadius: 9999,
                    padding: '5px 10px',
                    fontSize: '0.73rem',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <RefreshCw size={12} />
                  Refresh
                </button>
              </div>

              {insightsData?.aiError && (
                <div
                  style={{
                    background: 'var(--accent-gold-soft)',
                    borderRadius: 12,
                    padding: '9px 12px',
                    fontSize: '0.8rem',
                    color: 'var(--accent-gold)',
                    display: 'flex',
                    gap: 8,
                    alignItems: 'center',
                  }}
                >
                  <AlertTriangle size={15} />
                  <span>{insightsData.aiError}</span>
                </div>
              )}

              {insightsData?.advisor ? (
                <div style={{ display: 'grid', gap: 10 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.9rem', color: 'var(--ink-primary)' }}>
                    {insightsData.advisor.headline}
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 5, fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
                    {insightsData.advisor.spendingInsights?.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                  {insightsData.advisor.budgetAdvice && (
                    <div
                      style={{
                        background: 'var(--bg-sage)',
                        borderRadius: 12,
                        padding: '10px 12px',
                        fontSize: '0.81rem',
                        color: 'var(--ink-primary)',
                      }}
                    >
                      <strong>Budget Advisor: </strong>
                      {insightsData.advisor.budgetAdvice}
                    </div>
                  )}
                  {insightsData.advisor.settlementHighlight && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-secondary)' }}>
                      <strong>Settlements: </strong>
                      {insightsData.advisor.settlementHighlight}
                    </div>
                  )}
                </div>
              ) : insightsData?.aiError ? null : (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  {loadingContext
                    ? 'Analyzing your spending patterns...'
                    : 'Click Refresh to generate live AI spending commentary.'}
                </p>
              )}
            </div>

            {/* AI Trip Financial Summary */}
            <div
              style={{
                background: 'var(--surface-white)',
                borderRadius: 'var(--radius-xl)',
                padding: 18,
                border: '1px solid var(--border-medium)',
                display: 'grid',
                gap: 12,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                  <FileText size={17} color="var(--accent-slate-deep)" />
                  <h2 className="editorial-heading" style={{ fontSize: '1.15rem' }}>
                    AI Trip Summary
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleGenerateSummary}
                  disabled={loadingSummary}
                  style={{
                    border: 'none',
                    borderRadius: 9999,
                    background: 'var(--btn-ink)',
                    color: '#FFFFFF',
                    padding: '7px 14px',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                  }}
                >
                  {loadingSummary ? 'Generating...' : summaryData ? 'Regenerate' : 'Generate Summary'}
                </button>
              </div>

              {summaryData?.summaryText ? (
                <div style={{ display: 'grid', gap: 10 }}>
                  <AiMarkdownMessage content={summaryData.summaryText} />
                  {summaryData.highlights?.length > 0 && (
                    <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4, fontSize: '0.8rem', color: 'var(--ink-primary)' }}>
                      {summaryData.highlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  Generate a persistent financial narrative summarizing spending, member contributions, budgets, and remaining settlements.
                </p>
              )}
            </div>
          </aside>
        </div>
      )}
    </AppShell>
  );
}
