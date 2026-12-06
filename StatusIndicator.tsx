import { AlertTriangle, Check, Clock, ShieldAlert, Zap } from 'lucide-react';
import type { ActionStatus, ExecutionMode, RiskLevel } from '../types/aegis';

export function RiskText({ risk }: { risk: RiskLevel }) {
  if (risk === 'HIGH') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 whitespace-nowrap">
        <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>High Risk</span>
      </span>
    );
  }
  if (risk === 'MEDIUM') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Medium Risk</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 whitespace-nowrap">
      <span>Low Risk</span>
    </span>
  );
}

export function ExecutionTierText({
  mode,
  status,
}: {
  mode: ExecutionMode;
  status: ActionStatus;
}) {
  if (status === 'EXECUTED' || status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>{status === 'APPROVED' ? 'Approved & Executed' : 'Autopilot Executed'}</span>
      </span>
    );
  }
  if (status === 'REJECTED') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap">
        <span>Held / Rejected</span>
      </span>
    );
  }
  if (mode === 'AUTOPILOT') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span>Tier 1 · Autopilot Ready</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Tier 2 · Needs Approval</span>
    </span>
  );
}
