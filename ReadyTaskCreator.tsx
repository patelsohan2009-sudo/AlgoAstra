import { useState } from 'react';
import { Plus, AlertCircle } from 'lucide-react';

interface ReadyTaskCreatorProps {
  onCreateTask: (
    taskText: string,
    preferredSlot: string
  ) => { ok: boolean; message: string };
  compact?: boolean;
}

const SLOT_OPTIONS = [
  'Auto-Assign Slot',
  '09:00 - 10:00 (Peak Focus)',
  '11:00 - 12:00 (Collaborative)',
  '14:00 - 15:00 (Afternoon Admin)',
  '16:00 - 17:00 (Wrap-Up)',
] as const;

export function ReadyTaskCreator({
  onCreateTask,
  compact = false,
}: ReadyTaskCreatorProps) {
  const [taskText, setTaskText] = useState('');
  const [preferredSlot, setPreferredSlot] = useState<string>(SLOT_OPTIONS[0]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmed = taskText.trim();
    if (trimmed.length < 3) {
      setErrorMsg('Please enter a task with at least 3 characters.');
      return;
    }

    const result = onCreateTask(trimmed, preferredSlot);
    if (!result.ok) {
      setErrorMsg(result.message);
      return;
    }

    setTaskText('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={
        compact
          ? 'px-6 py-4 border-b border-slate-200 bg-slate-50/70 space-y-2.5'
          : 'bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-2.5'
      }
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <label
          htmlFor={compact ? 'ready-task-input-compact' : 'ready-task-input'}
          className="text-xs font-semibold uppercase tracking-wider text-slate-600"
        >
          Quick Ready-to-Do Task
        </label>
        <span className="text-xs text-slate-500">
          Adds straight to your Smart Day Plan &amp; stages matching actions
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <input
          id={compact ? 'ready-task-input-compact' : 'ready-task-input'}
          type="text"
          value={taskText}
          maxLength={240}
          onChange={(e) => {
            setTaskText(e.target.value);
            if (errorMsg) setErrorMsg(null);
          }}
          placeholder="Type a ready-to-do task (e.g., Review lease renewal 2 PM, Pay $42 water bill, Book dentist)..."
          className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
        />

        <select
          aria-label="Preferred time slot"
          value={preferredSlot}
          onChange={(e) => setPreferredSlot(e.target.value)}
          className="min-h-[44px] px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
        >
          {SLOT_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>

        <button
          type="submit"
          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Task</span>
        </button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-300 rounded-md px-3 py-2"
        >
          <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
    </form>
  );
}
