import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon } from '@/components/ui/AppIcon';
import { Button, Spinner } from '@/components/ui';
import {
  useAiStatus,
  useConversation,
  useConversations,
  useCreateConversation,
  useDeleteConversation,
  useSendMessage,
} from '@/hooks/queries';
import { useT, useUiStore, useLocale } from '@/store/ui';
import { Avatar3D } from '@/features/avatar/Avatar3D';
import { useGamification } from '@/hooks/queries';
import { cn, formatDate } from '@/lib/utils';

export function AiCoachPage() {
  const t = useT();
  const locale = useLocale();
  const dateLocale = locale === 'id' ? 'id-ID' : 'en-US';
  const navigate = useNavigate();
  const setAiPanelOpen = useUiStore((s) => s.setAiPanelOpen);
  const { data: aiStatus } = useAiStatus();
  const { data: conversations } = useConversations();
  const createConversation = useCreateConversation();
  const deleteConversation = useDeleteConversation();
  const sendMessage = useSendMessage();

  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Design Context §6.2 — 3D view is collapsible so reading space is the default
  const [stageOpen, setStageOpen] = useState(true);
  const { data: conversation } = useConversation(activeId);
  const { data: gamification } = useGamification();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [conversation?.messages.length, sendMessage.isPending]);

  const startNew = async () => {
    const conv = await createConversation.mutateAsync();
    setActiveId(conv.id);
    setSidebarOpen(false);
  };

  const handleSend = async () => {
    if (!input.trim()) return;
    const message = input.trim();
    setInput('');

    let conversationId = activeId;
    if (!conversationId) {
      const conv = await createConversation.mutateAsync();
      conversationId = conv.id;
      setActiveId(conv.id);
    }
    await sendMessage.mutateAsync({ conversationId, message });
  };

  const suggestions = [t('ai.suggestion1'), t('ai.suggestion2'), t('ai.suggestion3'), t('ai.suggestion4')];

  // The character mirrors what the coach is doing.
  const mascotMood: 'idle' | 'thinking' = sendMessage.isPending ? 'thinking' : 'idle';

  if (aiStatus && !aiStatus.configured) {
    return (
      <div className="relative grid min-h-dvh place-items-center px-6">
        <button
          onClick={() => {
            setAiPanelOpen(false);
            navigate('/home');
          }}
          className="absolute left-4 top-4 btn-ghost p-2"
        aria-label={t('common.back')}
        >
          <AppIcon name="back" size={20} className="h-5 w-5" />
        </button>
        <div className="max-w-sm text-center">
          {/* Design Context §7.2 — the 3D avatar stays visible even when AI is offline */}
          <div className="mb-2 flex justify-center">
            <Avatar3D level={gamification?.currentLevel ?? 1} size={170} mood="idle" framing="half" interactive={false} />
          </div>
          <div className="mx-auto mb-4 grid h-11 w-11 place-items-center rounded-xl border border-accent-400/25 bg-accent-500/15">
            <AppIcon name="ai" size={22} className="text-accent-400" />
          </div>
          <h2 className="font-display text-xl font-bold text-white">{t('ai.unavailable')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-400">{t('ai.unavailableDesc')}</p>
          <Button variant="secondary" className="mt-5" onClick={() => navigate('/home')}>
            {t('common.back')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col bg-surface-950">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-white/[0.07] px-3 py-3 safe-top">
        <button
          onClick={() => {
            setAiPanelOpen(false);
            navigate('/home');
          }}
          className="btn-ghost p-2"
          aria-label={t('common.back')}
        >
          <AppIcon name="back" size={20} className="h-5 w-5" />
        </button>
        <button onClick={() => setSidebarOpen(true)} className="btn-ghost p-2 lg:hidden" aria-label={t('ai.conversations')}>
          <AppIcon name="sidebar" size={20} className="h-5 w-5" />
        </button>
        <div className="flex flex-1 items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand-400 to-accent-500">
            <AppIcon name="ai" size={16} className="h-4 w-4 text-surface-950" />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">{t('ai.title')}</p>
            <p className="text-[10px] text-slate-500">{aiStatus?.textModel ?? '—'}</p>
          </div>
        </div>
        <button onClick={startNew} className="btn-ghost p-2" aria-label={t('ai.newChat')}>
          <AppIcon name="chatPlus" size={20} className="h-5 w-5" />
        </button>
      </div>

      {/* ── Collapsible 3D Coach Stage (Design Context §6.2) ── */}
      <div className="relative shrink-0 border-b border-white/[0.06]">
        <div
          className={cn(
            'relative overflow-hidden transition-[height] duration-300 ease-out-expo',
            stageOpen ? 'h-[190px]' : 'h-0',
          )}
        >
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-brand-500/[0.07] to-transparent" />
          <div className="h-full w-full">
            <Avatar3D
              fill
              level={gamification?.currentLevel ?? 1}
              framing="half"
              mood={mascotMood}
              autoRotate={stageOpen}
            />
          </div>
          {sendMessage.isPending && (
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-accent-400/30 bg-surface-900/90 px-3 py-1 text-[10px] font-medium text-accent-300 backdrop-blur">
              {t('ai.thinking')}
            </div>
          )}
        </div>
        <button
          onClick={() => setStageOpen((v) => !v)}
          className="mx-auto flex w-full items-center justify-center gap-1 py-1 text-[10px] font-medium text-slate-500 transition-colors hover:text-slate-300"
          aria-expanded={stageOpen}
          aria-label={stageOpen ? t('ai.hideCharacter') : t('ai.showCharacter')}
        >
          <AppIcon name={stageOpen ? 'graphUp' : 'graphDown'} size={12} />
          {stageOpen ? t('ai.hideCharacter') : t('ai.showCharacter')}
        </button>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Sidebar */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-40 w-72 border-r border-white/[0.07] bg-surface-900 transition-transform lg:static lg:z-0 lg:translate-x-0',
            sidebarOpen ? 'translate-x-0' : '-translate-x-full',
          )}
        >
          <div className="flex items-center justify-between border-b border-white/[0.07] px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">{t('ai.conversations')}</p>
            <button onClick={() => setSidebarOpen(false)} className="btn-ghost p-1.5 lg:hidden" aria-label={t('ai.closePanel')}>
              <AppIcon name="close" size={16} className="h-4 w-4" />
            </button>
          </div>
          <div className="h-[calc(100%-49px)] overflow-y-auto p-2">
            <button
              onClick={startNew}
              className="mb-2 flex w-full items-center gap-2 rounded-lg border border-dashed border-white/10 px-3 py-2.5 text-xs font-medium text-slate-400 transition-colors hover:border-brand-400/40 hover:text-brand-400"
            >
              <AppIcon name="chatPlus" size={14} className="h-3.5 w-3.5" />
              {t('ai.newChat')}
            </button>

            {(conversations ?? []).map((conv) => (
              <div
                key={conv.id}
                className={cn(
                  'group mb-1 flex items-center gap-1 rounded-lg px-2.5 py-2 transition-colors',
                  activeId === conv.id ? 'bg-brand-400/10' : 'hover:bg-white/[0.04]',
                )}
              >
                <button
                  onClick={() => {
                    setActiveId(conv.id);
                    setSidebarOpen(false);
                  }}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="flex items-center gap-1">
                    {conv.isPinned && <AppIcon name="pin" size={10} className="h-2.5 w-2.5 shrink-0 text-brand-400" />}
                    <p className={cn('truncate text-xs font-medium', activeId === conv.id ? 'text-brand-300' : 'text-slate-300')}>
                      {conv.title}
                    </p>
                  </div>
                  <p className="text-[10px] text-slate-600">{formatDate(conv.updatedAt, dateLocale)}</p>
                </button>
                <button
                  onClick={() => {
                    deleteConversation.mutate(conv.id);
                    if (activeId === conv.id) setActiveId(null);
                  }}
                  className="shrink-0 p-1 text-slate-700 opacity-0 transition-opacity hover:text-danger-400 group-hover:opacity-100"
                  aria-label={t('ai.deleteChat')}
                >
                  <AppIcon name="delete" size={12} className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </aside>

        {sidebarOpen && <div className="fixed inset-0 z-30 bg-black/60 lg:hidden" onClick={() => setSidebarOpen(false)} />}

        {/* Chat area */}
        <div className="flex min-w-0 flex-1 flex-col">
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
            {!activeId || !conversation || conversation.messages.length === 0 ? (
              <div className="mx-auto max-w-md py-8 text-center">
                <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-400/25 to-accent-500/25">
                  <AppIcon name="ai" size={28} className="h-7 w-7 text-brand-300" />
                </div>
                <h2 className="font-display text-lg font-bold text-white">{t('ai.title')}</h2>
                <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-slate-400">{t('ai.welcome')}</p>
                <div className="mt-5 space-y-2">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      onClick={() => setInput(s)}
                      className="w-full rounded-xl border border-white/[0.07] bg-white/[0.02] px-3.5 py-2.5 text-left text-xs text-slate-300 transition-colors hover:border-brand-400/30 hover:bg-brand-400/[0.05]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="mx-auto max-w-2xl space-y-3">
                {conversation.messages.map((msg) => (
                  <div key={msg.id} className={cn('flex gap-2.5', msg.role === 'user' && 'justify-end')}>
                    {msg.role === 'assistant' && (
                      <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand-400 to-accent-500">
                        <AppIcon name="ai" size={14} className="h-3.5 w-3.5 text-surface-950" />
                      </div>
                    )}
                    <div
                      className={cn(
                        'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed',
                        msg.role === 'user'
                          ? 'bg-brand-500/20 text-brand-50'
                          : 'border border-white/[0.07] bg-surface-900/80 text-slate-200',
                      )}
                    >
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    </div>
                  </div>
                ))}

                {sendMessage.isPending && (
                  <div className="flex gap-2.5">
                    <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-brand-400 to-accent-500">
                      <AppIcon name="ai" size={14} className="h-3.5 w-3.5 animate-pulse text-surface-950" />
                    </div>
                    <div className="rounded-2xl border border-white/[0.07] bg-surface-900/80 px-3.5 py-2.5">
                      <div className="flex gap-1">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 [animation-delay:-0.3s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500 [animation-delay:-0.15s]" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-500" />
                      </div>
                    </div>
                  </div>
                )}

                {sendMessage.isError && (
                  <p className="rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">
                    {(sendMessage.error as Error).message}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Input */}
          <div className="border-t border-white/[0.07] px-4 py-3 safe-bottom">
            <div className="mx-auto flex max-w-2xl items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={t('ai.placeholder')}
                rows={1}
                className="input max-h-32 min-h-[44px] flex-1 resize-none py-3"
              />
              <Button onClick={handleSend} disabled={!input.trim() || sendMessage.isPending} className="h-11 px-3.5">
                {sendMessage.isPending ? <AppIcon name="loader" size={16} className="h-4 w-4 animate-spin" /> : <AppIcon name="send" size={16} className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
