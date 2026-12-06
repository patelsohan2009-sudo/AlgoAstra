import { useState } from 'react';
import { X, ArrowRight, Loader2, AlertCircle } from 'lucide-react';
import { PRESET_BATCHES } from '../data/initialAegisData';
import type { OrchestrationResult, VaultField } from '../types/aegis';

interface BatchOrchestratorModalProps {
  isOpen: boolean;
  autopilotLimit: number;
  vaultFields: VaultField[];
  onClose: () => void;
  onOrchestrationSuccess: (result: OrchestrationResult) => void;
}

export function BatchOrchestratorModal({
  isOpen,
  autopilotLimit,
  vaultFields,
  onClose,
  onOrchestrationSuccess,
}: BatchOrchestratorModalProps) {
  const [commandInput, setCommandInput] = useState(PRESET_BATCHES[0].input);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (commandInput.trim().length < 5) {
      setErrorMsg('Please enter a command or batch with at least 5 characters.');
      return;
    }

    setIsLoading(true);
    try {
      // Build safe, masked vault summary for prompt context without transmitting raw SSN/account numbers unless masked
      const vaultSummary: Record<string, string> = {};
      for (const f of vaultFields) {
        vaultSummary[f.label] = f.isSensitivePii
          ? `[Vault Protected · Ends in ${f.value.slice(-4)}]`
          : f.value;
      }

      const response = await fetch('/api/aegis/orchestrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          commandOrBatch: commandInput,
          autopilotLimit,
          vaultSummary,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to orchestrate data batch.');
      }

      onOrchestrationSuccess(data as OrchestrationResult);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Unable to process request right now.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="orchestrator-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200">
          <div>
            <h2
              id="orchestrator-title"
              className="text-lg font-semibold text-slate-900"
            >
              Process New Inbox, Bills, or Command Batch
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tier 1 Autopilot Limit: ${autopilotLimit.toFixed(2)} · Sensitive PII,
              VIP replies, and amounts above limit require approval
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
            aria-label="Close batch processor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-600">
              Load a sample scenario or enter your own batch below
            </span>
            <div className="flex flex-wrap gap-2">
              {PRESET_BATCHES.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setCommandInput(preset.input);
                    setErrorMsg(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setCommandInput('');
                  setErrorMsg(null);
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="batch-textarea"
              className="block text-sm font-medium text-slate-900"
            >
              Emails, Receipts, Calendar Constraints, Forms, or Direct Command
            </label>
            <textarea
              id="batch-textarea"
              rows={9}
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder="Paste raw emails, utility invoices, flight delay notices, contract clauses, or type a command like: 'Pay my $34 water bill, block 2 hours for quarterly strategy at 9 AM, and draft a refund demand for my delayed flight.'"
              className="w-full px-3.5 py-3 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 leading-relaxed"
            />
          </div>

          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generating Executive Plan...</span>
                </>
              ) : (
                <>
                  <span>Generate Executive Plan</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
