import { useState, useEffect } from 'react';
import { X, Eye, EyeOff, Check, Ban, ShieldCheck } from 'lucide-react';
import type { ActionItem } from '../types/aegis';
import { ExecutionTierText, RiskText } from './StatusIndicator';

interface ActionInspectorModalProps {
  item: ActionItem | null;
  onClose: () => void;
  onApprove: (id: string, updatedBody?: string) => void;
  onReject: (id: string) => void;
}

export function ActionInspectorModal({
  item,
  onClose,
  onApprove,
  onReject,
}: ActionInspectorModalProps) {
  const [revealPii, setRevealPii] = useState(false);
  const [editableBody, setEditableBody] = useState('');

  useEffect(() => {
    setRevealPii(false);
    setEditableBody(item?.payload.bodyText ?? '');
  }, [item]);

  if (!item) return null;

  const isPending = item.status === 'PENDING_APPROVAL';
  const hasVariance =
    typeof item.payload.previousAmount === 'number' &&
    typeof item.payload.currentAmount === 'number' &&
    item.payload.previousAmount > 0 &&
    item.payload.currentAmount !== item.payload.previousAmount;

  const variancePct = hasVariance
    ? (((item.payload.currentAmount! - item.payload.previousAmount!) /
        item.payload.previousAmount!) *
        100)
    : 0;

  const maskValue = (val: string) => {
    if (revealPii) return val;
    if (val.length <= 4) return '••••';
    return '•••• •••• ' + val.slice(-4);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-title"
    >
      <div className="w-full max-w-2xl bg-white h-full border-l border-slate-200 flex flex-col shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1.5">
              <span>{item.subAgent}</span>
              <span aria-hidden="true">·</span>
              <span>{item.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{item.payload.referenceId}</span>
            </div>
            <h2
              id="inspector-title"
              className="text-lg font-semibold text-slate-900 leading-snug"
            >
              {item.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors shrink-0"
            aria-label="Close payload inspector"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Policy & Risk Summary */}
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ExecutionTierText mode={item.executionMode} status={item.status} />
              <RiskText risk={item.riskLevel} />
            </div>
            <p className="text-sm text-slate-700 leading-relaxed">
              {item.policyReason}
            </p>
          </div>

          {/* Financial Breakdown if applicable */}
          {typeof item.amount === 'number' && (
            <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
              <div className="px-4 py-3 flex items-center justify-between">
                <span className="text-sm text-slate-600">
                  {item.isRecovery ? 'Expected Recovery Amount' : 'Prepared Amount'}
                </span>
                <span
                  className={`text-lg font-semibold font-mono tabular-nums ${
                    item.isRecovery ? 'text-emerald-700' : 'text-slate-900'
                  }`}
                >
                  {item.isRecovery ? '+' : ''}${item.amount.toFixed(2)}
                </span>
              </div>
              {hasVariance && (
                <div className="px-4 py-3 flex items-center justify-between bg-slate-50">
                  <span className="text-sm text-slate-600">
                    Prior Baseline vs. Current
                  </span>
                  <span
                    className={`text-sm font-mono tabular-nums font-medium ${
                      variancePct > 10 ? 'text-red-700' : 'text-slate-700'
                    }`}
                  >
                    ${item.payload.previousAmount!.toFixed(2)} → $
                    {item.payload.currentAmount!.toFixed(2)} (
                    {variancePct > 0 ? '+' : ''}
                    {variancePct.toFixed(1)}%)
                  </span>
                </div>
              )}
              {item.payload.paymentMethod && (
                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-sm text-slate-600">Settlement Method</span>
                  <span className="text-sm font-medium text-slate-900">
                    {item.payload.paymentMethod}
                  </span>
                </div>
              )}
              {item.payload.dueDate && (
                <div className="px-4 py-3 flex items-center justify-between">
                  <span className="text-sm text-slate-600">Due Date</span>
                  <span className="text-sm font-mono tabular-nums text-slate-900">
                    {item.payload.dueDate}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Recipient & Window / Rule Citation */}
          <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
            <div className="px-4 py-3 flex items-center justify-between gap-4">
              <span className="text-sm text-slate-600 shrink-0">
                Counterparty / Recipient
              </span>
              <span className="text-sm font-medium text-slate-900 text-right">
                {item.payload.merchantOrRecipient}
              </span>
            </div>
            {item.payload.calendarWindow && (
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="text-sm text-slate-600 shrink-0">
                  Matched Free Window
                </span>
                <span className="text-sm font-medium text-emerald-700 text-right">
                  {item.payload.calendarWindow}
                </span>
              </div>
            )}
            {item.payload.ruleCitation && (
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="text-sm text-slate-600 shrink-0">
                  Legal / Consumer Basis
                </span>
                <span className="text-sm font-medium text-slate-900 text-right">
                  {item.payload.ruleCitation}
                </span>
              </div>
            )}
          </div>

          {/* Pre-filled Form Fields / Structured Payload */}
          {item.payload.fields && item.payload.fields.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Prepared Payload Fields
                </h3>
                {item.sensitivePiiIncluded && (
                  <button
                    type="button"
                    onClick={() => setRevealPii((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 px-2.5 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
                  >
                    {revealPii ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>Mask PII</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Reveal Sensitive PII</span>
                      </>
                    )}
                  </button>
                )}
              </div>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {item.payload.fields.map((field, idx) => (
                  <div
                    key={idx}
                    className="px-4 py-3 flex items-center justify-between gap-4"
                  >
                    <span className="text-sm text-slate-600">
                      {field.label}
                      {field.isSensitive && (
                        <span className="ml-2 text-xs text-amber-700">
                          · Vault PII
                        </span>
                      )}
                    </span>
                    <span className="text-sm font-mono text-slate-900 text-right">
                      {field.isSensitive ? maskValue(field.value) : field.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Contract Clauses */}
          {item.payload.clauses && item.payload.clauses.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Plain-English Clause Risk Assessment
              </h3>
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200">
                {item.payload.clauses.map((clause, idx) => (
                  <div key={idx} className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-4">
                      <span className="text-sm font-semibold text-slate-900">
                        {clause.clauseTitle}
                      </span>
                      <RiskText risk={clause.severity} />
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">
                      {clause.plainEnglishRisk}
                    </p>
                    <p className="text-xs text-slate-600">
                      <span className="font-semibold text-slate-800">
                        Recommended Action:{' '}
                      </span>
                      {clause.recommendedAction}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Editable Draft Notice / Email / Dispute */}
          {item.payload.bodyText !== undefined && item.payload.bodyText !== null && (
            <div className="space-y-2">
              <label
                htmlFor="payload-draft-editor"
                className="block text-sm font-semibold text-slate-900"
              >
                Prepared Communication / Demand Notice
              </label>
              <textarea
                id="payload-draft-editor"
                rows={7}
                value={editableBody}
                onChange={(e) => setEditableBody(e.target.value)}
                disabled={!isPending}
                className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 disabled:bg-slate-50 disabled:text-slate-600 leading-relaxed"
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" />
            <span>
              {isPending
                ? 'Staged under Tier 2 Human-in-the-Loop Policy'
                : 'Audit record locked'}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {isPending ? (
              <>
                <button
                  type="button"
                  onClick={() => onReject(item.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <Ban className="w-4 h-4" />
                  <span>Hold / Reject</span>
                </button>
                <button
                  type="button"
                  onClick={() => onApprove(item.id, editableBody)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Check className="w-4 h-4" />
                  <span>Approve & Execute</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                Close
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
