import { useState } from 'react';
import { Check, ChevronDown, ChevronUp, Copy, Send } from 'lucide-react';
import type { MailCategory, MailItem, ScheduleBlock } from '../types/aegis';
import { ReadyTaskCreator } from './ReadyTaskCreator';

interface MailAndScheduleViewProps {
  mailTriage: MailItem[];
  smartDayPlan: ScheduleBlock[];
  onSendDraft: (mailId: string, editedDraft: string) => void;
  onToggleScheduleBlock: (id: string) => void;
  onCreateReadyTask: (
    taskText: string,
    preferredSlot: string
  ) => { ok: boolean; message: string };
}

export function MailAndScheduleView({
  mailTriage,
  smartDayPlan,
  onSendDraft,
  onToggleScheduleBlock,
  onCreateReadyTask,
}: MailAndScheduleViewProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | MailCategory>('ALL');
  const [expandedMailId, setExpandedMailId] = useState<string | null>(
    mailTriage[0]?.id ?? null
  );
  const [draftEdits, setDraftEdits] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [scheduleOwnerFilter, setScheduleOwnerFilter] = useState<
    'ALL' | 'PRINCIPAL' | 'AGENT'
  >('ALL');

  const filteredMail = mailTriage.filter((m) =>
    categoryFilter === 'ALL' ? true : m.category === categoryFilter
  );

  const filteredSchedule = smartDayPlan.filter((b) =>
    scheduleOwnerFilter === 'ALL' ? true : b.owner === scheduleOwnerFilter
  );

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in some contexts; fail gracefully
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Executive Assistant: Mail Triage & Drafts (7 cols) */}
      <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Mail Triage &amp; Pending Work
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Noise auto-archived · Actionable briefs &amp; drafts staged by Executive Assistant
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(['ALL', 'VIP', 'Actionable', 'Finance', 'Noise'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    categoryFilter === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat === 'ALL' ? 'All' : cat}
                </button>
              )
            )}
          </div>
        </div>

        <div className="divide-y divide-slate-200">
          {filteredMail.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              No messages in this category.
            </div>
          ) : (
            filteredMail.map((mail) => {
              const isExpanded = expandedMailId === mail.id;
              const currentDraft = draftEdits[mail.id] ?? mail.draftReply;
              const isSent = mail.status === 'SENT';
              const isArchived = mail.status === 'ARCHIVED';

              return (
                <div key={mail.id} className="px-6 py-4 space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span
                          className={`font-semibold ${
                            mail.category === 'VIP'
                              ? 'text-red-700'
                              : mail.category === 'Finance'
                                ? 'text-amber-700'
                                : 'text-slate-700'
                          }`}
                        >
                          {mail.category}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-800">
                          {mail.senderName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {mail.receivedAt}
                        </span>
                        {mail.deadline && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 font-medium">
                              Due {mail.deadline}
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            isSent
                              ? 'text-emerald-700'
                              : isArchived
                                ? 'text-slate-500'
                                : 'text-amber-700'
                          }`}
                        >
                          {isSent
                            ? 'Sent'
                            : isArchived
                              ? 'Archived'
                              : 'Draft Ready'}
                        </span>
                      </div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        {mail.subject}
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {mail.oneLineBrief}
                      </p>
                      <p className="text-xs text-slate-500">
                        <span className="font-medium text-slate-700">
                          Extracted Action:{' '}
                        </span>
                        {mail.extractedTask}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMailId(isExpanded ? null : mail.id)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>{isExpanded ? 'Hide Draft' : 'View Draft'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="pt-3 border-t border-slate-100 space-y-3">
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>
                          {mail.tierPolicy === 'APPROVAL_VIP_SEND'
                            ? 'Tier 2 Policy · External VIP send requires your approval'
                            : mail.tierPolicy === 'AUTOPILOT_ARCHIVED'
                              ? 'Tier 1 Autopilot · Archived automatically'
                              : 'Tier 1 Autopilot · Context-aware reply drafted'}
                        </span>
                        {isSent && (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <Check className="w-3.5 h-3.5" />
                            <span>Approved &amp; Sent</span>
                          </span>
                        )}
                      </div>

                      <textarea
                        rows={4}
                        value={currentDraft}
                        disabled={isSent || isArchived}
                        onChange={(e) =>
                          setDraftEdits((prev) => ({
                            ...prev,
                            [mail.id]: e.target.value,
                          }))
                        }
                        className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-slate-50/50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400 disabled:text-slate-500 leading-relaxed"
                      />

                      {!isArchived && (
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopy(mail.id, currentDraft)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>{copiedId === mail.id ? 'Copied' : 'Copy Draft'}</span>
                          </button>
                          {!isSent && (
                            <button
                              type="button"
                              onClick={() => onSendDraft(mail.id, currentDraft)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>
                                {mail.tierPolicy === 'APPROVAL_VIP_SEND'
                                  ? 'Approve & Send VIP Reply'
                                  : 'Send Reply'}
                              </span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Hour-by-Hour Smart Day Plan (5 cols) */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Smart Day Plan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Conflict-free schedule aligned to peak focus &amp; low-energy hours
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start w-fit">
            {(
              [
                { id: 'ALL', label: 'Combined View' },
                { id: 'PRINCIPAL', label: 'Your Focus Blocks' },
                { id: 'AGENT', label: 'AI Background Tasks' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setScheduleOwnerFilter(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  scheduleOwnerFilter === opt.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <ReadyTaskCreator onCreateTask={onCreateReadyTask} compact />

        <div className="divide-y divide-slate-200">
          {filteredSchedule.map((block) => (
            <div
              key={block.id}
              className="px-6 py-4 flex items-start gap-3.5 hover:bg-slate-50/70 transition-colors"
            >
              <input
                type="checkbox"
                checked={block.completed}
                onChange={() => onToggleScheduleBlock(block.id)}
                aria-label={`Mark ${block.title} complete`}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {block.timeRange}
                  </span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span
                    className={`font-medium ${
                      block.owner === 'AGENT'
                        ? 'text-emerald-700'
                        : block.energyTag === 'Peak Focus'
                          ? 'text-slate-900'
                          : 'text-slate-600'
                    }`}
                  >
                    {block.owner === 'PRINCIPAL'
                      ? block.energyTag
                      : `${block.subAgent ?? 'AI Agent'} · Background`}
                  </span>
                </div>
                <p
                  className={`text-sm font-medium ${
                    block.completed
                      ? 'line-through text-slate-400'
                      : 'text-slate-900'
                  }`}
                >
                  {block.title}
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {block.reasoning}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
