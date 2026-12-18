import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { addDays, todayDateKey } from '../lib/calendar';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  computeGamificationStats,
  DIFFICULTY_XP,
  type GamificationStats,
  getGoalTreeProgress,
  getSprintProgressPct,
  GOAL_BONUS_XP,
  GOAL_TEMPLATES,
  type GoalTemplate,
  SPRINT_BONUS_XP,
} from '../lib/gamification';
import type {
  EntityStatus,
  Goal,
  KPI,
  Sprint,
  TargetItem,
  TaskDifficulty,
  TaskItem,
  TaskKind,
} from '../lib/types';
import { clampStr, generateDocId, isValidDateKey, VALIDATION } from '../lib/validation';
import { useAuth } from './useAuth';
import { usePreferences } from './usePreferences';
import { useWorkspace } from './useWorkspace';

export interface CelebrationEvent {
  id: string;
  xp: number;
  label: string;
  tier: 'task' | 'sprint' | 'goal';
}

export interface UndoState {
  id: string;
  message: string;
  run: () => Promise<void>;
}

export interface SprintInput {
  id?: string;
  goalId: string;
  title: string;
  description?: string;
  startDate: string;
  endDate: string;
  order?: number;
  status?: EntityStatus;
}

export interface TaskInput {
  id?: string;
  goalId: string;
  sprintId: string;
  title: string;
  note?: string;
  kind: TaskKind;
  targetValue: number;
  currentValue?: number;
  unitLabel?: string;
  difficulty: TaskDifficulty;
  dueDate: string;
  status?: EntityStatus;
}

export interface SimpleGoalInput {
  title: string;
  description?: string;
  categoryIds: string[];
  startDate: string;
  endDate: string;
  templateId?: string;
}

export interface RecurringSeriesPatch {
  title: string;
  note: string;
  kind: TaskKind;
  targetValue: number;
  unitLabel: string;
  difficulty: TaskDifficulty;
  sprintId?: string;
}

interface GoalTreeContextValue {
  sprints: Sprint[];
  tasks: TaskItem[];
  treeLoading: boolean;
  stats: GamificationStats;
  celebration: CelebrationEvent | null;
  undoState: UndoState | null;
  dismissCelebration: () => void;
  dismissUndo: () => void;
  triggerUndo: () => Promise<void>;
  createGoalSimple: (input: SimpleGoalInput) => Promise<string | null>;
  saveSprint: (input: SprintInput) => Promise<string | null>;
  deleteSprint: (sprintId: string) => Promise<void>;
  archiveSprint: (sprint: Sprint) => Promise<void>;
  restoreSprint: (sprint: Sprint) => Promise<void>;
  archiveGoal: (goal: Goal) => Promise<void>;
  restoreGoal: (goal: Goal) => Promise<void>;
  deleteGoalTree: (goalId: string) => Promise<void>;
  saveTask: (input: TaskInput) => Promise<string | null>;
  createRecurringTasks: (input: Omit<TaskInput, 'id' | 'dueDate'>, dueDates: string[]) => Promise<number>;
  updateRecurringSeries: (seriesId: string, patch: RecurringSeriesPatch, onlyIncomplete?: boolean) => Promise<number>;
  deleteRecurringSeries: (seriesId: string, onlyIncomplete?: boolean) => Promise<number>;
  postponeTaskToTomorrow: (task: TaskItem) => Promise<void>;
  moveOverdueToToday: (overdueTasks: TaskItem[]) => Promise<void>;
  duplicateTask: (task: TaskItem) => Promise<string | null>;
  duplicateSprint: (sprint: Sprint) => Promise<string | null>;
  duplicateGoal: (goal: Goal) => Promise<string | null>;
  deleteTask: (taskId: string) => Promise<void>;
  toggleTask: (task: TaskItem) => Promise<void>;
  bumpTask: (task: TaskItem, delta: number) => Promise<void>;
  setTaskValue: (task: TaskItem, nextValue: number) => Promise<void>;
  loadSampleGoalTree: () => Promise<void>;
  convertLegacyTarget: (target: TargetItem) => Promise<void>;
  convertLegacyKpi: (kpi: KPI) => Promise<void>;
}

const GoalTreeContext = createContext<GoalTreeContextValue | null>(null);

