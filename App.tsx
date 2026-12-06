import { useState, useEffect } from 'react';
import { LogOut, MessageSquare, Mic, RotateCcw } from 'lucide-react';
import {
  INITIAL_ACTION_ITEMS,
  INITIAL_EXECUTIVE_BRIEFING,
  INITIAL_MAIL_ITEMS,
  INITIAL_SCHEDULE_BLOCKS,
  INITIAL_VAULT_FIELDS,
} from './data/initialAegisData';
import type {
  ActionItem,
  ActiveTab,
  ChatToolAction,
  MailItem,
  OrchestrationResult,
  ScheduleBlock,
  VaultField,
} from './types/aegis';
import { BriefingOverview } from './components/BriefingOverview';
import { MailAndScheduleView } from './components/MailAndScheduleView';
import { BillsAndRefundsView } from './components/BillsAndRefundsView';
import { FormsAndErrandsView } from './components/FormsAndErrandsView';
import { VaultView } from './components/VaultView';
import { ActionInspectorModal } from './components/ActionInspectorModal';
import { BatchOrchestratorModal } from './components/BatchOrchestratorModal';
import {
  AegisAssistantDrawer,
  type VoiceStage,
} from './components/AegisAssistantDrawer';
import { useWakeWord } from './hooks/useWakeWord';
import { NeptuneLoginPage } from './components/NeptuneLoginPage';

const STORAGE_KEY = 'aegis_chief_of_staff_v1';
const AUTH_STORAGE_KEY = 'neptune_auth_session_v1';

interface PersistedState {
  autopilotLimit: number;
  executiveBriefing: string;
  mailTriage: MailItem[];
  smartDayPlan: ScheduleBlock[];
  actionQueue: ActionItem[];
  vaultFields: VaultField[];
}

function loadInitialState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedState>;
      if (
        typeof parsed.autopilotLimit === 'number' &&
        typeof parsed.executiveBriefing === 'string' &&
        Array.isArray(parsed.mailTriage) &&
        Array.isArray(parsed.smartDayPlan) &&
        Array.isArray(parsed.actionQueue) &&
        Array.isArray(parsed.vaultFields)
      ) {
        return parsed as PersistedState;
      }
    }
  } catch {
    // Ignore malformed storage
  }
  return {
    autopilotLimit: 50,
    executiveBriefing: INITIAL_EXECUTIVE_BRIEFING,
    mailTriage: INITIAL_MAIL_ITEMS,
    smartDayPlan: INITIAL_SCHEDULE_BLOCKS,
    actionQueue: INITIAL_ACTION_ITEMS,
    vaultFields: INITIAL_VAULT_FIELDS,
  };
}

function recalculateQueueForLimit(
  queue: ActionItem[],
  newLimit: number
): ActionItem[] {
  return queue.map((item) => {
    if (
      item.category === 'Bill Payment' &&
      item.isRecurringVerified &&
      !item.sensitivePiiIncluded &&
      typeof item.amount === 'number' &&
      item.status !== 'APPROVED' &&
      item.status !== 'REJECTED'
    ) {
      if (item.amount < newLimit) {
        return {
          ...item,
          executionMode: 'AUTOPILOT',
          status: 'EXECUTED',
          policyReason: `Verified recurring bill ($${item.amount.toFixed(2)}) is below $${newLimit.toFixed(2)} Autopilot Limit`,
        };
      }
      return {
        ...item,
        executionMode: 'NEEDS_APPROVAL',
        status: 'PENDING_APPROVAL',
        policyReason: `Amount ($${item.amount.toFixed(2)}) meets or exceeds $${newLimit.toFixed(2)} Autopilot Limit`,
      };
    }
    return item;
  });
}

