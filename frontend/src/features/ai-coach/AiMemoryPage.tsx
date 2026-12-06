import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppIcon } from '@/components/ui/AppIcon';
import { Badge, Button, Card, EmptyState, Modal, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { useLocale, useT } from '@/store/ui';
import { cn, formatDate } from '@/lib/utils';

interface Memory {
  id: string;
  category: string;
  memoryData: unknown;
  importance: number;
  createdAt: string;
}

interface ConversationRow {
  id: string;
  title: string;
  isPinned: boolean;
  updatedAt: string;
  _count?: { messages: number };
}

type Tab = 'memories' | 'conversations';

export function AiMemoryPage() {
  const t = useT();
  const locale = useLocale();
  const dateLocale = locale === 'id' ? 'id-ID' : 'en-US';
  const isId = locale === 'id';
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [clearOpen, setClearOpen] = useState(false);
  const [tab, setTab] = useState<Tab>('memories');

  const { data: memories, isLoading: loadingMemories } = useQuery({
    queryKey: ['ai-memories'],
    queryFn: () => api.get<Memory[]>('/ai/memories'),
  });

  const { data: conversations, isLoading: loadingConvos } = useQuery({
    queryKey: ['conversations'],
    queryFn: () => api.get<ConversationRow[]>('/ai/conversations'),
  });

  const deleteMemory = useMutation({
    mutationFn: (id: string) => api.delete(`/ai/memories/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ai-memories'] }),
  });

  const clearMemories = useMutation({
    mutationFn: () => api.delete('/ai/memories'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['ai-memories'] });
      setClearOpen(false);
    },
  });

  const deleteConversation = useMutation({
    mutationFn: (id: string) => api.delete(`/ai/conversations/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations'] }),
  });

  const pinConversation = useMutation({
    mutationFn: ({ id, isPinned }: { id: string; isPinned: boolean }) =>
      api.patch(`/ai/conversations/${id}`, { isPinned }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['conversations'] }),
  });

  const renderMemoryValue = (data: unknown) => {
    if (typeof data === 'string') return data;
    try {
      return JSON.stringify(data, null, 0).slice(0, 200);
    } catch {
      return '—';
    }
  };

  const tabs: Array<{ value: Tab; label: string; icon: 'brain' | 'chat'; count: number }> = [
    { value: 'memories', label: t('ai.memories'), icon: 'brain', count: memories?.length ?? 0 },
    { value: 'conversations', label: t('ai.conversations'), icon: 'chat', count: conversations?.length ?? 0 },
  ];

  return (
    <div className="space-y-4 animate-fade-in pb-6">
      {/* Header */}
      <header className="flex items-start gap-3">
        <button onClick={() => navigate('/profile')} className="btn-ghost -ml-2 min-h-[44px] p-2" aria-label={t('common.back')}>
          <AppIcon name="back" size={20} className="h-5 w-5" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-accent-400">
            <AppIcon name="ai" size={12} className="h-3 w-3" />
            {t('ai.title')}
          </div>
          <h1 className="mt-0.5 font-display text-2xl font-bold tracking-tight text-white">{t('profile.memories')}</h1>
          <p className="mt-0.5 text-xs text-slate-400">{t('memory.subtitle')}</p>
        </div>
      </header>

      {/* Segmented tabs */}
      <div className="flex gap-1 rounded-xl border border-white/[0.07] bg-surface-900/60 p-1">
        {tabs.map(({ value, label, icon, count }) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            aria-pressed={tab === value}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors',
              tab === value ? 'bg-brand-500/15 text-brand-300' : 'text-slate-500 hover:text-slate-300',
            )}
          >
            <AppIcon name={icon} size={14} className="h-3.5 w-3.5" />
            {label}
            <span className={cn('num rounded-full px-1.5 text-[10px]', tab === value ? 'bg-brand-400/20' : 'bg-white/[0.05]')}>
              {count}
            </span>
          </button>
        ))}
      </div>

      {tab === 'memories' && (
        <>
          <Card glow="accent" accent>
            <div className="flex items-start gap-2.5">
              <AppIcon name="shield" size={16} className="mt-0.5 h-4 w-4 shrink-0 text-accent-400" />
              <p className="text-[11px] leading-relaxed text-slate-400">{t('memory.description')}</p>
            </div>
            {memories && memories.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="mt-2 text-danger-400 hover:bg-danger-500/10"
                onClick={() => setClearOpen(true)}
                icon={<AppIcon name="delete" size={14} className="h-3.5 w-3.5" />}
              >
                {t('memory.clearAll')}
              </Button>
            )}
          </Card>

          {loadingMemories ? (
            <div className="grid place-items-center py-10">
              <Spinner className="h-6 w-6 text-brand-400" />
            </div>
          ) : !memories || memories.length === 0 ? (
            <EmptyState
              icon={<AppIcon name="brain" size={32} className="h-8 w-8" />}
              title={t('memory.emptyTitle')}
              description={t('memory.emptyDesc')}
            />
          ) : (
            <div className="space-y-2">
              {memories.map((memory) => (
                <Card key={memory.id}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="accent">
                          <AppIcon name="brain" size={12} className="h-3 w-3" />
                          {memory.category}
                        </Badge>
                        <span className="flex items-center gap-1 text-[10px] text-slate-500">
                          {t('memory.priority')}
                          <span className="flex gap-0.5">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <span
                                key={n}
                                className={cn('h-1.5 w-1.5 rounded-full', n <= memory.importance ? 'bg-accent-400' : 'bg-white/10')}
                              />
                            ))}
                          </span>
                          <span className="num text-slate-400">{memory.importance}/5</span>
                        </span>
                      </div>
                      <p className="mt-2 break-words text-xs leading-relaxed text-slate-300">{renderMemoryValue(memory.memoryData)}</p>
                      <p className="mt-1.5 text-[10px] text-slate-600">{formatDate(memory.createdAt, dateLocale)}</p>
                    </div>
                    <button
                      onClick={() => deleteMemory.mutate(memory.id)}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-white/[0.05] hover:text-danger-400"
                      aria-label={t('common.delete')}
                    >
                      <AppIcon name="delete" size={14} className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {tab === 'conversations' && (
        <>
          {loadingConvos ? (
            <div className="grid place-items-center py-10">
              <Spinner className="h-6 w-6 text-brand-400" />
            </div>
          ) : !conversations || conversations.length === 0 ? (
            <EmptyState icon={<AppIcon name="chat" size={32} className="h-8 w-8" />} title={t('memory.noConversations')} description={t('ai.welcome')} />
          ) : (
            <div className="space-y-2">
              {conversations.map((conv) => (
                <Card key={conv.id} className="flex items-center gap-2">
                  <button onClick={() => navigate('/ai-coach')} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/[0.07] bg-white/[0.03]">
                      <AppIcon name="chat" size={18} className="text-accent-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {conv.isPinned && <AppIcon name="pin" size={12} className="h-3 w-3 shrink-0 text-brand-400" />}
                        <p className="truncate text-sm font-medium text-slate-200">{conv.title}</p>
                      </div>
                      <p className="text-[10px] text-slate-600">
                        {conv._count?.messages ?? 0} {t('memory.messages')} · {formatDate(conv.updatedAt, dateLocale)}
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => pinConversation.mutate({ id: conv.id, isPinned: !conv.isPinned })}
                    className={cn(
                      'grid h-9 w-9 shrink-0 place-items-center rounded-lg transition-colors hover:bg-white/[0.05]',
                      conv.isPinned ? 'text-brand-400' : 'text-slate-600 hover:text-slate-400',
                    )}
                    aria-label={t('ai.pin')}
                    aria-pressed={conv.isPinned}
                  >
                    <AppIcon name="pin" size={14} className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => deleteConversation.mutate(conv.id)}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-600 transition-colors hover:bg-white/[0.05] hover:text-danger-400"
                    aria-label={t('ai.deleteChat')}
                  >
                    <AppIcon name="delete" size={14} className="h-3.5 w-3.5" />
                  </button>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      <Modal
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title={t('memory.clearTitle')}
        size="sm"
        footer={
          <>
            <Button variant="secondary" className="flex-1" onClick={() => setClearOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" className="flex-1" onClick={() => clearMemories.mutate()} loading={clearMemories.isPending}>
              {isId ? 'Hapus semua' : 'Delete all'}
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-2.5 rounded-xl border border-danger-400/20 bg-danger-500/[0.06] px-3 py-2.5">
          <AppIcon name="warning" size={16} className="mt-0.5 h-4 w-4 shrink-0 text-danger-400" />
          <p className="text-xs leading-relaxed text-slate-300">{t('memory.clearConfirm')}</p>
        </div>
      </Modal>
    </div>
  );
}
