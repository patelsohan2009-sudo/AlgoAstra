import { Calendar, Check, FileText, ShieldAlert } from 'lucide-react';
import type { ActionItem } from '../types/aegis';
import { ExecutionTierText, RiskText } from './StatusIndicator';

interface FormsAndErrandsViewProps {
  actionQueue: ActionItem[];
  onInspectAction: (item: ActionItem) => void;
  onQuickApprove: (id: string) => void;
}

export function FormsAndErrandsView({
  actionQueue,
  onInspectAction,
  onQuickApprove,
}: FormsAndErrandsViewProps) {
  const formsAndContracts = actionQueue.filter(
    (i) => i.category === 'Pre-Filled Form' || i.category === 'Contract Review'
  );
  const errandsAndAppointments = actionQueue.filter(
    (i) => i.category === 'Appointment'
  );

  return (
    <div className="space-y-8">
      {/* Legal & Admin Clerk Section */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200">
          <h1 className="text-lg font-semibold text-slate-900">
            Legal &amp; Admin Clerk — Vault-Filled Forms &amp; Contract Audits
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Official forms containing PII and contracts with hidden renewal or liability clauses require explicit review
          </p>
        </div>

        {formsAndContracts.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No forms or contracts staged in this batch.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {formsAndContracts.map((item) => {
              const isPending = item.status === 'PENDING_APPROVAL';
              return (
                <div key={item.id} className="p-6 space-y-4">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                    <div className="space-y-1.5 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                          {item.category === 'Contract Review' ? (
                            <ShieldAlert className="w-3.5 h-3.5 text-red-700" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-slate-500" />
                          )}
                          <span>{item.category}</span>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{item.payload.merchantOrRecipient}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{item.payload.referenceId}</span>
                      </div>
                      <h2 className="text-base font-semibold text-slate-900">
                        {item.title}
                      </h2>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {item.policyReason}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <ExecutionTierText
                          mode={item.executionMode}
                          status={item.status}
                        />
                        <RiskText risk={item.riskLevel} />
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onInspectAction(item)}
                        className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
                      >
                        {item.category === 'Contract Review'
                          ? 'Inspect Clause Risks'
                          : 'Inspect Form Fields'}
                      </button>
                      {isPending && (
                        <button
                          type="button"
                          onClick={() => onQuickApprove(item.id)}
                          className="inline-flex items-center gap-1 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>
                            {item.category === 'Contract Review'
                              ? 'Acknowledge Risks'
                              : 'Approve & Submit'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Inline Clause Highlights Preview */}
                  {item.payload.clauses && item.payload.clauses.length > 0 && (
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 bg-slate-50/50">
                      {item.payload.clauses.map((clause, cIdx) => (
                        <div
                          key={cIdx}
                          className="px-4 py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2"
                        >
                          <div className="space-y-0.5">
                            <p className="text-xs font-semibold text-slate-900">
                              {clause.clauseTitle}
                            </p>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              {clause.plainEnglishRisk}
                            </p>
                          </div>
                          <div className="shrink-0">
                            <RiskText risk={clause.severity} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Errand Runner Section */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            Errand Runner — Appointments &amp; Logistics
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Medical, dental, home service, and vendor bookings matched to your conflict-free calendar windows
          </p>
        </div>

        {errandsAndAppointments.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No appointments or vendor errands staged in this batch.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {errandsAndAppointments.map((appt) => {
              const isPending = appt.status === 'PENDING_APPROVAL';
              return (
                <div
                  key={appt.id}
                  className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="space-y-1.5 max-w-3xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>
                          {appt.payload.calendarWindow ?? 'Calendar Window Matched'}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{appt.payload.merchantOrRecipient}</span>
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">
                      {appt.title}
                    </h3>
                    <p className="text-sm text-slate-600">{appt.policyReason}</p>
                    <ExecutionTierText
                      mode={appt.executionMode}
                      status={appt.status}
                    />
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onInspectAction(appt)}
                      className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
                    >
                      View Logistics
                    </button>
                    {isPending && (
                      <button
                        type="button"
                        onClick={() => onQuickApprove(appt.id)}
                        className="inline-flex items-center gap-1 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Confirm Booking</span>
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