export default function App() {
  const [authUser, setAuthUser] = useState<{ name: string; email: string } | null>(() => {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { name?: string; email?: string };
        if (parsed && typeof parsed.email === 'string') {
          return { name: parsed.name || 'Claire Mercer', email: parsed.email };
        }
      }
    } catch {
      // Ignore malformed auth session
    }
    return null;
  });
  const [state, setState] = useState<PersistedState>(() => {
    const initial = loadInitialState();
    return {
      ...initial,
      vaultFields: initial.vaultFields.map((f) => f.value === 'jashgoyani99@gmail.com' ? { ...f, value: 'claire.mercer84@gmail.com' } : f),
      actionQueue: recalculateQueueForLimit(
        initial.actionQueue,
        initial.autopilotLimit
      ),
    };
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('briefing');
  const [inspectedItem, setInspectedItem] = useState<ActionItem | null>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [autoStartVoice, setAutoStartVoice] = useState(false);
  const [pendingWakeCommand, setPendingWakeCommand] = useState<string | null>(
    null
  );
  const [wakeEnabled, setWakeEnabled] = useState(false);
  const [drawerVoiceStage, setDrawerVoiceStage] = useState<VoiceStage>('idle');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const { status: wakeStatus, lastHeard: wakeLastHeard } = useWakeWord({
    enabled: wakeEnabled,
    paused: isAssistantOpen && drawerVoiceStage !== 'idle',
    onWake: (capturedCommand) => {
      if (capturedCommand) {
        setPendingWakeCommand(capturedCommand);
        setAutoStartVoice(false);
        setIsAssistantOpen(true);
        showToast(`Hey Neptune executing: "${capturedCommand}"`);
      } else {
        setAutoStartVoice(true);
        setIsAssistantOpen(true);
        showToast('Hey Neptune heard â€” listening for your command');
      }
    },
  });

  const handleToggleWake = () => {
    setWakeEnabled((prev) => {
      const next = !prev;
      showToast(
        next
          ? 'Hey Neptune listening â€” say "Hey Neptune" + your task'
          : 'Hey Neptune wake listener off'
      );
      return next;
    });
  };

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota fallback
    }
  }, [state]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleChangeAutopilotLimit = (newLimit: number) => {
    setState((prev) => ({
      ...prev,
      autopilotLimit: newLimit,
      actionQueue: recalculateQueueForLimit(prev.actionQueue, newLimit),
    }));
    showToast(`Autopilot Spend Limit updated to $${newLimit.toFixed(2)}`);
  };

  const counterpartiesMatch = (a: string, b: string): boolean => {
    const cleanA = a.toLowerCase().replace(/<.*?>/g, '').trim();
    const cleanB = b.toLowerCase().replace(/<.*?>/g, '').trim();
    if (!cleanA || !cleanB) return false;
    return (
      cleanA.includes(cleanB) ||
      cleanB.includes(cleanA) ||
      cleanA
        .split(/\s+/)
        .filter((w) => w.length >= 4)
        .some((w) => cleanB.includes(w))
    );
  };

  const handleApproveAction = (id: string, updatedBody?: string) => {
    const target = state.actionQueue.find((a) => a.id === id);
    const shouldSyncMail =
      target &&
      (target.category === 'VIP Reply' || target.category === 'Appointment');

    setState((prev) => ({
      ...prev,
      actionQueue: prev.actionQueue.map((item) =>
        item.id === id
          ? {
              ...item,
              status: 'APPROVED',
              payload:
                updatedBody !== undefined && updatedBody.trim().length > 0
                  ? { ...item.payload, bodyText: updatedBody }
                  : item.payload,
            }
          : item
      ),
      mailTriage:
        shouldSyncMail && target
          ? prev.mailTriage.map((m) =>
              m.status === 'DRAFT_READY' &&
              counterpartiesMatch(
                m.senderName,
                target.payload.merchantOrRecipient
              )
                ? { ...m, status: 'SENT' }
                : m
            )
          : prev.mailTriage,
    }));
    setInspectedItem(null);
    if (target) {
      showToast(`Approved and executed: ${target.title}`);
    }
  };

  const handleRejectAction = (id: string) => {
    const target = state.actionQueue.find((a) => a.id === id);
    setState((prev) => ({
      ...prev,
      actionQueue: prev.actionQueue.map((item) =>
        item.id === id ? { ...item, status: 'REJECTED' } : item
      ),
    }));
    setInspectedItem(null);
    if (target) {
      showToast(`Held for review: ${target.title}`);
    }
  };

  const handleSendDraft = (mailId: string, editedDraft: string) => {
    const target = state.mailTriage.find((m) => m.id === mailId);
    setState((prev) => ({
      ...prev,
      mailTriage: prev.mailTriage.map((m) =>
        m.id === mailId
          ? {
              ...m,
              draftReply:
                editedDraft.trim().length > 0 ? editedDraft : m.draftReply,
              status: 'SENT',
            }
          : m
      ),
      actionQueue: target
        ? prev.actionQueue.map((item) =>
            item.status === 'PENDING_APPROVAL' &&
            (item.category === 'VIP Reply' || item.category === 'Appointment') &&
            counterpartiesMatch(
              target.senderName,
              item.payload.merchantOrRecipient
            )
              ? { ...item, status: 'APPROVED' }
              : item
          )
        : prev.actionQueue,
    }));
    if (target) {
      showToast(`Reply dispatched to ${target.senderName}`);
    }
  };

  const handleToggleScheduleBlock = (id: string) => {
    setState((prev) => ({
      ...prev,
      smartDayPlan: prev.smartDayPlan.map((b) =>
        b.id === id ? { ...b, completed: !b.completed } : b
      ),
    }));
  };

  const handleUpdateVaultField = (id: string, newValue: string) => {
    setState((prev) => ({
      ...prev,
      vaultFields: prev.vaultFields.map((f) =>
        f.id === id ? { ...f, value: newValue } : f
      ),
    }));
    showToast('Vault field updated');
  };

  const handleOrchestrationSuccess = (result: OrchestrationResult) => {
    setState((prev) => ({
      ...prev,
      executiveBriefing: result.executiveBriefing,
      mailTriage: result.mailTriage,
      smartDayPlan: result.smartDayPlan,
      actionQueue: recalculateQueueForLimit(
        result.actionQueue,
        prev.autopilotLimit
      ),
    }));
    setActiveTab('briefing');
    showToast('Executive Plan generated from new batch');
  };

  const handleResetDemo = () => {
    const reset: PersistedState = {
      autopilotLimit: 50,
      executiveBriefing: INITIAL_EXECUTIVE_BRIEFING,
      mailTriage: INITIAL_MAIL_ITEMS,
      smartDayPlan: INITIAL_SCHEDULE_BLOCKS,
      actionQueue: recalculateQueueForLimit(INITIAL_ACTION_ITEMS, 50),
      vaultFields: INITIAL_VAULT_FIELDS,
    };
    setState(reset);
    showToast('Restored default family office briefing');
  };

  const handleCreateReadyTask = (
    rawText: string,
    preferredSlot: string
  ): { ok: boolean; message: string } => {
    const cleaned = rawText
      .replace(/[\u0000-\u001F\u007F]/g, '')
      .trim()
      .slice(0, 240);

    if (cleaned.length < 3) {
      return {
        ok: false,
        message: 'Please enter a valid task (at least 3 characters).',
      };
    }

    if (/<\s*script|javascript:|onerror\s*=|onload\s*=/i.test(cleaned)) {
      return {
        ok: false,
        message: 'Disallowed script characters were blocked by Neptune safety guards.',
      };
    }

    const domainWords =
      /\b(mail|email|reply|draft|send|calendar|schedule|meeting|focus|review|memo|deck|bill|pay|payment|invoice|refund|claim|form|contract|lease|tax|insurance|vault|appointment|book|dentist|doctor|repair|service|errand|call|check|submit|file|renew|prepare|audit)\b/i;
    const offDomainWords =
      /\b(write\s+(?:a\s+)?(?:python|javascript|code|poem|story|song)|tell\s+me\s+a\s+joke|weather\s+in|solve\s+(?:equation|integral|homework)|crypto\s+trading|horoscope|recipe\s+for)\b/i;

    if (offDomainWords.test(cleaned) && !domainWords.test(cleaned)) {
      return {
        ok: false,
        message:
          'That looks outside Neptune family-office scope (mail, schedule, bills, refunds, forms, contracts, errands, or vault).',
      };
    }

    // Extract time range or clock time from prompt, or fall back to selected slot
    const rangeMatch = cleaned.match(/\b(\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})\b/);
    const clockMatch = cleaned.match(
      /\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i
    );
    const slotMatch = preferredSlot.match(/^(\d{2}:\d{2}\s*-\s*\d{2}:\d{2})/);

    const timeRange = rangeMatch
      ? rangeMatch[1]
      : clockMatch
        ? clockMatch[1].toUpperCase()
        : slotMatch
          ? slotMatch[1]
          : 'Next Open Slot';

    const energyTag: ScheduleBlock['energyTag'] = preferredSlot.includes(
      'Peak Focus'
    )
      ? 'Peak Focus'
      : preferredSlot.includes('Collaborative')
        ? 'Collaborative'
        : preferredSlot.includes('Admin') || preferredSlot.includes('Wrap-Up')
          ? 'Low-Energy Admin'
          : /\b(review|memo|strategy|tax|contract|legal|audit)\b/i.test(cleaned)
            ? 'Peak Focus'
            : 'Low-Energy Admin';

    const newScheduleBlock: ScheduleBlock = {
      id: `sched-quick-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timeRange,
      title: cleaned,
      owner: 'PRINCIPAL',
      energyTag,
      reasoning:
        'Created via Quick Ready-to-Do Task and aligned to your active day plan.',
      completed: false,
    };

    // Detect if this ready task also maps to a staged Action Queue item
    const amountMatch = cleaned.match(/\$\s*(\d+(?:\.\d{1,2})?)/);
    const parsedAmount = amountMatch ? Number(amountMatch[1]) : null;

    let stagedAction: ActionItem | null = null;
    if (/\b(refund|overcharge|reimburse|dispute)\b/i.test(cleaned)) {
      stagedAction = {
        id: `act-quick-${Date.now()}`,
        title: cleaned,
        subAgent: 'Personal Accountant',
        category: 'Refund Claim',
        amount: parsedAmount,
        isRecovery: true,
        riskLevel: 'MEDIUM',
        executionMode: 'NEEDS_APPROVAL',
        status: 'PENDING_APPROVAL',
        policyReason:
          'Refund demand notices require Tier 2 review before sending',
        sensitivePiiIncluded: false,
        isRecurringVerified: false,
        createdAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        payload: {
          merchantOrRecipient: 'Counterparty Billing',
          referenceId: `AEG-${Math.floor(10000 + Math.random() * 89999)}`,
          currentAmount: parsedAmount,
          bodyText: `Formal refund/dispute task created: ${cleaned}`,
        },
      };
    } else if (/\b(pay|bill|invoice|utility|water|electric|internet)\b/i.test(cleaned)) {
      const belowLimit =
        parsedAmount !== null && parsedAmount < state.autopilotLimit;
      stagedAction = {
        id: `act-quick-${Date.now()}`,
        title: cleaned,
        subAgent: 'Personal Accountant',
        category: 'Bill Payment',
        amount: parsedAmount,
        isRecovery: false,
        riskLevel: belowLimit ? 'LOW' : 'MEDIUM',
        executionMode: belowLimit ? 'AUTOPILOT' : 'NEEDS_APPROVAL',
        status: belowLimit ? 'EXECUTED' : 'PENDING_APPROVAL',
        policyReason: belowLimit
          ? `Verified payment ($${parsedAmount?.toFixed(2)}) is below $${state.autopilotLimit.toFixed(2)} Autopilot Limit`
          : 'Bill payment staged for Tier 2 verification and approval',
        sensitivePiiIncluded: false,
        isRecurringVerified: belowLimit,
        createdAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        payload: {
          merchantOrRecipient: 'Biller / Vendor',
          referenceId: `AEG-${Math.floor(10000 + Math.random() * 89999)}`,
          currentAmount: parsedAmount,
        },
      };
    } else if (
      /\b(book|appointment|dentist|doctor|repair|service|errand|reservation)\b/i.test(
        cleaned
      )
    ) {
      stagedAction = {
        id: `act-quick-${Date.now()}`,
        title: cleaned,
        subAgent: 'Errand Runner',
        category: 'Appointment',
        amount: parsedAmount,
        riskLevel: 'LOW',
        executionMode: 'NEEDS_APPROVAL',
        status: 'PENDING_APPROVAL',
        policyReason: 'Appointment booking staged for calendar confirmation',
        sensitivePiiIncluded: false,
        createdAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        payload: {
          merchantOrRecipient: 'Service Provider',
          referenceId: `AEG-${Math.floor(10000 + Math.random() * 89999)}`,
          calendarWindow: timeRange,
        },
      };
    } else if (/\b(form|contract|lease|nda|tax|insurance)\b/i.test(cleaned)) {
      stagedAction = {
        id: `act-quick-${Date.now()}`,
        title: cleaned,
        subAgent: 'Legal & Admin Clerk',
        category: /\b(contract|lease|nda)\b/i.test(cleaned)
          ? 'Contract Review'
          : 'Pre-Filled Form',
        amount: parsedAmount,
        riskLevel: 'HIGH',
        executionMode: 'NEEDS_APPROVAL',
        status: 'PENDING_APPROVAL',
        policyReason:
          'Legal & form submissions require Tier 2 human-in-the-loop sign-off',
        sensitivePiiIncluded: true,
        createdAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        payload: {
          merchantOrRecipient: 'Legal / Filing Counterparty',
          referenceId: `AEG-${Math.floor(10000 + Math.random() * 89999)}`,
          bodyText: `Ready-to-do legal/admin task: ${cleaned}`,
        },
      };
    }

    setState((prev) => ({
      ...prev,
      smartDayPlan: [newScheduleBlock, ...prev.smartDayPlan],
      actionQueue: stagedAction
        ? recalculateQueueForLimit(
            [stagedAction, ...prev.actionQueue],
            prev.autopilotLimit
          )
        : prev.actionQueue,
    }));

    const toastText = stagedAction
      ? `Added ready task & staged in queue: ${cleaned}`
      : `Added ready task to Smart Day Plan: ${cleaned}`;
    showToast(toastText);
    return { ok: true, message: toastText };
  };

  const handleExecuteChatTools = (actions: ChatToolAction[]): string[] => {
    const labels: string[] = [];
    const allowedTabs = new Set<ActiveTab>([
      'briefing',
      'mail-schedule',
      'bills-refunds',
      'forms-errands',
      'vault',
    ]);

    for (const act of actions) {
      if (act.type === 'navigate_tab') {
        if (allowedTabs.has(act.tab)) {
          setActiveTab(act.tab);
          labels.push(`Navigated to ${act.tab}`);
        }
      } else if (act.type === 'set_autopilot_limit') {
        if (
          typeof act.limit === 'number' &&
          Number.isFinite(act.limit) &&
          act.limit >= 0 &&
          act.limit <= 10000
        ) {
          setState((prev) => ({
            ...prev,
            autopilotLimit: act.limit,
            actionQueue: recalculateQueueForLimit(prev.actionQueue, act.limit),
          }));
          labels.push(`Updated Autopilot Limit to $${act.limit.toFixed(2)}`);
        }
      } else if (act.type === 'approve_or_reject_action') {
        const matched = state.actionQueue.find((i) => i.id === act.actionId);
        if (!matched) continue;
        const nextStatus = act.decision === 'REJECT' ? 'REJECTED' : 'APPROVED';
        const shouldSyncMail =
          nextStatus === 'APPROVED' &&
          (matched.category === 'VIP Reply' ||
            matched.category === 'Appointment');
        setState((prev) => ({
          ...prev,
          actionQueue: prev.actionQueue.map((item) =>
            item.id === act.actionId
              ? {
                  ...item,
                  status: nextStatus,
                  payload:
                    act.updatedBody !== undefined &&
                    act.updatedBody.trim().length > 0
                      ? { ...item.payload, bodyText: act.updatedBody }
                      : item.payload,
                }
              : item
          ),
          mailTriage: shouldSyncMail
            ? prev.mailTriage.map((m) =>
                m.status === 'DRAFT_READY' &&
                counterpartiesMatch(
                  m.senderName,
                  matched.payload.merchantOrRecipient
                )
                  ? { ...m, status: 'SENT' }
                  : m
              )
            : prev.mailTriage,
        }));
        labels.push(
          `${act.decision === 'REJECT' ? 'Held' : 'Approved'}: ${matched.title}`
        );
      } else if (act.type === 'inspect_action_payload') {
        const matched = state.actionQueue.find((i) => i.id === act.actionId);
        if (matched) {
          setInspectedItem(matched);
          labels.push(`Opened Payload Inspector for ${matched.title}`);
        }
      } else if (act.type === 'send_or_edit_mail_reply') {
        const matchedMail =
          state.mailTriage.find((m) => m.id === act.mailId) ??
          state.mailTriage.find((m) =>
            counterpartiesMatch(m.senderName, act.mailId)
          );
        if (!matchedMail) continue;
        const nextReplyText =
          typeof act.replyText === 'string' && act.replyText.trim().length > 0
            ? act.replyText.trim()
            : undefined;
        setState((prev) => ({
          ...prev,
          mailTriage: prev.mailTriage.map((m) =>
            m.id === matchedMail.id
              ? {
                  ...m,
                  draftReply: nextReplyText ?? m.draftReply,
                  status: act.sendNow ? 'SENT' : m.status,
                }
              : m
          ),
          actionQueue: act.sendNow
            ? prev.actionQueue.map((item) =>
                item.status === 'PENDING_APPROVAL' &&
                (item.category === 'VIP Reply' ||
                  item.category === 'Appointment') &&
                counterpartiesMatch(
                  matchedMail.senderName,
                  item.payload.merchantOrRecipient
                )
                  ? { ...item, status: 'APPROVED' }
                  : item
              )
            : prev.actionQueue,
        }));
        labels.push(
          act.sendNow
            ? `Dispatched reply to ${matchedMail.senderName}`
            : `Updated draft for ${matchedMail.senderName}`
        );
      } else if (act.type === 'toggle_schedule_block') {
        const matchedBlock = state.smartDayPlan.find(
          (b) => b.id === act.blockId
        );
        if (!matchedBlock) continue;
        setState((prev) => ({
          ...prev,
          smartDayPlan: prev.smartDayPlan.map((b) =>
            b.id === act.blockId ? { ...b, completed: !b.completed } : b
          ),
        }));
        labels.push(`Toggled schedule item: ${matchedBlock.title}`);
      } else if (act.type === 'add_schedule_block') {
        if (!act.title.trim()) continue;
        const newBlock: ScheduleBlock = {
          id: `sched-chat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          timeRange: act.timeRange,
          title: act.title.trim(),
          owner: act.owner,
          subAgent: act.subAgent,
          energyTag: act.energyTag,
          reasoning: act.reasoning,
          completed: false,
        };
        setState((prev) => ({
          ...prev,
          smartDayPlan: [...prev.smartDayPlan, newBlock],
        }));
        labels.push(`Scheduled "${newBlock.title}" (${act.timeRange})`);
      } else if (act.type === 'update_vault_field') {
        const matchedField = state.vaultFields.find((f) => f.id === act.fieldId);
        if (!matchedField || !act.newValue.trim()) continue;
        setState((prev) => ({
          ...prev,
          vaultFields: prev.vaultFields.map((f) =>
            f.id === act.fieldId ? { ...f, value: act.newValue.trim() } : f
          ),
        }));
        labels.push(`Updated Vault: ${matchedField.label}`);
      } else if (act.type === 'add_vault_field') {
        if (!act.label.trim() || !act.value.trim()) continue;
        const newField: VaultField = {
          id: `v-chat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          label: act.label.trim(),
          category: act.category,
          value: act.value.trim(),
          isSensitivePii: act.isSensitivePii,
        };
        setState((prev) => ({
          ...prev,
          vaultFields: [...prev.vaultFields, newField],
        }));
        labels.push(`Added Vault record: ${newField.label}`);
      } else if (act.type === 'create_staged_action') {
        if (!act.action?.title?.trim()) continue;
        setState((prev) => ({
          ...prev,
          actionQueue: recalculateQueueForLimit(
            [act.action, ...prev.actionQueue],
            prev.autopilotLimit
          ),
        }));
        labels.push(
          `${act.action.executionMode === 'AUTOPILOT' ? 'Executed' : 'Staged'}: ${act.action.title}`
        );
      } else if (act.type === 'apply_orchestration_result') {
        handleOrchestrationSuccess(act.result);
        labels.push('Updated full workspace briefing');
      }
    }

    if (labels.length > 0) {
      showToast(labels[0]);
    }
    return labels;
  };

  const pendingCount = state.actionQueue.filter(
    (i) => i.status === 'PENDING_APPROVAL'
  ).length;

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'briefing', label: 'Briefing' },
    { id: 'mail-schedule', label: 'Mail & Day' },
    { id: 'bills-refunds', label: 'Bills & Refunds' },
    { id: 'forms-errands', label: 'Forms & Errands' },
    { id: 'vault', label: 'Data Vault' },
  ];

  const handleLoginSuccess = (
    user: { name: string; email: string },
    remember: boolean
  ) => {
    setAuthUser(user);
    if (remember) {
      try {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      } catch {
        // Ignore storage error
      }
    }
  };

  const handleLogout = () => {
    setAuthUser(null);
    setWakeEnabled(false);
    setIsAssistantOpen(false);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage error
    }
  };

  if (!authUser) {
    return <NeptuneLoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: Brand wordmark â€” 5 single-line nav links â€” 1 primary CTA */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('briefing')}
            className="text-xl font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 font-display"
          >
            Neptune
          </button>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6 overflow-x-auto"
          >
            {navItems.map((nav) => {
              const isActive = activeTab === nav.id;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  className={`py-5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'border-slate-900 text-slate-950'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setIsBatchModalOpen(true)}
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              Process New Batch
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <nav
          aria-label="Mobile sections"
          className="md:hidden border-t border-slate-200 px-4 py-2 flex items-center gap-4 overflow-x-auto"
        >
          {navItems.map((nav) => {
            const isActive = activeTab === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`py-1.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 ${
                  isActive
                    ? 'border-slate-900 text-slate-950'
                    : 'border-transparent text-slate-600'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Workspace Utility Strip below fold */}
      <div className="bg-slate-100/70 border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-slate-800">
              Principal: {authUser.name}
            </span>
            <span aria-hidden="true">Â·</span>
            <span>
              Tier 1 Autopilot Cap:{' '}
              <span className="font-mono tabular-nums font-medium text-slate-900">
                ${state.autopilotLimit.toFixed(2)}
              </span>
            </span>
            <span aria-hidden="true">Â·</span>
            <span className="font-medium text-amber-700">
              {pendingCount} Tier 2 {pendingCount === 1 ? 'Approval' : 'Approvals'} Pending
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={handleToggleWake}
              className={`inline-flex items-center gap-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                wakeEnabled
                  ? 'text-emerald-700 hover:text-emerald-800'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>
                {wakeEnabled
                  ? wakeStatus === 'unsupported'
                    ? 'Hey Neptune (Unsupported)'
                    : wakeStatus === 'denied'
                      ? 'Hey Neptune (Mic Denied)'
                      : wakeStatus === 'gemini-listening'
                        ? 'Hey Neptune: Audio Ready'
                        : 'Hey Neptune: Listening'
                  : 'Enable "Hey Neptune"'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setIsAssistantOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 hover:text-slate-700 transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Open Neptune Chat</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Lock / Sign Out</span>
            </button>
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restore Sample Briefing</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {activeTab === 'briefing' && (
          <BriefingOverview
            executiveBriefing={state.executiveBriefing}
            autopilotLimit={state.autopilotLimit}
            actionQueue={state.actionQueue}
            smartDayPlan={state.smartDayPlan}
            onInspectAction={setInspectedItem}
            onQuickApprove={(id) => handleApproveAction(id)}
            onToggleScheduleBlock={handleToggleScheduleBlock}
            onNavigateTab={setActiveTab}
            onCreateReadyTask={handleCreateReadyTask}
          />
        )}

        {activeTab === 'mail-schedule' && (
          <MailAndScheduleView
            mailTriage={state.mailTriage}
            smartDayPlan={state.smartDayPlan}
            onSendDraft={handleSendDraft}
            onToggleScheduleBlock={handleToggleScheduleBlock}
            onCreateReadyTask={handleCreateReadyTask}
          />
        )}

        {activeTab === 'bills-refunds' && (
          <BillsAndRefundsView
            autopilotLimit={state.autopilotLimit}
            onChangeAutopilotLimit={handleChangeAutopilotLimit}
            actionQueue={state.actionQueue}
            onInspectAction={setInspectedItem}
            onQuickApprove={(id) => handleApproveAction(id)}
          />
        )}

        {activeTab === 'forms-errands' && (
          <FormsAndErrandsView
            actionQueue={state.actionQueue}
            onInspectAction={setInspectedItem}
            onQuickApprove={(id) => handleApproveAction(id)}
          />
        )}

        {activeTab === 'vault' && (
          <VaultView
            autopilotLimit={state.autopilotLimit}
            onChangeAutopilotLimit={handleChangeAutopilotLimit}
            vaultFields={state.vaultFields}
            onUpdateVaultField={handleUpdateVaultField}
          />
        )}
      </main>

      {/* Payload Inspector Drawer */}
      <ActionInspectorModal
        item={inspectedItem}
        onClose={() => setInspectedItem(null)}
        onApprove={handleApproveAction}
        onReject={handleRejectAction}
      />

      {/* Live AI Orchestrator Modal */}
      <BatchOrchestratorModal
        isOpen={isBatchModalOpen}
        autopilotLimit={state.autopilotLimit}
        vaultFields={state.vaultFields}
        onClose={() => setIsBatchModalOpen(false)}
        onOrchestrationSuccess={handleOrchestrationSuccess}
      />

      {/* Full-Site AI Assistant Drawer */}
      <AegisAssistantDrawer
        isOpen={isAssistantOpen}
        autoStartVoice={autoStartVoice}
        onAutoStartConsumed={() => setAutoStartVoice(false)}
        pendingWakeCommand={pendingWakeCommand}
        onWakeCommandConsumed={() => setPendingWakeCommand(null)}
        onClose={() => {
          setIsAssistantOpen(false);
          setAutoStartVoice(false);
        }}
        activeTab={activeTab}
        autopilotLimit={state.autopilotLimit}
        executiveBriefing={state.executiveBriefing}
        actionQueue={state.actionQueue}
        mailTriage={state.mailTriage}
        smartDayPlan={state.smartDayPlan}
        vaultFields={state.vaultFields}
        onExecuteTools={handleExecuteChatTools}
        wakeEnabled={wakeEnabled}
        wakeStatus={wakeStatus}
        wakeLastHeard={wakeLastHeard}
        onToggleWake={handleToggleWake}
        onVoiceStageChange={setDrawerVoiceStage}
      />

      {/* Persistent Responsive Bottom-Right Wake, Voice & Chat Launcher */}
      {!isAssistantOpen && (
        <div className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-1.5 max-w-[calc(100vw-1.5rem)]">
          {wakeEnabled &&
            (wakeStatus === 'listening' ||
              wakeStatus === 'gemini-listening' ||
              wakeStatus === 'denied') && (
              <div className="px-3 py-1 bg-white border border-slate-200 rounded-md shadow-sm text-xs text-slate-700 max-w-xs truncate">
                {wakeStatus === 'denied'
                  ? 'Microphone permission denied'
                  : wakeLastHeard
                    ? `Heard: "${wakeLastHeard}"`
                    : 'Listening â€” say "Hey Neptune..."'}
              </div>
            )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleToggleWake}
              aria-label={
                wakeEnabled
                  ? 'Disable Hey Neptune wake word'
                  : 'Enable Hey Neptune wake word'
              }
              className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg shadow-lg border transition-colors whitespace-nowrap ${
                wakeEnabled
                  ? 'bg-emerald-700 text-white border-emerald-700 hover:bg-emerald-800'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <span>
                {wakeEnabled
                  ? wakeStatus === 'denied'
                    ? 'Mic Denied'
                    : 'Hey Neptune On'
                  : 'Hey Neptune'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoStartVoice(true);
                setIsAssistantOpen(true);
              }}
              aria-label="Start voice command"
              className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-lg shadow-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Mic className="w-4 h-4 text-slate-900" />
              <span>Voice</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAutoStartVoice(false);
                setIsAssistantOpen(true);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 rounded-lg shadow-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Ask Neptune</span>
            </button>
          </div>
        </div>
      )}

      {/* Quiet Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 right-5 z-50 bg-slate-900 text-white text-sm px-4 py-2.5 rounded-lg shadow-lg border border-slate-800"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
