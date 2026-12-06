import { useState } from 'react';
import { ArrowUpRight, Check, Search, SlidersHorizontal } from 'lucide-react';
import type { ActionItem, ActiveTab, ScheduleBlock } from '../types/aegis';
import { ExecutionTierText, RiskText } from './StatusIndicator';
import { ReadyTaskCreator } from './ReadyTaskCreator';

interface BriefingOverviewProps {
  executiveBriefing: string;
  autopilotLimit: number;
  actionQueue: ActionItem[];
  smartDayPlan: ScheduleBlock[];
  onInspectAction: (item: ActionItem) => void;
  onQuickApprove: (id: string) => void;
  onToggleScheduleBlock: (id: string) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onCreateReadyTask: (
    taskText: string,
    preferredSlot: string
  ) => { ok: boolean; message: string };
}

export function BriefingOverview({
  executiveBriefing,
  autopilotLimit,
  actionQueue,
  smartDayPlan,
  onInspectAction,
  onQuickApprove,
  onToggleScheduleBlock,
  onNavigateTab,
  onCreateReadyTask,
}: BriefingOverviewProps) {
  const [queueFilter, setQueueFilter] = useState<'pending' | 'autopilot' | 'all'>('pending');
  const [searchTerm, setSearchTerm] = useState('');

  const pendingItems = actionQueue.filter((i) => i.status === 'PENDING_APPROVAL');
  const autopilotItems = actionQueue.filter(
    (i) => i.status === 'EXECUTED' || i.status === 'APPROVED'
  );

  const recoverableTotal = actionQueue
    .filter((i) => i.isRecovery && typeof i.amount === 'number')
    .reduce((sum, i) => sum + (i.amount ?? 0), 0);

  const autopilotSpendTotal = actionQueue
    .filter(
      (i) =>
        !i.isRecovery &&
        (i.status === 'EXECUTED' || i.status === 'APPROVED') &&
        typeof i.amount === 'number'
    )
    .reduce((sum, i) => sum + (i.amount ?? 0), 0);

  const filteredQueue = actionQueue.filter((item) => {
    const matchesTab =
      queueFilter === 'all'
        ? true
        : queueFilter === 'pending'
          ? item.status === 'PENDING_APPROVAL'
          : item.status === 'EXECUTED' || item.status === 'APPROVED';

    const q = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !q ||
      item.title.toLowerCase().includes(q) ||
      item.subAgent.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.payload.merchantOrRecipient.toLowerCase().includes(q);

    return matchesTab && matchesSearch;
  });

  return (
    <div className="space-y-8">
      {/* Focal Anchor: Executive Briefing */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 lg:p-8">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Daily Executive Briefing</span>
              <span aria-hidden="true">·</span>
              <span>Friday, November 27, 2026</span>
              <span aria-hidden="true">·</span>
              <span>Four Sub-Agents Active</span>
            </div>
            <h1 className="text-2xl lg:text-3xl font-semibold text-slate-900 tracking-tight text-balance">
              Morning Command &amp; Approval Summary
            </h1>
            <p className="text-base text-slate-700 leading-relaxed max-w-[70ch]">
              {executiveBriefing}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('vault')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>Autopilot Limit: ${autopilotLimit.toFixed(0)}</span>
            </button>
          </div>
        </div>

        {/* 4-Column Metric Strip */}
        <div className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs text-slate-500">Staged for Approval</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-amber-700">
              {pendingItems.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tier 2 human sign-off required
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Handled on Autopilot</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-emerald-700">
              {autopilotItems.length}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              <span className="font-mono tabular-nums">
                ${autopilotSpendTotal.toFixed(2)}
              </span>{' '}
              settled automatically
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Claimable Recoveries</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              +${recoverableTotal.toFixed(2)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Statutory delay &amp; overcharge claims
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Autopilot Spend Ceiling</p>
            <p className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              ${autopilotLimit.toFixed(2)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Hard cap per verified bill
            </p>
          </div>
        </div>
      </section>

      {/* Quick Ready-to-Do Task Textbox */}
      <ReadyTaskCreator onCreateTask={onCreateReadyTask} />

      {/* Main Split: Action & Approval Queue + Smart Day Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Action & Approval Queue (7 cols) */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Action &amp; Approval Queue
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Inspect full payloads before releasing money, PII, or VIP mail
              </p>
            </div>

            {/* Segmented Filter Control */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
              <button
                type="button"
                onClick={() => setQueueFilter('pending')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  queueFilter === 'pending'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Needs Approval ({pendingItems.length})
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter('autopilot')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  queueFilter === 'autopilot'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Executed ({autopilotItems.length})
              </button>
              <button
                type="button"
                onClick={() => setQueueFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  queueFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All ({actionQueue.length})
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="px-6 py-3 border-b border-slate-200 bg-slate-50/60">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter queue by merchant, sub-agent, or category..."
                className="w-full pl-9 pr-3 py-1.5 text-sm bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-400"
              />
            </div>
          </div>

          {/* Queue Rows */}
          {filteredQueue.length === 0 ? (
            <div className="px-6 py-12 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">
                No items match this filter
              </p>
              <p className="text-xs text-slate-500">
                {queueFilter === 'pending'
                  ? 'All Tier 2 approvals have been cleared.'
                  : 'Try clearing your search filter or process a new batch.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredQueue.map((item) => {
                const isPending = item.status === 'PENDING_APPROVAL';
                return (
                  <div
                    key={item.id}
                    className="px-6 py-4 hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">
                          {item.subAgent}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.category}</span>
                        <span aria-hidden="true">·</span>
                        <RiskText risk={item.riskLevel} />
                      </div>
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {item.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-3">
                        <ExecutionTierText
                          mode={item.executionMode}
                          status={item.status}
                        />
                        <span className="text-xs text-slate-500 truncate max-w-md">
                          {item.policyReason}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 sm:pl-4">
                      {typeof item.amount === 'number' && (
                        <span
                          className={`text-sm font-mono tabular-nums font-semibold ${
                            item.isRecovery ? 'text-emerald-700' : 'text-slate-900'
                          }`}
                        >
                          {item.isRecovery ? '+' : ''}${item.amount.toFixed(2)}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => onInspectAction(item)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
                      >
                        Inspect Payload
                      </button>
                      {isPending && (
                        <button
                          type="button"
                          onClick={() => onQuickApprove(item.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Smart Day Plan Preview (5 cols) */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Smart Day Plan
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                What to do at what hour · Energy-matched focus
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('mail-schedule')}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-900 whitespace-nowrap"
            >
              <span>Full Timeline</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-200">
            {smartDayPlan.slice(0, 6).map((block) => (
              <div
                key={block.id}
                className="px-6 py-4 flex items-start gap-3.5 hover:bg-slate-50/70 transition-colors"
              >
                <input
                  type="checkbox"
                  checked={block.completed}
                  onChange={() => onToggleScheduleBlock(block.id)}
                  aria-label={`Mark ${block.title} as complete`}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900 cursor-pointer"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono tabular-nums font-medium text-slate-800">
                      {block.timeRange}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {block.owner === 'PRINCIPAL'
                        ? block.energyTag
                        : `${block.subAgent ?? 'Agent'} (Background)`}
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
    </div>
  );
}
