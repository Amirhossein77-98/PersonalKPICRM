import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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

interface GoalTreeContextValue {
  sprints: Sprint[];
  tasks: TaskItem[];
  treeLoading: boolean;
  stats: GamificationStats;
  celebration: CelebrationEvent | null;
  dismissCelebration: () => void;
  createGoalSimple: (input: SimpleGoalInput) => Promise<string | null>;
  saveSprint: (input: SprintInput) => Promise<string | null>;
  deleteSprint: (sprintId: string) => Promise<void>;
  saveTask: (input: TaskInput) => Promise<string | null>;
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

  const deleteTask = useCallback(
    async (taskId: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
        pushToast(t.deletedToast, 'info');
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/tasks/${taskId}`);
      }
    },
    [uid, pushToast, t]
  );

  const applyTaskCompletionUpdate = useCallback(
    async (task: TaskItem, nextCompleted: boolean, nextValue: number) => {
      if (!uid) return;
      const wasCompleted = task.completed;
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
    [uid, tasks, sprints, goals, triggerCelebration, pushToast, t]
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
        dismissCelebration,
        createGoalSimple,
        saveSprint,
        deleteSprint,
        saveTask,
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
