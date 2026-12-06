import { useMemo } from 'react';
import { AlertTriangle, Check, Scale } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ActionItem } from '../types/aegis';
import { ExecutionTierText, RiskText } from './StatusIndicator';

interface BillsAndRefundsViewProps {
  autopilotLimit: number;
  onChangeAutopilotLimit: (limit: number) => void;
  actionQueue: ActionItem[];
  onInspectAction: (item: ActionItem) => void;
  onQuickApprove: (id: string) => void;
}

interface HistoricalBill {
  amount: number;
  verifiedRecurring: boolean;
}

const HISTORICAL_MONTHS: Array<{ month: string; items: HistoricalBill[] }> = [
  {
    month: 'Jun 2026',
    items: [
      { amount: 9.99, verifiedRecurring: true },
      { amount: 39.4, verifiedRecurring: true },
      { amount: 44.2, verifiedRecurring: true },
      { amount: 95.0, verifiedRecurring: true },
      { amount: 185.0, verifiedRecurring: false },
    ],
  },
  {
    month: 'Jul 2026',
    items: [
      { amount: 9.99, verifiedRecurring: true },
      { amount: 41.1, verifiedRecurring: true },
      { amount: 46.5, verifiedRecurring: true },
      { amount: 95.0, verifiedRecurring: true },
      { amount: 210.0, verifiedRecurring: false },
    ],
  },
  {
    month: 'Aug 2026',
    items: [
      { amount: 9.99, verifiedRecurring: true },
      { amount: 43.8, verifiedRecurring: true },
      { amount: 49.0, verifiedRecurring: true },
      { amount: 95.0, verifiedRecurring: true },
      { amount: 148.0, verifiedRecurring: false },
    ],
  },
  {
    month: 'Sep 2026',
    items: [
      { amount: 9.99, verifiedRecurring: true },
      { amount: 40.2, verifiedRecurring: true },
      { amount: 45.1, verifiedRecurring: true },
      { amount: 95.0, verifiedRecurring: true },
      { amount: 342.0, verifiedRecurring: false },
    ],
  },
  {
    month: 'Oct 2026',
    items: [
      { amount: 9.99, verifiedRecurring: true },
      { amount: 41.8, verifiedRecurring: true },
      { amount: 46.9, verifiedRecurring: true },
      { amount: 95.0, verifiedRecurring: true },
      { amount: 128.0, verifiedRecurring: false },
    ],
  },
];

