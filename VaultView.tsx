import { useState } from 'react';
import { Check, Eye, EyeOff, Lock, Pencil, ShieldCheck, User } from 'lucide-react';
import type { VaultField } from '../types/aegis';

interface VaultViewProps {
  autopilotLimit: number;
  onChangeAutopilotLimit: (limit: number) => void;
  vaultFields: VaultField[];
  onUpdateVaultField: (id: string, newValue: string) => void;
}

export function VaultView({
  autopilotLimit,
  onChangeAutopilotLimit,
  vaultFields,
  onUpdateVaultField,
}: VaultViewProps) {
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [customLimitInput, setCustomLimitInput] = useState(
    String(autopilotLimit)
  );
  const [avatarFailed, setAvatarFailed] = useState(false);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const startEdit = (field: VaultField) => {
    setEditingId(field.id);
    setEditDraft(field.value);
  };

  const saveEdit = (id: string) => {
    if (editDraft.trim()) {
      onUpdateVaultField(id, editDraft.trim());
    }
    setEditingId(null);
  };

  const maskValue = (value: string) => {
    if (value.length <= 6) return '••••••';
    return '•••• •••• ' + value.slice(-4);
  };

  const handleApplyLimit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(customLimitInput);
    if (Number.isFinite(num) && num >= 0 && num <= 10000) {
      onChangeAutopilotLimit(num);
    }
  };

  return (
    <div className="space-y-8">
      {/* Principal Profile + Guardrail Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-lg overflow-hidden border border-slate-200 bg-slate-100 shrink-0 flex items-center justify-center">
              {!avatarFailed ? (
                <img
                  src="/src/assets/images/avatar_executive_principal_1795797853863.jpg"
                  alt="Claire Mercer, Principal"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-7 h-7 text-slate-400" />
              )}
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                Claire Elizabeth Mercer
              </h1>
              <p className="text-sm text-slate-600">claire.mercer84@gmail.com</p>
              <p className="text-xs text-slate-500 mt-1">
                Private Family Office Vault · San Francisco, CA
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-2 text-xs text-slate-600 leading-relaxed">
            <div className="flex items-center gap-2 font-semibold text-slate-900">
              <ShieldCheck className="w-4 h-4 text-emerald-700" />
              <span>Two-Tier Execution Policy Active</span>
            </div>
            <p>
              Tier 1 (Autopilot) handles spam filtering, email briefs, calendar
              conflict resolution, draft replies, and verified recurring bills
              strictly under{' '}
              <span className="font-mono font-semibold text-slate-900">
                ${autopilotLimit.toFixed(2)}
              </span>
              .
            </p>
            <p>
              Tier 2 (Human-in-the-Loop) pauses all sensitive PII submissions, VIP
              outbound emails, legal demands, contracts, and payments at or above
              your limit.
            </p>
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6">
          <div className="space-y-1.5">
            <h2 className="text-lg font-semibold text-slate-900">
              Autopilot Spend Limit Configuration
            </h2>
            <p className="text-sm text-slate-600">
              Set the maximum dollar amount your Personal Accountant can settle
              without pausing for 1-click approval. Default is $50.00.
            </p>
          </div>

          <form
            onSubmit={handleApplyLimit}
            className="flex flex-col sm:flex-row sm:items-end gap-4"
          >
            <div className="space-y-1.5 flex-1 max-w-xs">
              <label
                htmlFor="spend-limit-input"
                className="block text-xs font-medium text-slate-700"
              >
                Per-Bill Spend Ceiling (USD)
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-mono text-slate-500">
                  $
                </span>
                <input
                  id="spend-limit-input"
                  type="number"
                  min={0}
                  max={10000}
                  step={5}
                  value={customLimitInput}
                  onChange={(e) => setCustomLimitInput(e.target.value)}
                  className="w-full pl-7 pr-3 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              Update Spend Limit
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
            <span className="text-xs text-slate-500 mr-1">Quick presets:</span>
            {[25, 50, 100, 250].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => {
                  setCustomLimitInput(String(preset));
                  onChangeAutopilotLimit(preset);
                }}
                className={`px-3 py-1.5 text-xs font-mono tabular-nums font-medium rounded-md border transition-colors ${
                  autopilotLimit === preset
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                ${preset}
              </button>
            ))}
          </div>
        </section>
      </div>

      {/* Encrypted Personal Data Vault Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Encrypted Personal Data Vault
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Used by Legal &amp; Admin Clerk to auto-fill W-9, medical, and insurance forms · Sensitive PII triggers Tier 2 approval
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
            <Lock className="w-3.5 h-3.5" />
            <span>PII Gated</span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <th className="py-3 px-6">Field</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Stored Value</th>
                <th className="py-3 px-4">Policy Gate</th>
                <th className="py-3 px-6 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {vaultFields.map((field) => {
                const isRevealed = !!revealedIds[field.id];
                const isEditing = editingId === field.id;

                return (
                  <tr
                    key={field.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3.5 px-6 font-medium text-slate-900">
                      {field.label}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {field.category}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-800">
                      {isEditing ? (
                        <input
                          type="text"
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          className="w-full max-w-sm px-2.5 py-1 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                        />
                      ) : field.isSensitivePii && !isRevealed ? (
                        maskValue(field.value)
                      ) : (
                        field.value
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      {field.isSensitivePii ? (
                        <span className="font-medium text-amber-700">
                          Tier 2 Required
                        </span>
                      ) : (
                        <span className="text-slate-500">Standard Auto-Fill</span>
                      )}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        {field.isSensitivePii && !isEditing && (
                          <button
                            type="button"
                            onClick={() => toggleReveal(field.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100 transition-colors"
                          >
                            {isRevealed ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>Hide</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span>Reveal</span>
                              </>
                            )}
                          </button>
                        )}
                        {isEditing ? (
                          <button
                            type="button"
                            onClick={() => saveEdit(field.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Save</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEdit(field)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-100 transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Edit</span>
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
      </section>
    </div>
  );
}
