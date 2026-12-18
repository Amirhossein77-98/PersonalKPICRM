import type { Category, Goal, Sprint, TaskItem } from './types';

function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function escapeCsvCell(raw: string | number | boolean): string {
  const s = String(raw ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export interface BackupPayload {
  app: string;
  version: string;
  exportedAt: string;
  categories: Category[];
  goals: Goal[];
  sprints: Sprint[];
  tasks: TaskItem[];
}

export function exportWorkspaceJson(payload: BackupPayload) {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const json = JSON.stringify(payload, null, 2);
  downloadBlob(json, `madar-backup-${dateStamp}.json`, 'application/json;charset=utf-8');
}

export function exportTasksCsv(
  goals: Goal[],
  sprints: Sprint[],
  tasks: TaskItem[],
  lang: 'fa' | 'en'
) {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const goalMap = new Map(goals.map((g) => [g.id, g.title]));
  const sprintMap = new Map(sprints.map((s) => [s.id, s.title]));

  const headers =
    lang === 'fa'
      ? ['هدف', 'اسپرینت', 'تسک', 'یادداشت', 'نوع', 'پیشرفت', 'هدف عددی', 'واحد', 'XP', 'موعد', 'وضعیت', 'تاریخ انجام', 'سری تکراری']
      : ['Goal', 'Sprint', 'Task', 'Note', 'Kind', 'Current', 'Target', 'Unit', 'XP', 'Due Date', 'Status', 'Completed Date', 'Series ID'];

  const rows = tasks.map((tk) => [
    goalMap.get(tk.goalId) || '',
    sprintMap.get(tk.sprintId) || '',
    tk.title,
    tk.note || '',
    tk.kind,
    tk.currentValue,
    tk.targetValue,
    tk.unitLabel || '',
    tk.xp,
    tk.dueDate,
    tk.status,
    tk.completedDate || '',
    tk.seriesId || '',
  ]);

  // UTF-8 BOM ensures Excel renders Persian characters properly
  const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n');
  downloadBlob(csv, `madar-tasks-${dateStamp}.csv`, 'text/csv;charset=utf-8');
}