export function BillsAndRefundsView({
  autopilotLimit,
  onChangeAutopilotLimit,
  actionQueue,
  onInspectAction,
  onQuickApprove,
}: BillsAndRefundsViewProps) {
  const bills = actionQueue.filter((i) => i.category === 'Bill Payment');
  const refunds = actionQueue.filter((i) => i.category === 'Refund Claim');

  const quickPresets = [25, 50, 100, 250];

  const monthlyTrendData = useMemo(() => {
    const pastPoints = HISTORICAL_MONTHS.map((m) => {
      let autopilotSpend = 0;
      let approvalSpend = 0;
      for (const b of m.items) {
        if (b.verifiedRecurring && b.amount < autopilotLimit) {
          autopilotSpend += b.amount;
        } else {
          approvalSpend += b.amount;
        }
      }
      return {
        month: m.month,
        autopilotSpend: Number(autopilotSpend.toFixed(2)),
        approvalSpend: Number(approvalSpend.toFixed(2)),
        totalSpend: Number((autopilotSpend + approvalSpend).toFixed(2)),
      };
    });

    // Live November 2026 point computed directly from current bills queue
    let novAutopilot = 0;
    let novApproval = 0;
    for (const bill of bills) {
      const amt = bill.amount ?? bill.payload.currentAmount ?? 0;
      if (bill.executionMode === 'AUTOPILOT') {
        novAutopilot += amt;
      } else {
        novApproval += amt;
      }
    }

    return [
      ...pastPoints,
      {
        month: 'Nov 2026',
        autopilotSpend: Number(novAutopilot.toFixed(2)),
        approvalSpend: Number(novApproval.toFixed(2)),
        totalSpend: Number((novAutopilot + novApproval).toFixed(2)),
      },
    ];
  }, [bills, autopilotLimit]);

  const maxMonthlyTotal = Math.max(
    ...monthlyTrendData.map((d) => d.totalSpend),
    autopilotLimit + 50,
    300
  );

  return (
    <div className="space-y-8">
      {/* Spend Limit Policy Strip */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-lg font-semibold text-slate-900">
            Personal Accountant — Bills, Anomaly Detection &amp; Refund Ledger
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Verified recurring bills strictly below your Autopilot Spend Limit execute
            automatically. Price hikes, duplicates, and amounts at or above the
            limit pause for 1-click approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="text-xs font-medium text-slate-600">
            Autopilot Spend Limit:
          </span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {quickPresets.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => onChangeAutopilotLimit(amt)}
                className={`px-3 py-1.5 text-xs font-mono tabular-nums font-medium rounded-md transition-colors whitespace-nowrap ${
                  autopilotLimit === amt
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ${amt}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Monthly Spending Trends vs Autopilot Limit Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Monthly Spending Trends vs. Autopilot Limit
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Six-month breakdown of Autopilot-eligible bills (&lt; ${autopilotLimit.toFixed(0)}) vs. Tier 2 approval-gated spend (≥ ${autopilotLimit.toFixed(0)} or flagged)
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-700">
            Active Per-Bill Ceiling: <span className="font-semibold text-slate-900">${autopilotLimit.toFixed(2)}</span>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={monthlyTrendData}
              margin={{ top: 14, right: 20, left: 4, bottom: 4 }}
              barGap={6}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fill: '#64748B', fontSize: 12 }}
                axisLine={{ stroke: '#CBD5E1' }}
                tickLine={false}
              />
              <YAxis
                domain={[0, Math.ceil(maxMonthlyTotal / 100) * 100]}
                tickFormatter={(val: number) => `$${val}`}
                tick={{ fill: '#64748B', fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={54}
              />
              <Tooltip
                cursor={{ fill: '#F8FAFC' }}
                contentStyle={{
                  backgroundColor: '#FFFFFF',
                  borderColor: '#E2E8F0',
                  borderRadius: '8px',
                  fontSize: '12px',
                }}
                formatter={(value: unknown, name: unknown) => [
                  `$${Number(value ?? 0).toFixed(2)}`,
                  name === 'autopilotSpend'
                    ? 'Autopilot Eligible (< Cap)'
                    : 'Tier 2 Approval Gated',
                ]}
              />
              <Legend
                wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                formatter={(value: string) =>
                  value === 'autopilotSpend'
                    ? 'Autopilot Eligible (< Cap)'
                    : 'Tier 2 Approval Gated'
                }
              />
              <ReferenceLine
                y={autopilotLimit}
                stroke="#16A34A"
                strokeDasharray="5 5"
                strokeWidth={1.5}
                label={{
                  value: `Per-Bill Cap: $${autopilotLimit}`,
                  position: 'insideTopRight',
                  fill: '#15803D',
                  fontSize: 11,
                  fontWeight: 600,
                }}
              />
              <Bar
                dataKey="autopilotSpend"
                fill="#0F172A"
                radius={[4, 4, 0, 0]}
                maxBarSize={38}
              />
              <Bar
                dataKey="approvalSpend"
                fill="#D97706"
                radius={[4, 4, 0, 0]}
                maxBarSize={38}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Bills & Statements Ledger Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Verified Bills &amp; Rate-Hike Audits
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Adjusting the Autopilot Spend Limit above dynamically reclassifies verified recurring bills
          </p>
        </div>

        {bills.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No bills staged in the current batch.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Merchant &amp; Reference</th>
                  <th className="py-3 px-4">Due Date</th>
                  <th className="py-3 px-4 text-right">Prior</th>
                  <th className="py-3 px-4 text-right">Current</th>
                  <th className="py-3 px-4">Risk &amp; Policy</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {bills.map((bill) => {
                  const prev = bill.payload.previousAmount;
                  const curr = bill.amount ?? bill.payload.currentAmount ?? 0;
                  const isHike =
                    typeof prev === 'number' && prev > 0 && curr > prev * 1.1;
                  const isPending = bill.status === 'PENDING_APPROVAL';

                  return (
                    <tr
                      key={bill.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <div className="font-medium text-slate-900">
                          {bill.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {bill.payload.merchantOrRecipient} ·{' '}
                          <span className="font-mono">
                            {bill.payload.referenceId}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {bill.payload.dueDate ?? 'Today'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {typeof prev === 'number' ? `$${prev.toFixed(2)}` : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                        <span className={isHike ? 'text-red-700' : 'text-slate-900'}>
                          ${curr.toFixed(2)}
                        </span>
                        {isHike && typeof prev === 'number' && (
                          <div className="text-[11px] font-medium text-red-700 inline-flex items-center gap-1 ml-2">
                            <AlertTriangle className="w-3 h-3" />
                            <span>
                              +{(((curr - prev) / prev) * 100).toFixed(1)}%
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="space-y-1">
                          <ExecutionTierText
                            mode={bill.executionMode}
                            status={bill.status}
                          />
                          <div>
                            <RiskText risk={bill.riskLevel} />
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onInspectAction(bill)}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors"
                          >
                            Inspect
                          </button>
                          {isPending && (
                            <button
                              type="button"
                              onClick={() => onQuickApprove(bill.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Pay</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Formal Refund & Overcharge Claims */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Formal Refund &amp; Consumer Protection Claims
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Demand notices drafted with statutory citations; staged for 1-click dispatch
            </p>
          </div>
        </div>

        {refunds.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No refund claims detected in the active batch.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {refunds.map((claim) => {
              const isPending = claim.status === 'PENDING_APPROVAL';
              return (
                <div
                  key={claim.id}
                  className="px-6 py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                        <Scale className="w-3.5 h-3.5 text-slate-500" />
                        <span>
                          {claim.payload.ruleCitation ?? 'Consumer Protection Claim'}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{claim.payload.referenceId}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {claim.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      {claim.policyReason}
                    </p>
                    <ExecutionTierText
                      mode={claim.executionMode}
                      status={claim.status}
                    />
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    {typeof claim.amount === 'number' && (
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Recovery</p>
                        <p className="text-lg font-semibold font-mono tabular-nums text-emerald-700">
                          +${claim.amount.toFixed(2)}
                        </p>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => onInspectAction(claim)}
                      className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
                    >
                      Review Demand Letter
                    </button>
                    {isPending && (
                      <button
                        type="button"
                        onClick={() => onQuickApprove(claim.id)}
                        className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        Approve &amp; Send Claim
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
