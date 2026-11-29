import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Bot,
  Building2,
  ClipboardList,
  FileWarning,
  HeartHandshake,
  MapPin,
  Mic,
  MicOff,
  PhoneCall,
  RefreshCw,
  Send,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UserSearch,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppShell } from '../components/layout';
import {
  AlertBanner,
  Button,
  Card,
  ConfirmationDialog,
  StatusBadge,
} from '../components/ui';
import { useLanguage } from '../i18n/LanguageContext';
import { ROUTES } from '../routes/routes';
import {
  OFFLINE_AI_TOPICS,
  formatOfflineTopicReply,
  searchOfflineGuidance,
} from '../data/offlineAiKnowledge';
import {
  detectEmergencyKeywords,
  detectRelevantQuickActions,
  getAiChatEndpoint,
  isSttSupported,
  sendAiMessage,
  startSpeechRecognition,
  type AiQuickActionId,
  type ChatMessage,
} from '../services/aiSahayataService';
import { isTtsSupported, speakText, stopTts } from '../services/ttsService';

export function AiSahayataPage() {
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineSearch, setOfflineSearch] = useState('');
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(
    OFFLINE_AI_TOPICS[0]?.id ?? null
  );

  const bottomRef = useRef<HTMLDivElement>(null);
  const stopSttRef = useRef<(() => void) | null>(null);
  const initialQueryHandledRef = useRef(false);

  const hasAiEndpoint = Boolean(getAiChatEndpoint());
  const ttsSupported = isTtsSupported();
  const sttSupported = isSttSupported();

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      stopTts();
      stopSttRef.current?.();
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const formatTime = () =>
    new Date().toLocaleTimeString(language === 'or' ? 'or-IN' : 'en-IN', {
      hour: '2-digit',
      minute: '2-digit',
    });

  const actionMeta: Record<
    AiQuickActionId,
    { label: string; route: string; icon: typeof Building2 }
  > = {
    shelters: { label: t.aiChat.actionShelters, route: ROUTES.shelters, icon: Building2 },
    report_damage: {
      label: t.aiChat.actionReportDamage,
      route: ROUTES.report,
      icon: FileWarning,
    },
    need_assistance: {
      label: t.aiChat.actionNeedAssistance,
      route: ROUTES.needAssistance,
      icon: HeartHandshake,
    },
    missing_person: {
      label: t.aiChat.actionMissingPerson,
      route: ROUTES.missingPerson,
      icon: UserSearch,
    },
    my_reports: { label: t.aiChat.actionMyReports, route: ROUTES.myReports, icon: ClipboardList },
    alerts: { label: t.aiChat.actionAlerts, route: ROUTES.alerts, icon: Bell },
    emergency_map: { label: t.aiChat.actionMap, route: ROUTES.map, icon: MapPin },
  };

  const handleSend = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    if (!textOverride) setInput('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: formatTime(),
      status: 'sent',
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setSending(true);

    const isEmergency = detectEmergencyKeywords(text);
    const detectedActions = detectRelevantQuickActions(text);

    if (!isOnline) {
      const matched = searchOfflineGuidance(text, language);
      const primary = matched[0] ?? OFFLINE_AI_TOPICS[0];
      setSending(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: formatOfflineTopicReply(primary, language),
          timestamp: formatTime(),
          status: 'sent',
          sourceName: language === 'or' ? 'ଅଫଲାଇନ୍ ସୁରକ୍ଷା ଗାଇଡ୍' : 'Offline Safety Knowledge Base',
          quickActions:
            primary.quickActions.length > 0 ? primary.quickActions : detectedActions,
          isEmergencyGuidance: isEmergency,
        },
      ]);
      return;
    }

    const result = await sendAiMessage(
      text,
      language,
      messages
        .filter((m) => m.status !== 'error')
        .slice(-8)
        .map((m) => ({ role: m.role, text: m.text }))
    );

    setSending(false);

    if (result.ok) {
      const mergedActions =
        result.quickActions && result.quickActions.length > 0
          ? result.quickActions
          : detectedActions;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: result.reply,
          timestamp: formatTime(),
          status: 'sent',
          sourceName: result.sourceName,
          sourceUpdatedAt: result.sourceUpdatedAt,
          quickActions: mergedActions,
          isEmergencyGuidance: isEmergency,
        },
      ]);
      return;
    }

    const errorText =
      result.reason === 'invalid_api_key'
        ? t.aiChat.invalidApiKeyMsg
        : result.reason === 'quota_exceeded' || result.reason === 'rate_limited'
          ? t.aiChat.rateLimitedMsg
          : result.reason === 'timeout'
            ? t.aiChat.timeoutMsg
            : result.reason === 'model_unavailable'
              ? t.aiChat.modelUnavailableMsg
              : result.reason === 'ai_unavailable'
                ? t.aiChat.aiUnavailableMsg
                : t.aiChat.networkErrorMsg;
    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: errorText,
        timestamp: formatTime(),
        status: 'error',
        quickActions: detectedActions,
        isEmergencyGuidance: isEmergency,
      },
    ]);
  };

  // Handle ?q= passed from Citizen Home suggested questions
  useEffect(() => {
    if (initialQueryHandledRef.current) return;
    const q = searchParams.get('q');
    if (q && q.trim()) {
      initialQueryHandledRef.current = true;
      setSearchParams({}, { replace: true });
      void handleSend(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRetryLast = (failedMsgId: string) => {
    const idx = messages.findIndex((m) => m.id === failedMsgId);
    const prevUser = [...messages.slice(0, idx)].reverse().find((m) => m.role === 'user');
    if (!prevUser) return;
    setMessages((prev) => prev.filter((m) => m.id !== failedMsgId));
    void handleSend(prevUser.text);
  };

  const handleToggleMic = () => {
    if (!sttSupported) return;
    if (listening) {
      stopSttRef.current?.();
      setListening(false);
      return;
    }
    setMicError(false);
    setListening(true);
    stopSttRef.current = startSpeechRecognition(
      language,
      (transcript) => setInput((prev) => (prev ? `${prev} ${transcript}` : transcript)),
      () => {
        setMicError(true);
        setListening(false);
      },
      () => setListening(false)
    );
  };

  const handleToggleSpeak = (msg: ChatMessage) => {
    if (!ttsSupported) return;
    if (speakingId === msg.id) {
      stopTts();
      setSpeakingId(null);
      return;
    }
    setSpeakingId(msg.id);
    speakText(msg.text, language, {
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  const handleFeedback = (msgId: string, feedback: 'helpful' | 'unhelpful') => {
    setMessages((prev) => prev.map((m) => (m.id === msgId ? { ...m, feedback } : m)));
  };

  const suggestions = [
    { text: t.aiChat.prompt1, icon: Wind },
    { text: t.aiChat.prompt2, icon: Building2 },
    { text: t.aiChat.prompt3, icon: FileWarning },
    { text: t.aiChat.prompt4, icon: HeartHandshake },
    { text: t.aiChat.prompt5, icon: UserSearch },
    { text: t.aiChat.prompt6, icon: ClipboardList },
  ];

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSend();
    }
  };

  return (
    <AppShell title={t.aiChat.pageTitle} showBack>
      {/* Compact Assistant Sub-header */}
      <div className="flex items-center justify-between gap-2 bg-white rounded-2xl border border-slate-200 p-3 shadow-card">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-10 w-10 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
            <Bot className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-navy-900 truncate">{t.aiChat.subtitle}</p>
            <div className="pt-0.5">
              <StatusBadge
                label={
                  !isOnline
                    ? t.aiChat.statusOffline
                    : hasAiEndpoint
                      ? t.aiChat.statusConnected
                      : t.aiChat.statusNotConnected
                }
                tone={!isOnline ? 'warning' : hasAiEndpoint ? 'success' : 'neutral'}
              />
            </div>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => setClearDialogOpen(true)}
            aria-label={t.aiChat.clearChatBtn}
            className="min-h-10 px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 inline-flex items-center gap-1.5 shrink-0"
          >
            <Trash2 className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>{t.aiChat.clearChatBtn}</span>
          </button>
        )}
      </div>

      {/* Offline Assistance Banner & Categorized Safety Topics */}
      {(!isOnline || !hasAiEndpoint) && (
        <Card className="bg-amber-50/70 border-amber-300 space-y-3" padding="md">
          <p className="text-sm font-bold text-amber-950">{t.offline.aiOfflineBanner}</p>
          <input
            type="search"
            value={offlineSearch}
            onChange={(e) => setOfflineSearch(e.target.value)}
            placeholder={
              language === 'or'
                ? 'ସେଭ୍ ହୋଇଥିବା ସୁରକ୍ଷା ସୂଚନା ଖୋଜନ୍ତୁ...'
                : 'Search saved safety guidance...'
            }
            className="w-full min-h-10 px-3 py-2 text-sm rounded-xl bg-white border border-amber-300 text-slate-900 placeholder:text-slate-400"
          />
          <div className="space-y-2">
            {searchOfflineGuidance(offlineSearch, language).map((topic) => {
              const title = language === 'or' ? topic.titleOr : topic.titleEn;
              const summary = language === 'or' ? topic.summaryOr : topic.summaryEn;
              const steps = language === 'or' ? topic.stepsOr : topic.stepsEn;
              const isOpen = expandedTopicId === topic.id;
              return (
                <div
                  key={topic.id}
                  className="bg-white rounded-xl border border-amber-200 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedTopicId(isOpen ? null : topic.id)}
                    className="w-full px-3 py-2.5 text-left flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-navy-900">{title}</p>
                      <p className="text-xs text-slate-600 truncate">{summary}</p>
                    </div>
                    <span className="text-xs font-bold text-royal-600 shrink-0">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-3 pb-3 pt-1 border-t border-slate-100 space-y-1.5">
                      <ul className="list-disc pl-4 space-y-1 text-xs text-slate-700">
                        {steps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Welcome & Suggested Prompts (when conversation is empty) */}
      {messages.length === 0 ? (
        <div className="space-y-4">
          <Card className="bg-teal-50/60 border-teal-200 space-y-1.5">
            <h2 className="text-lg font-bold text-navy-900">{t.aiChat.welcomeTitle}</h2>
            <p className="text-sm text-slate-700 leading-relaxed">{t.aiChat.welcomeDesc}</p>
          </Card>

          <div className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-600 px-0.5">
              {t.aiChat.suggestionsTitle}
            </p>
            <div className="grid grid-cols-1 gap-2">
              {suggestions.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.text}
                    type="button"
                    onClick={() => void handleSend(item.text)}
                    className="w-full min-h-13 p-3.5 rounded-2xl bg-white border border-slate-200 shadow-card hover:border-teal-600 text-left flex items-center gap-3 transition-colors"
                  >
                    <div className="h-9 w-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <span className="text-sm font-semibold text-navy-900 leading-snug">
                      {item.text}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        /* Message Thread */
        <div className="space-y-3" aria-live="polite">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-2 ${isUser ? 'items-end' : 'items-start'}`}
              >
                {msg.isEmergencyGuidance && (
                  <div className="w-full">
                    <AlertBanner
                      severity="critical"
                      title={t.aiChat.emergencyTitle}
                      message={t.aiChat.emergencyDesc}
                      action={
                        <div className="flex flex-wrap gap-2">
                          <a
                            href="tel:112"
                            className="min-h-10 px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{t.aiChat.emergencyCallBtn}</span>
                          </a>
                          <button
                            type="button"
                            onClick={() => navigate(ROUTES.needAssistance)}
                            className="min-h-10 px-3 py-1.5 rounded-xl bg-white border border-red-300 text-red-700 text-xs font-bold"
                          >
                            {t.aiChat.actionNeedAssistance}
                          </button>
                        </div>
                      }
                    />
                  </div>
                )}

                <div
                  className={[
                    'max-w-[88%] rounded-2xl px-4 py-3 space-y-2 shadow-card',
                    isUser
                      ? 'bg-royal-600 text-white rounded-br-sm'
                      : msg.status === 'error'
                        ? 'bg-amber-50 border border-amber-300 text-amber-950 rounded-bl-sm'
                        : 'bg-white border border-slate-200 text-slate-900 rounded-bl-sm',
                  ].join(' ')}
                >
                  <p className="text-base leading-relaxed whitespace-pre-line">{msg.text}</p>

                  {/* Source metadata if provided by backend */}
                  {msg.sourceName && (
                    <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-1.5">
                      {t.aiChat.sourceLabel}: {msg.sourceName}
                      {msg.sourceUpdatedAt ? ` • ${t.aiChat.updatedLabel}: ${msg.sourceUpdatedAt}` : ''}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-3 text-[11px] opacity-75">
                    <span>{msg.timestamp}</span>

                    {!isUser && msg.status !== 'error' && (
                      <div className="flex items-center gap-1">
                        {ttsSupported && (
                          <button
                            type="button"
                            onClick={() => handleToggleSpeak(msg)}
                            aria-label={
                              speakingId === msg.id ? t.alerts.voiceStop : t.alerts.voiceListen
                            }
                            className="h-8 w-8 rounded-lg flex items-center justify-center hover:bg-slate-100 text-slate-600"
                          >
                            {speakingId === msg.id ? (
                              <VolumeX className="h-4 w-4 text-royal-600" aria-hidden="true" />
                            ) : (
                              <Volume2 className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleFeedback(msg.id, 'helpful')}
                          aria-label={t.aiChat.helpfulLabel}
                          className={`h-8 w-8 rounded-lg flex items-center justify-center hover:bg-slate-100 ${
                            msg.feedback === 'helpful' ? 'text-teal-600' : 'text-slate-500'
                          }`}
                        >
                          <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFeedback(msg.id, 'unhelpful')}
                          aria-label={t.aiChat.unhelpfulLabel}
                          className={`h-8 w-8 rounded-lg flex items-center justify-center hover:bg-slate-100 ${
                            msg.feedback === 'unhelpful' ? 'text-red-600' : 'text-slate-500'
                          }`}
                        >
                          <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>

                  {msg.feedback && (
                    <p className="text-[11px] font-semibold text-teal-700">
                      {t.aiChat.feedbackThanks}
                    </p>
                  )}

                  {msg.status === 'error' && hasAiEndpoint && (
                    <Button
                      variant="outline"
                      onClick={() => handleRetryLast(msg.id)}
                      leftIcon={<RefreshCw className="h-4 w-4" aria-hidden="true" />}
                    >
                      {t.aiChat.retryBtn}
                    </Button>
                  )}
                </div>

                {/* Quick Action Navigation Shortcuts */}
                {!isUser && msg.quickActions && msg.quickActions.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {msg.quickActions.map((actionId) => {
                      const meta = actionMeta[actionId];
                      const Icon = meta.icon;
                      return (
                        <button
                          key={actionId}
                          type="button"
                          onClick={() => navigate(meta.route)}
                          className="min-h-10 px-3.5 py-2 rounded-xl bg-white border-2 border-royal-600 text-royal-600 text-xs font-bold inline-flex items-center gap-1.5 hover:bg-royal-50 transition-colors"
                        >
                          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {sending && (
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-2xl px-4 py-3 w-fit shadow-card">
              <span className="h-2 w-2 rounded-full bg-teal-600 animate-pulse" />
              <span>{t.aiChat.typingIndicator}</span>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      )}

      {/* Composer */}
      <Card className="space-y-2.5 sticky bottom-20 z-20 border-slate-300" padding="sm">
        {micError && (
          <p className="text-xs font-medium text-amber-800 bg-amber-50 rounded-lg px-2.5 py-1.5">
            {t.aiChat.micError}
          </p>
        )}
        {listening && (
          <p className="text-xs font-bold text-teal-700 px-1 animate-pulse">
            {t.aiChat.micListening}
          </p>
        )}
        <div className="flex items-end gap-2">
          <textarea
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={t.aiChat.inputPlaceholder}
            aria-label={t.aiChat.inputPlaceholder}
            className="flex-1 min-h-12 max-h-28 px-3 py-2.5 text-base rounded-xl bg-slate-50 border border-slate-300 focus:border-royal-600 focus:bg-white resize-none placeholder:text-slate-400"
          />

          {sttSupported && (
            <button
              type="button"
              onClick={handleToggleMic}
              aria-label={t.aiChat.micLabel}
              className={[
                'h-12 w-12 rounded-xl flex items-center justify-center shrink-0 border transition-colors',
                listening
                  ? 'bg-red-600 text-white border-red-600'
                  : 'bg-slate-100 text-navy-900 border-slate-200 hover:bg-slate-200',
              ].join(' ')}
            >
              {listening ? (
                <MicOff className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Mic className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            disabled={!input.trim() || sending}
            onClick={() => void handleSend()}
            aria-label={t.aiChat.sendLabel}
            className="h-12 w-12 rounded-xl bg-royal-600 hover:bg-royal-700 disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center justify-center shrink-0 transition-colors"
          >
            <Send className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </Card>

      <p className="text-[11px] text-center text-slate-500 px-2 leading-relaxed">
        {t.aiChat.disclaimer}
      </p>

      <ConfirmationDialog
        open={clearDialogOpen}
        title={t.aiChat.clearConfirmTitle}
        description={t.aiChat.clearConfirmDesc}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        tone="danger"
        onConfirm={() => {
          stopTts();
          setSpeakingId(null);
          setMessages([]);
          setClearDialogOpen(false);
        }}
        onCancel={() => setClearDialogOpen(false)}
      />
    </AppShell>
  );
}