export const GoalTreeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady } = useAuth();
  const { lang, t } = usePreferences();
  const { goals, pushToast, deleteTarget, deleteKpi } = useWorkspace();
  const uid = user?.uid ?? null;

  const [sprints, setSprints] = useState<Sprint[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [treeLoading, setTreeLoading] = useState(true);
  const [celebration, setCelebration] = useState<CelebrationEvent | null>(null);
  const [undoState, setUndoState] = useState<UndoState | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const dismissUndo = useCallback(() => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoState(null);
  }, []);

  const pushUndo = useCallback((message: string, run: () => Promise<void>) => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
    }
    const id = generateDocId('undo');
    setUndoState({ id, message, run });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoState((prev) => (prev?.id === id ? null : prev));
      undoTimerRef.current = null;
    }, 5500);
  }, []);

  const triggerUndo = useCallback(async () => {
    const current = undoState;
    if (!current) return;
    dismissUndo();
    try {
      await current.run();
      pushToast(t.undoneToast, 'info');
    } catch (err) {
      console.error('Undo failed:', err);
      pushToast(t.errorToast, 'error');
    }
  }, [undoState, dismissUndo, pushToast, t]);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  const triggerCelebration = useCallback((xp: number, label: string, tier: CelebrationEvent['tier']) => {
    const id = generateDocId('cel');
    setCelebration({ id, xp, label, tier });
    window.setTimeout(() => {
      setCelebration((prev) => (prev?.id === id ? null : prev));
    }, tier === 'task' ? 1600 : 2800);
  }, []);

  const dismissCelebration = useCallback(() => setCelebration(null), []);

  useEffect(() => {
    if (!authReady || !uid) {
      setSprints([]);
      setTasks([]);
      setTreeLoading(false);
      return;
    }

    setTreeLoading(true);
    const loaded = new Set<string>();
    const done = (k: string) => {
      loaded.add(k);
      if (loaded.size >= 2) setTreeLoading(false);
    };

    const unsubSprints = onSnapshot(
      query(collection(db, 'users', uid, 'sprints'), where('ownerId', '==', uid), limit(120)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Sprint, 'id'>) }))
          .sort((a, b) => a.order - b.order || a.endDate.localeCompare(b.endDate));
        setSprints(list);
        done('sprints');
      },
      (err) => {
        console.error('Sprints listener error:', err);
        done('sprints');
      }
    );

    const unsubTasks = onSnapshot(
      query(collection(db, 'users', uid, 'tasks'), where('ownerId', '==', uid), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<TaskItem, 'id'>) }))
          .sort((a, b) => {
            if (a.completed !== b.completed) return a.completed ? 1 : -1;
            return a.dueDate.localeCompare(b.dueDate);
          });
        setTasks(list);
        done('tasks');
      },
      (err) => {
        console.error('Tasks listener error:', err);
        done('tasks');
      }
    );

    return () => {
      unsubSprints();
      unsubTasks();
    };
  }, [authReady, uid]);

  const stats = useMemo(
    () => computeGamificationStats(goals, sprints, tasks),
    [goals, sprints, tasks]
  );

  const createGoalSimple = useCallback(
    async (input: SimpleGoalInput): Promise<string | null> => {
      if (!uid) return null;
      const title = clampStr(input.title, VALIDATION.maxTitle);
      if (!title) return null;
      const today = todayDateKey();
      const startDate = isValidDateKey(input.startDate) ? input.startDate : today;
      const endDate = isValidDateKey(input.endDate) && input.endDate >= startDate ? input.endDate : addDays(startDate, 30);
      const categoryIds = input.categoryIds.length > 0 ? input.categoryIds.slice(0, 10) : ['personal'];

      const goalId = generateDocId('goal');
      const tpl: GoalTemplate | undefined = input.templateId
        ? GOAL_TEMPLATES.find((x) => x.id === input.templateId)
        : undefined;

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid, 'goals', goalId), {
          ownerId: uid,
          title,
          description: clampStr(input.description || '', VALIDATION.maxGoalDesc),
          horizon: 'monthly',
          startDate,
          endDate,
          categoryIds,
          manualProgress: 0,
          progressMode: 'auto',
          status: 'active',
          isSample: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        // Always create a starter sprint so users can add tasks immediately in 1 tap!
        const sprintId = generateDocId('spr');
        const sprintEnd = endDate <= addDays(startDate, 14) ? endDate : addDays(startDate, 14);
        batch.set(doc(db, 'users', uid, 'sprints', sprintId), {
          ownerId: uid,
          goalId,
          title: tpl
            ? lang === 'fa'
              ? tpl.sprintTitleFa
              : tpl.sprintTitleEn
            : lang === 'fa'
              ? 'اسپرینت ۱: شروع'
              : 'Sprint 1: Kickoff',
          description: '',
          startDate,
          endDate: sprintEnd,
          order: 1,
          status: 'active',
          isSample: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (tpl) {
          tpl.tasks.forEach((tk, idx) => {
            const taskId = generateDocId('tsk');
            batch.set(doc(db, 'users', uid, 'tasks', taskId), {
              ownerId: uid,
              goalId,
              sprintId,
              title: lang === 'fa' ? tk.titleFa : tk.titleEn,
              note: '',
              kind: tk.kind,
              targetValue: Math.max(1, tk.targetValue),
              currentValue: 0,
              unitLabel: lang === 'fa' ? tk.unitLabelFa : tk.unitLabelEn,
              difficulty: tk.difficulty,
              xp: DIFFICULTY_XP[tk.difficulty],
              dueDate: addDays(today, Math.min(idx * 2, 10)),
              completed: false,
              completedDate: '',
              status: 'active',
              isSample: false,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });
        }

        await batch.commit();
        pushToast(t.savedToast);
        return goalId;
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/goals/${goalId}`);
      }
    },
    [uid, lang, pushToast, t]
  );

  const saveSprint = useCallback(
    async (input: SprintInput): Promise<string | null> => {
      if (!uid) return null;
      const title = clampStr(input.title, VALIDATION.maxTitle);
      if (!title || !input.goalId) return null;
      const today = todayDateKey();
      const startDate = isValidDateKey(input.startDate) ? input.startDate : today;
      const endDate = isValidDateKey(input.endDate) && input.endDate >= startDate ? input.endDate : addDays(startDate, 14);
      const isEdit = Boolean(input.id);
      const id = input.id || generateDocId('spr');

      try {
        if (isEdit) {
          await updateDoc(doc(db, 'users', uid, 'sprints', id), {
            title,
            description: clampStr(input.description || '', VALIDATION.maxDesc),
            startDate,
            endDate,
            order: typeof input.order === 'number' ? input.order : 1,
            status: input.status || 'active',
            updatedAt: serverTimestamp(),
          });
        } else {
          const siblingCount = sprints.filter((s) => s.goalId === input.goalId).length;
          await setDoc(doc(db, 'users', uid, 'sprints', id), {
            ownerId: uid,
            goalId: input.goalId,
            title,
            description: clampStr(input.description || '', VALIDATION.maxDesc),
            startDate,
            endDate,
            order: siblingCount + 1,
            status: 'active',
            isSample: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        pushToast(t.savedToast);
        return id;
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/sprints/${id}`);
      }
    },
    [uid, sprints, pushToast, t]
  );

  const deleteSprint = useCallback(
    async (sprintId: string) => {
      if (!uid) return;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'users', uid, 'sprints', sprintId));
        tasks
          .filter((tk) => tk.sprintId === sprintId)
          .forEach((tk) => batch.delete(doc(db, 'users', uid, 'tasks', tk.id)));
        await batch.commit();
        pushToast(t.deletedToast, 'info');
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/sprints/${sprintId}`);
      }
    },
    [uid, tasks, pushToast, t]
  );

  const archiveSprint = useCallback(
    async (sprint: Sprint) => {
      if (!uid) return;
      const prevStatus = sprint.status;
      try {
        await updateDoc(doc(db, 'users', uid, 'sprints', sprint.id), {
          status: 'archived',
          updatedAt: serverTimestamp(),
        });
        pushUndo(t.archivedToast, async () => {
          await updateDoc(doc(db, 'users', uid, 'sprints', sprint.id), {
            status: prevStatus === 'archived' ? 'active' : prevStatus,
            updatedAt: serverTimestamp(),
          });
        });
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/sprints/${sprint.id}`);
      }
    },
    [uid, pushUndo, pushToast, t]
  );

  const restoreSprint = useCallback(
    async (sprint: Sprint) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'sprints', sprint.id), {
          status: 'active',
          updatedAt: serverTimestamp(),
        });
        pushToast(t.restoredToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/sprints/${sprint.id}`);
      }
    },
    [uid, pushToast, t]
  );

  const archiveGoal = useCallback(
    async (goal: Goal) => {
      if (!uid) return;
      const prevStatus = goal.status;
      try {
        await updateDoc(doc(db, 'users', uid, 'goals', goal.id), {
          status: 'archived',
          updatedAt: serverTimestamp(),
        });
        pushUndo(t.archivedToast, async () => {
          await updateDoc(doc(db, 'users', uid, 'goals', goal.id), {
            status: prevStatus === 'archived' ? 'active' : prevStatus,
            updatedAt: serverTimestamp(),
          });
        });
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/goals/${goal.id}`);
      }
    },
    [uid, pushUndo, pushToast, t]
  );

  const restoreGoal = useCallback(
    async (goal: Goal) => {
      if (!uid) return;
      try {
        await updateDoc(doc(db, 'users', uid, 'goals', goal.id), {
          status: 'active',
          updatedAt: serverTimestamp(),
        });
        pushToast(t.restoredToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/goals/${goal.id}`);
      }
    },
    [uid, pushToast, t]
  );

  const deleteGoalTree = useCallback(
    async (goalId: string) => {
      if (!uid) return;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'users', uid, 'goals', goalId));
        sprints
          .filter((s) => s.goalId === goalId)
          .forEach((s) => batch.delete(doc(db, 'users', uid, 'sprints', s.id)));
        tasks
          .filter((tk) => tk.goalId === goalId)
          .forEach((tk) => batch.delete(doc(db, 'users', uid, 'tasks', tk.id)));
        await batch.commit();
        pushToast(t.deletedToast, 'info');
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/goals/${goalId}`);
      }
    },
    [uid, sprints, tasks, pushToast, t]
  );

  const saveTask = useCallback(
    async (input: TaskInput): Promise<string | null> => {
      if (!uid) return null;
      const title = clampStr(input.title, 160);
      if (!title || !input.goalId || !input.sprintId) return null;
      const dueDate = isValidDateKey(input.dueDate) ? input.dueDate : todayDateKey();
      const targetValue = input.kind === 'check' ? 1 : Math.max(1, Math.min(1_000_000_000, Number(input.targetValue) || 1));
      const currentValue = Math.max(0, Math.min(targetValue, Number(input.currentValue) || 0));
      const xp = DIFFICULTY_XP[input.difficulty] || 20;
      const isComplete = input.kind === 'progress' && currentValue >= targetValue;
      const isEdit = Boolean(input.id);
      const id = input.id || generateDocId('tsk');

      try {
        if (isEdit) {
          const existing = tasks.find((x) => x.id === id);
          const completed = existing ? (input.kind === 'check' ? existing.completed : isComplete) : isComplete;
          await updateDoc(doc(db, 'users', uid, 'tasks', id), {
            sprintId: input.sprintId,
            title,
            note: clampStr(input.note || '', VALIDATION.maxDesc),
            kind: input.kind,
            targetValue,
            currentValue: completed && input.kind === 'check' ? 1 : currentValue,
            unitLabel: clampStr(input.unitLabel || '', VALIDATION.maxUnitLabel),
            difficulty: input.difficulty,
            xp,
            dueDate,
            completed,
            completedDate: completed ? (existing?.completedDate || todayDateKey()) : '',
            status: completed ? 'completed' : input.status || 'active',
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'users', uid, 'tasks', id), {
            ownerId: uid,
            goalId: input.goalId,
            sprintId: input.sprintId,
            title,
            note: clampStr(input.note || '', VALIDATION.maxDesc),
            kind: input.kind,
            targetValue,
            currentValue,
            unitLabel: clampStr(input.unitLabel || '', VALIDATION.maxUnitLabel),
            difficulty: input.difficulty,
            xp,
            dueDate,
            completed: isComplete,
            completedDate: isComplete ? todayDateKey() : '',
            status: isComplete ? 'completed' : 'active',
            isSample: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        pushToast(t.savedToast);
        return id;
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/tasks/${id}`);
      }
    },
    [uid, tasks, pushToast, t]
  );

  const createRecurringTasks = useCallback(
    async (input: Omit<TaskInput, 'id' | 'dueDate'>, dueDates: string[]): Promise<number> => {
      if (!uid) return 0;
      const title = clampStr(input.title, 160);
      if (!title || !input.goalId || !input.sprintId || dueDates.length === 0) return 0;
      const safeDates = dueDates.filter((d) => isValidDateKey(d)).slice(0, 60);
      if (safeDates.length === 0) return 0;

      const targetValue =
        input.kind === 'check'
          ? 1
          : Math.max(1, Math.min(1_000_000_000, Number(input.targetValue) || 1));
      const xp = DIFFICULTY_XP[input.difficulty] || 20;
      const seriesId = safeDates.length > 1 ? generateDocId('ser') : '';

      try {
        const batch = writeBatch(db);
        safeDates.forEach((dk) => {
          batch.set(doc(db, 'users', uid, 'tasks', generateDocId('tsk')), {
            ownerId: uid,
            goalId: input.goalId,
            sprintId: input.sprintId,
            ...(seriesId ? { seriesId } : {}),
            title,
            note: clampStr(input.note || '', VALIDATION.maxDesc),
            kind: input.kind,
            targetValue,
            currentValue: 0,
            unitLabel: clampStr(input.unitLabel || '', VALIDATION.maxUnitLabel),
            difficulty: input.difficulty,
            xp,
            dueDate: dk,
            completed: false,
            completedDate: '',
            status: 'active',
            isSample: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
        pushToast(`${t.recurringCreatedToast} (${safeDates.length})`);
        return safeDates.length;
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/tasks`);
      }
    },
    [uid, pushToast, t]
  );

  const updateRecurringSeries = useCallback(
    async (seriesId: string, patch: RecurringSeriesPatch, onlyIncomplete = true): Promise<number> => {
      if (!uid || !seriesId) return 0;
      const targets = tasks.filter(
        (tk) => tk.seriesId === seriesId && (!onlyIncomplete || !tk.completed)
      );
      if (targets.length === 0) return 0;

      const title = clampStr(patch.title, 160);
      if (!title) return 0;
      const targetValue =
        patch.kind === 'check'
          ? 1
          : Math.max(1, Math.min(1_000_000_000, Number(patch.targetValue) || 1));
      const xp = DIFFICULTY_XP[patch.difficulty] || 20;

      try {
        const batch = writeBatch(db);
        targets.forEach((tk) => {
          const nextCur = patch.kind === 'check'
            ? (tk.completed ? 1 : 0)
            : Math.max(0, Math.min(targetValue, tk.currentValue));
          const nextDone = patch.kind === 'check' ? tk.completed : nextCur >= targetValue;
          batch.update(doc(db, 'users', uid, 'tasks', tk.id), {
            sprintId: patch.sprintId || tk.sprintId,
            title,
            note: clampStr(patch.note || '', VALIDATION.maxDesc),
            kind: patch.kind,
            targetValue,
            currentValue: nextCur,
            unitLabel: clampStr(patch.unitLabel || '', VALIDATION.maxUnitLabel),
            difficulty: patch.difficulty,
            xp,
            dueDate: tk.dueDate,
            completed: nextDone,
            completedDate: nextDone ? (tk.completedDate || todayDateKey()) : '',
            status: nextDone ? 'completed' : 'active',
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
        pushToast(`${t.seriesUpdatedToast} (${targets.length})`);
        return targets.length;
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/tasks`);
      }
    },
    [uid, tasks, pushToast, t]
  );

  const deleteRecurringSeries = useCallback(
    async (seriesId: string, onlyIncomplete = true): Promise<number> => {
      if (!uid || !seriesId) return 0;
      const targets = tasks.filter(
        (tk) => tk.seriesId === seriesId && (!onlyIncomplete || !tk.completed)
      );
      if (targets.length === 0) return 0;

      try {
        const batch = writeBatch(db);
        targets.forEach((tk) => batch.delete(doc(db, 'users', uid, 'tasks', tk.id)));
        await batch.commit();
        pushToast(`${t.seriesDeletedToast} (${targets.length})`, 'info');
        return targets.length;
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/tasks`);
      }
    },
    [uid, tasks, pushToast, t]
  );

  const postponeTaskToTomorrow = useCallback(
    async (task: TaskItem) => {
      if (!uid) return;
      const prevDue = task.dueDate;
      const tomorrow = addDays(todayDateKey(), 1);
      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
          dueDate: tomorrow,
          updatedAt: serverTimestamp(),
        });
        pushUndo(t.postponedToast, async () => {
          await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
            dueDate: prevDue,
            updatedAt: serverTimestamp(),
          });
        });
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/tasks/${task.id}`);
      }
    },
    [uid, pushUndo, pushToast, t]
  );

  const moveOverdueToToday = useCallback(
    async (overdueTasks: TaskItem[]) => {
      if (!uid || overdueTasks.length === 0) return;
      const today = todayDateKey();
      const snapshots = overdueTasks.map((tk) => ({ id: tk.id, prevDue: tk.dueDate }));
      try {
        const batch = writeBatch(db);
        snapshots.forEach((s) => {
          batch.update(doc(db, 'users', uid, 'tasks', s.id), {
            dueDate: today,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
        pushUndo(t.movedToTodayToast, async () => {
          const restoreBatch = writeBatch(db);
          snapshots.forEach((s) => {
            restoreBatch.update(doc(db, 'users', uid, 'tasks', s.id), {
              dueDate: s.prevDue,
              updatedAt: serverTimestamp(),
            });
          });
          await restoreBatch.commit();
        });
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/tasks`);
      }
    },
    [uid, pushUndo, pushToast, t]
  );

  const duplicateTask = useCallback(
    async (task: TaskItem): Promise<string | null> => {
      if (!uid) return null;
      const newId = generateDocId('tsk');
      const copyTitle = clampStr(`${task.title} ${t.copySuffix}`, 160);
      try {
        await setDoc(doc(db, 'users', uid, 'tasks', newId), {
          ownerId: uid,
          goalId: task.goalId,
          sprintId: task.sprintId,
          title: copyTitle,
          note: clampStr(task.note || '', VALIDATION.maxDesc),
          kind: task.kind,
          targetValue: Math.max(1, task.targetValue || 1),
          currentValue: 0,
          unitLabel: clampStr(task.unitLabel || '', VALIDATION.maxUnitLabel),
          difficulty: task.difficulty,
          xp: task.xp || DIFFICULTY_XP[task.difficulty] || 20,
          dueDate: isValidDateKey(task.dueDate) ? task.dueDate : todayDateKey(),
          completed: false,
          completedDate: '',
          status: 'active',
          isSample: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        pushToast(t.copiedToast);
        return newId;
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}/tasks/${newId}`);
      }
    },
    [uid, pushToast, t]
  );

  const duplicateSprint = useCallback(
    async (sprint: Sprint): Promise<string | null> => {
      if (!uid) return null;
      const newSprintId = generateDocId('spr');
      const copyTitle = clampStr(`${sprint.title} ${t.copySuffix}`, VALIDATION.maxTitle);
      const siblingCount = sprints.filter((s) => s.goalId === sprint.goalId).length;
      const sprintTasks = tasks.filter((tk) => tk.sprintId === sprint.id && tk.status !== 'archived');

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid, 'sprints', newSprintId), {
          ownerId: uid,
          goalId: sprint.goalId,
          title: copyTitle,
          description: clampStr(sprint.description || '', VALIDATION.maxDesc),
          startDate: isValidDateKey(sprint.startDate) ? sprint.startDate : todayDateKey(),
          endDate: isValidDateKey(sprint.endDate) ? sprint.endDate : addDays(todayDateKey(), 14),
          order: siblingCount + 1,
          status: 'active',
          isSample: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        sprintTasks.forEach((tk) => {
          batch.set(doc(db, 'users', uid, 'tasks', generateDocId('tsk')), {
            ownerId: uid,
            goalId: sprint.goalId,
            sprintId: newSprintId,
            title: clampStr(tk.title, 160),
            note: clampStr(tk.note || '', VALIDATION.maxDesc),
            kind: tk.kind,
            targetValue: Math.max(1, tk.targetValue || 1),
            currentValue: 0,
            unitLabel: clampStr(tk.unitLabel || '', VALIDATION.maxUnitLabel),
            difficulty: tk.difficulty,
            xp: tk.xp || DIFFICULTY_XP[tk.difficulty] || 20,
            dueDate: isValidDateKey(tk.dueDate) ? tk.dueDate : todayDateKey(),
            completed: false,
            completedDate: '',
            status: 'active',
            isSample: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });

        await batch.commit();
        pushToast(t.copiedToast);
        return newSprintId;
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/sprints/${newSprintId}`);
      }
    },
    [uid, sprints, tasks, pushToast, t]
  );

  const duplicateGoal = useCallback(
    async (goal: Goal): Promise<string | null> => {
      if (!uid) return null;
      const newGoalId = generateDocId('goal');
      const copyTitle = clampStr(`${goal.title} ${t.copySuffix}`, VALIDATION.maxTitle);
      const goalSprints = sprints.filter((s) => s.goalId === goal.id && s.status !== 'archived');

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid, 'goals', newGoalId), {
          ownerId: uid,
          title: copyTitle,
          description: clampStr(goal.description || '', VALIDATION.maxGoalDesc),
          horizon: goal.horizon,
          startDate: isValidDateKey(goal.startDate) ? goal.startDate : todayDateKey(),
          endDate: isValidDateKey(goal.endDate) ? goal.endDate : addDays(todayDateKey(), 30),
          categoryIds: goal.categoryIds.length ? goal.categoryIds.slice(0, 10) : ['personal'],
          manualProgress: 0,
          progressMode: 'auto',
          status: 'active',
          isSample: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        goalSprints.forEach((sp, idx) => {
          const newSprintId = generateDocId('spr');
          batch.set(doc(db, 'users', uid, 'sprints', newSprintId), {
            ownerId: uid,
            goalId: newGoalId,
            title: clampStr(sp.title, VALIDATION.maxTitle),
            description: clampStr(sp.description || '', VALIDATION.maxDesc),
            startDate: isValidDateKey(sp.startDate) ? sp.startDate : todayDateKey(),
            endDate: isValidDateKey(sp.endDate) ? sp.endDate : addDays(todayDateKey(), 14),
            order: idx + 1,
            status: 'active',
            isSample: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          tasks
            .filter((tk) => tk.sprintId === sp.id && tk.status !== 'archived')
            .forEach((tk) => {
              batch.set(doc(db, 'users', uid, 'tasks', generateDocId('tsk')), {
                ownerId: uid,
                goalId: newGoalId,
                sprintId: newSprintId,
                title: clampStr(tk.title, 160),
                note: clampStr(tk.note || '', VALIDATION.maxDesc),
                kind: tk.kind,
                targetValue: Math.max(1, tk.targetValue || 1),
                currentValue: 0,
                unitLabel: clampStr(tk.unitLabel || '', VALIDATION.maxUnitLabel),
                difficulty: tk.difficulty,
                xp: tk.xp || DIFFICULTY_XP[tk.difficulty] || 20,
                dueDate: isValidDateKey(tk.dueDate) ? tk.dueDate : todayDateKey(),
                completed: false,
                completedDate: '',
                status: 'active',
                isSample: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            });
        });

        await batch.commit();
        pushToast(t.copiedToast);
        return newGoalId;
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/goals/${newGoalId}`);
      }
    },
    [uid, sprints, tasks, pushToast, t]
  );

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (!uid) return;
      const snapshot = tasks.find((tk) => tk.id === taskId);
      try {
        await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
        if (snapshot) {
          pushUndo(t.deletedToast, async () => {
            await setDoc(doc(db, 'users', uid, 'tasks', taskId), {
              ownerId: uid,
              goalId: snapshot.goalId,
              sprintId: snapshot.sprintId,
              ...(snapshot.seriesId ? { seriesId: snapshot.seriesId } : {}),
              title: clampStr(snapshot.title, 160),
              note: clampStr(snapshot.note || '', VALIDATION.maxDesc),
              kind: snapshot.kind,
              targetValue: Math.max(1, snapshot.targetValue || 1),
              currentValue: Math.max(0, snapshot.currentValue || 0),
              unitLabel: clampStr(snapshot.unitLabel || '', VALIDATION.maxUnitLabel),
              difficulty: snapshot.difficulty,
              xp: snapshot.xp || DIFFICULTY_XP[snapshot.difficulty] || 20,
              dueDate: isValidDateKey(snapshot.dueDate) ? snapshot.dueDate : todayDateKey(),
              completed: snapshot.completed,
              completedDate: snapshot.completedDate || '',
              status: snapshot.status || 'active',
              isSample: Boolean(snapshot.isSample),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          });
        } else {
          pushToast(t.deletedToast, 'info');
        }
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/tasks/${taskId}`);
      }
    },
    [uid, tasks, pushUndo, pushToast, t]
  );

  const applyTaskCompletionUpdate = useCallback(
    async (task: TaskItem, nextCompleted: boolean, nextValue: number) => {
      if (!uid) return;
      const wasCompleted = task.completed;
      const prevCompletedDate = task.completedDate || '';
      const prevValue = task.currentValue;
      const prevStatus: EntityStatus = task.status || 'active';
      const today = todayDateKey();
      const clampedValue = Math.max(0, Math.min(task.targetValue, nextValue));

      // Evaluate sprint & goal completion before and after
      const prevSprintComplete = getSprintProgressPct(task.sprintId, tasks).isComplete;
      const simulatedTasks = tasks.map((tk) =>
        tk.id === task.id
          ? {
              ...tk,
              completed: nextCompleted,
              currentValue: clampedValue,
              completedDate: nextCompleted ? today : '',
              status: (nextCompleted ? 'completed' : 'active') as EntityStatus,
            }
          : tk
      );
      const nextSprintComplete = getSprintProgressPct(task.sprintId, simulatedTasks).isComplete;

      const goalObj = goals.find((g) => g.id === task.goalId);
      const prevGoalComplete = goalObj ? getGoalTreeProgress(goalObj, sprints, tasks).isComplete : false;
      const nextGoalComplete = goalObj ? getGoalTreeProgress(goalObj, sprints, simulatedTasks).isComplete : false;

      try {
        await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
          completed: nextCompleted,
          completedDate: nextCompleted ? today : '',
          currentValue: clampedValue,
          status: nextCompleted ? 'completed' : 'active',
          updatedAt: serverTimestamp(),
        });

        // Auto-sync sprint status if all tasks finished / reopened
        if (!prevSprintComplete && nextSprintComplete) {
          await updateDoc(doc(db, 'users', uid, 'sprints', task.sprintId), {
            status: 'completed',
            updatedAt: serverTimestamp(),
          });
        } else if (prevSprintComplete && !nextSprintComplete) {
          await updateDoc(doc(db, 'users', uid, 'sprints', task.sprintId), {
            status: 'active',
            updatedAt: serverTimestamp(),
          });
        }

        // Push Undo action for every completion/value change
        const undoLabel = nextCompleted && !wasCompleted
          ? `${task.title} ✓`
          : t.savedToast;
        pushUndo(undoLabel, async () => {
          await updateDoc(doc(db, 'users', uid, 'tasks', task.id), {
            completed: wasCompleted,
            completedDate: prevCompletedDate,
            currentValue: prevValue,
            status: prevStatus,
            updatedAt: serverTimestamp(),
          });
          if (prevSprintComplete !== nextSprintComplete) {
            await updateDoc(doc(db, 'users', uid, 'sprints', task.sprintId), {
              status: prevSprintComplete ? 'completed' : 'active',
              updatedAt: serverTimestamp(),
            });
          }
        });

        // Trigger joyful gamification celebrations!
        if (!wasCompleted && nextCompleted) {
          if (goalObj && !prevGoalComplete && nextGoalComplete) {
            triggerCelebration(task.xp + SPRINT_BONUS_XP + GOAL_BONUS_XP, t.goalCompletedToast, 'goal');
          } else if (!prevSprintComplete && nextSprintComplete) {
            triggerCelebration(task.xp + SPRINT_BONUS_XP, t.sprintCompletedToast, 'sprint');
          } else {
            triggerCelebration(task.xp, `+${task.xp} XP`, 'task');
          }
        }
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/tasks/${task.id}`);
      }
    },
    [uid, tasks, sprints, goals, triggerCelebration, pushUndo, pushToast, t]
  );

  const toggleTask = useCallback(
    async (task: TaskItem) => {
      const next = !task.completed;
      await applyTaskCompletionUpdate(task, next, next ? task.targetValue : 0);
    },
    [applyTaskCompletionUpdate]
  );

  const bumpTask = useCallback(
    async (task: TaskItem, delta: number) => {
      const nextVal = Math.max(0, Math.min(task.targetValue, task.currentValue + delta));
      const nextDone = nextVal >= task.targetValue;
      await applyTaskCompletionUpdate(task, nextDone, nextVal);
    },
    [applyTaskCompletionUpdate]
  );

  const setTaskValue = useCallback(
    async (task: TaskItem, nextValue: number) => {
      const clamped = Math.max(0, Math.min(task.targetValue, nextValue));
      const nextDone = clamped >= task.targetValue;
      await applyTaskCompletionUpdate(task, nextDone, clamped);
    },
    [applyTaskCompletionUpdate]
  );

  const loadSampleGoalTree = useCallback(async () => {
    if (!uid) return;
    const today = todayDateKey();
    const batch = writeBatch(db);

    const g1Id = generateDocId('goal');
    const s1Id = generateDocId('spr');
    const s2Id = generateDocId('spr');

    batch.set(doc(db, 'users', uid, 'goals', g1Id), {
      ownerId: uid,
      title: lang === 'fa' ? 'پس‌انداز و نظم مالی' : 'Financial Order & Savings',
      description: lang === 'fa' ? 'کنترل مخارج و ذخیره اضطراری در ۲ اسپرینت کوتاه' : 'Build emergency savings across 2 focused sprints',
      horizon: 'quarterly',
      startDate: addDays(today, -7),
      endDate: addDays(today, 45),
      categoryIds: ['financial'],
      manualProgress: 0,
      progressMode: 'auto',
      status: 'active',
      isSample: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', uid, 'sprints', s1Id), {
      ownerId: uid,
      goalId: g1Id,
      title: lang === 'fa' ? 'اسپرینت ۱: شروع و بودجه‌بندی' : 'Sprint 1: Budget Setup',
      description: '',
      startDate: addDays(today, -7),
      endDate: addDays(today, 7),
      order: 1,
      status: 'active',
      isSample: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'users', uid, 'sprints', s2Id), {
      ownerId: uid,
      goalId: g1Id,
      title: lang === 'fa' ? 'اسپرینت ۲: رشد پس‌انداز' : 'Sprint 2: Grow Savings',
      description: '',
      startDate: addDays(today, 8),
      endDate: addDays(today, 30),
      order: 2,
      status: 'active',
      isSample: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const sampleTasks = [
      {
        goalId: g1Id, sprintId: s1Id,
        title: lang === 'fa' ? 'فهرست کردن هزینه‌های ثابت ماهانه' : 'List fixed monthly expenses',
        kind: 'check' as const, targetValue: 1, currentValue: 1, unitLabel: '',
        difficulty: 'easy' as const, dueDate: addDays(today, -1), completed: true, completedDate: addDays(today, -1),
      },
      {
        goalId: g1Id, sprintId: s1Id,
        title: lang === 'fa' ? 'ثبت مخارج روزانه هفته' : 'Log daily expenses for 1 week',
        kind: 'progress' as const, targetValue: 7, currentValue: 4, unitLabel: lang === 'fa' ? 'روز' : 'days',
        difficulty: 'medium' as const, dueDate: today, completed: false, completedDate: '',
      },
      {
        goalId: g1Id, sprintId: s1Id,
        title: lang === 'fa' ? 'لغو اشتراک‌های غیرضروری' : 'Cancel unused subscriptions',
        kind: 'check' as const, targetValue: 1, currentValue: 0, unitLabel: '',
        difficulty: 'easy' as const, dueDate: today, completed: false, completedDate: '',
      },
      {
        goalId: g1Id, sprintId: s2Id,
        title: lang === 'fa' ? 'انتقال مبلغ پس‌انداز هدف' : 'Transfer savings milestone',
        kind: 'progress' as const, targetValue: 10, currentValue: 0, unitLabel: lang === 'fa' ? 'میلیون' : 'M',
        difficulty: 'hard' as const, dueDate: addDays(today, 14), completed: false, completedDate: '',
      },
    ];

    for (const st of sampleTasks) {
      batch.set(doc(db, 'users', uid, 'tasks', generateDocId('tsk')), {
        ownerId: uid,
        ...st,
        note: '',
        xp: DIFFICULTY_XP[st.difficulty],
        status: st.completed ? 'completed' : 'active',
        isSample: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      pushToast(t.sampleLoadedToast);
    } catch (err) {
      pushToast(t.errorToast, 'error');
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/tasks`);
    }
  }, [uid, lang, pushToast, t]);

  const convertLegacyTarget = useCallback(
    async (target: TargetItem) => {
      if (!uid) return;
      const goalId = await createGoalSimple({
        title: target.title,
        description: target.description,
        categoryIds: target.categoryIds.length ? target.categoryIds : ['personal'],
        startDate: target.startDate,
        endDate: target.endDate,
      });
      if (!goalId) return;
      const sprintId = generateDocId('spr');
      const taskId = generateDocId('tsk');
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid, 'sprints', sprintId), {
          ownerId: uid,
          goalId,
          title: lang === 'fa' ? 'اسپرینت ۱: اجرا' : 'Sprint 1: Execute',
          description: '',
          startDate: target.startDate,
          endDate: target.endDate,
          order: 1,
          status: 'active',
          isSample: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const tgtVal = Math.max(1, target.targetValue || 1);
        const curVal = Math.max(0, Math.min(tgtVal, target.currentValue || 0));
        const done = curVal >= tgtVal;
        batch.set(doc(db, 'users', uid, 'tasks', taskId), {
          ownerId: uid,
          goalId,
          sprintId,
          title: target.title,
          note: target.description || '',
          kind: tgtVal > 1 ? 'progress' : 'check',
          targetValue: tgtVal,
          currentValue: curVal,
          unitLabel: target.unitLabel || '',
          difficulty: 'medium',
          xp: DIFFICULTY_XP.medium,
          dueDate: target.endDate || todayDateKey(),
          completed: done,
          completedDate: done ? todayDateKey() : '',
          status: done ? 'completed' : 'active',
          isSample: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        await deleteTarget(target.id);
        pushToast(t.convertedToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/tasks/${taskId}`);
      }
    },
    [uid, lang, createGoalSimple, deleteTarget, pushToast, t]
  );

  const convertLegacyKpi = useCallback(
    async (kpi: KPI) => {
      if (!uid) return;
      const goalId = await createGoalSimple({
        title: kpi.title,
        description: kpi.description,
        categoryIds: kpi.categoryIds.length ? kpi.categoryIds : ['personal'],
        startDate: kpi.startDate,
        endDate: kpi.endDate,
      });
      if (!goalId) return;
      const sprintId = generateDocId('spr');
      const taskId = generateDocId('tsk');
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', uid, 'sprints', sprintId), {
          ownerId: uid,
          goalId,
          title: lang === 'fa' ? 'اسپرینت ۱: رسیدن به هدف' : 'Sprint 1: Reach Target',
          description: '',
          startDate: kpi.startDate,
          endDate: kpi.endDate,
          order: 1,
          status: 'active',
          isSample: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const tgtVal = Math.max(1, Math.abs(kpi.targetValue) || 1);
        const curVal = Math.max(0, Math.min(tgtVal, Math.abs(kpi.currentValue) || 0));
        const done = curVal >= tgtVal;
        batch.set(doc(db, 'users', uid, 'tasks', taskId), {
          ownerId: uid,
          goalId,
          sprintId,
          title: kpi.title,
          note: kpi.description || '',
          kind: 'progress',
          targetValue: tgtVal,
          currentValue: curVal,
          unitLabel: kpi.unitLabel || '',
          difficulty: 'hard',
          xp: DIFFICULTY_XP.hard,
          dueDate: kpi.endDate || todayDateKey(),
          completed: done,
          completedDate: done ? todayDateKey() : '',
          status: done ? 'completed' : 'active',
          isSample: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        await deleteKpi(kpi.id);
        pushToast(t.convertedToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/tasks/${taskId}`);
      }
    },
    [uid, lang, createGoalSimple, deleteKpi, pushToast, t]
  );

  return (
    <GoalTreeContext.Provider
      value={{
        sprints,
        tasks,
        treeLoading,
        stats,
        celebration,
        undoState,
        dismissCelebration,
        dismissUndo,
        triggerUndo,
        createGoalSimple,
        saveSprint,
        deleteSprint,
        archiveSprint,
        restoreSprint,
        archiveGoal,
        restoreGoal,
        deleteGoalTree,
        saveTask,
        createRecurringTasks,
        updateRecurringSeries,
        deleteRecurringSeries,
        postponeTaskToTomorrow,
        moveOverdueToToday,
        duplicateTask,
        duplicateSprint,
        duplicateGoal,
        deleteTask,
        toggleTask,
        bumpTask,
        setTaskValue,
        loadSampleGoalTree,
        convertLegacyTarget,
        convertLegacyKpi,
      }}
    >
      {children}
    </GoalTreeContext.Provider>
  );
};

export function useGoalTree() {
  const ctx = useContext(GoalTreeContext);
  if (!ctx) throw new Error('useGoalTree must be used within GoalTreeProvider');
  return ctx;
}
