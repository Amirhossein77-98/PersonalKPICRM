import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { calculateStreak } from '../lib/analytics';
import { todayDateKey } from '../lib/calendar';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { DEFAULT_CATEGORIES } from '../lib/i18n';
import { buildSampleWorkspace } from '../lib/seedData';
import type {
  Category,
  CheckIn,
  EntityKind,
  EntityLink,
  Goal,
  KPI,
  Language,
  LinkRelation,
  SnapshotPoint,
  TargetItem,
  ThemeMode,
} from '../lib/types';
import { clampNumber, clampStr, generateDocId, isValidDateKey, VALIDATION } from '../lib/validation';
import { useAuth } from './useAuth';
import { usePreferences } from './usePreferences';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'success' | 'info' | 'error';
}

export interface GoalInput {
  id?: string;
  title: string;
  description: string;
  horizon: Goal['horizon'];
  startDate: string;
  endDate: string;
  categoryIds: string[];
  manualProgress: number;
  progressMode: Goal['progressMode'];
  status: Goal['status'];
}

export interface TargetInput {
  id?: string;
  title: string;
  description: string;
  recurrence: TargetItem['recurrence'];
  targetValue: number;
  currentValue: number;
  unitType: TargetItem['unitType'];
  unitLabel: string;
  startDate: string;
  endDate: string;
  categoryIds: string[];
  status: TargetItem['status'];
  linkedGoalIds?: string[];
}

export interface KpiInput {
  id?: string;
  title: string;
  description: string;
  unitType: KPI['unitType'];
  unitLabel: string;
  direction: KPI['direction'];
  startValue: number;
  currentValue: number;
  targetValue: number;
  startDate: string;
  endDate: string;
  cadence: KPI['cadence'];
  categoryIds: string[];
  status: KPI['status'];
  linkedGoalIds?: string[];
}

export interface CategoryInput {
  id?: string;
  nameFa: string;
  nameEn: string;
  color: string;
  icon: string;
}

export interface LinkInput {
  sourceType: EntityKind;
  sourceId: string;
  targetType: EntityKind;
  targetId: string;
  weight: number;
  relation: LinkRelation;
}

interface WorkspaceContextValue {
  loading: boolean;
  loadError: string | null;
  retrySync: () => void;
  hasSampleData: boolean;
  categories: Category[];
  customCategories: Category[];
  goals: Goal[];
  targets: TargetItem[];
  kpis: KPI[];
  checkins: CheckIn[];
  links: EntityLink[];
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (text: string, tone?: ToastMessage['tone']) => void;
  savePreferencesRemote: (patch: { lang?: Language; theme?: ThemeMode; defaultCurrency?: string }) => Promise<void>;
  saveGoal: (input: GoalInput) => Promise<void>;
  deleteGoal: (id: string) => Promise<void>;
  saveTarget: (input: TargetInput) => Promise<void>;
  deleteTarget: (id: string) => Promise<void>;
  toggleTargetDate: (targetId: string, dateKey: string) => Promise<void>;
  saveKpi: (input: KpiInput) => Promise<void>;
  deleteKpi: (id: string) => Promise<void>;
  logKpiCheckIn: (kpiId: string, newValue: number, dateKey: string, note: string) => Promise<void>;
  logTargetCheckIn: (targetId: string, newValue: number, dateKey: string, note: string) => Promise<void>;
  deleteCheckIn: (id: string) => Promise<void>;
  saveCategory: (input: CategoryInput) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  saveLink: (input: LinkInput) => Promise<void>;
  deleteLink: (id: string) => Promise<void>;
  loadSampleData: () => Promise<void>;
  clearSampleData: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, authReady } = useAuth();
  const { lang, theme, defaultCurrency, t, setLang, setTheme, setDefaultCurrency } = usePreferences();
  const uid = user?.uid ?? null;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncNonce, setSyncNonce] = useState(0);
  const [profileReady, setProfileReady] = useState(false);
  const [customCategories, setCustomCategories] = useState<Category[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [targets, setTargets] = useState<TargetItem[]>([]);
  const [kpis, setKpis] = useState<KPI[]>([]);
  const [checkins, setCheckins] = useState<CheckIn[]>([]);
  const [links, setLinks] = useState<EntityLink[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const retrySync = useCallback(() => {
    setLoadError(null);
    setLoading(true);
    setProfileReady(false);
    setSyncNonce((n) => n + 1);
  }, []);

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'success') => {
    const id = generateDocId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Ensure user profile doc exists once upon login
  useEffect(() => {
    if (!authReady || !uid) {
      setProfileReady(false);
      setCustomCategories([]);
      setGoals([]);
      setTargets([]);
      setKpis([]);
      setCheckins([]);
      setLinks([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const ensureProfile = async () => {
      const profileRef = doc(db, 'users', uid);
      try {
        const snap = await getDoc(profileRef);
        if (cancelled) return;
        if (!snap.exists()) {
          await setDoc(profileRef, {
            ownerId: uid,
            lang,
            theme,
            defaultCurrency: clampStr(defaultCurrency, VALIDATION.maxCurrency) || 'USD',
            seededSample: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = snap.data();
          if (data.lang === 'fa' || data.lang === 'en') setLang(data.lang);
          if (data.theme === 'light' || data.theme === 'dark') setTheme(data.theme);
          if (typeof data.defaultCurrency === 'string' && data.defaultCurrency.trim()) {
            setDefaultCurrency(data.defaultCurrency);
          }
        }
        setProfileReady(true);
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err);
          console.error('Firestore Profile Error:', msg);
          setLoadError(msg);
          setLoading(false);
        }
      }
    };

    setLoadError(null);
    setLoading(true);
    void ensureProfile();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, syncNonce]); // Run per signed-in uid or explicit retry

  // Live bounded subscriptions scoped strictly to users/{uid}/* with explicit ownerId filter
  // Sorting is done client-side to avoid missing composite index errors.
  useEffect(() => {
    if (!authReady || !uid || !profileReady) return;

    const loadedSet = new Set<string>();
    const markLoaded = (name: string) => {
      loadedSet.add(name);
      if (loadedSet.size >= 6) setLoading(false);
    };

    const onSubError = (name: string, path: string) => (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`Firestore LIST Error (${path}):`, msg);
      setLoadError(msg);
      markLoaded(name);
    };

    const catsPath = `users/${uid}/categories`;
    const unsubCats = onSnapshot(
      query(collection(db, catsPath), where('ownerId', '==', uid), limit(40)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }))
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setCustomCategories(list);
        markLoaded('categories');
      },
      onSubError('categories', catsPath)
    );

    const goalsPath = `users/${uid}/goals`;
    const unsubGoals = onSnapshot(
      query(collection(db, goalsPath), where('ownerId', '==', uid), limit(80)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Goal, 'id'>) }))
          .sort((a, b) => a.endDate.localeCompare(b.endDate));
        setGoals(list);
        markLoaded('goals');
      },
      onSubError('goals', goalsPath)
    );

    const targetsPath = `users/${uid}/targets`;
    const unsubTargets = onSnapshot(
      query(collection(db, targetsPath), where('ownerId', '==', uid), limit(80)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<TargetItem, 'id'>) }))
          .sort((a, b) => a.endDate.localeCompare(b.endDate));
        setTargets(list);
        markLoaded('targets');
      },
      onSubError('targets', targetsPath)
    );

    const kpisPath = `users/${uid}/kpis`;
    const unsubKpis = onSnapshot(
      query(collection(db, kpisPath), where('ownerId', '==', uid), limit(80)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<KPI, 'id'>) }))
          .sort((a, b) => a.endDate.localeCompare(b.endDate));
        setKpis(list);
        markLoaded('kpis');
      },
      onSubError('kpis', kpisPath)
    );

    const checkinsPath = `users/${uid}/checkins`;
    const unsubCheckins = onSnapshot(
      query(collection(db, checkinsPath), where('ownerId', '==', uid), limit(120)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<CheckIn, 'id'>) }))
          .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
        setCheckins(list);
        markLoaded('checkins');
      },
      onSubError('checkins', checkinsPath)
    );

    const linksPath = `users/${uid}/links`;
    const unsubLinks = onSnapshot(
      query(collection(db, linksPath), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        setLinks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<EntityLink, 'id'>) })));
        markLoaded('links');
      },
      onSubError('links', linksPath)
    );

    // Safety fallback so UI never hangs indefinitely if a listener stalls
    const fallbackTimer = window.setTimeout(() => {
      setLoading(false);
    }, 6000);

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubCats();
      unsubGoals();
      unsubTargets();
      unsubKpis();
      unsubCheckins();
      unsubLinks();
    };
  }, [authReady, uid, profileReady, syncNonce]);

  const categories = useMemo(() => {
    const customIds = new Set(customCategories.map((c) => c.id));
    const defaults = DEFAULT_CATEGORIES.filter((d) => !customIds.has(d.id));
    return [...defaults, ...customCategories].sort((a, b) => a.sortOrder - b.sortOrder);
  }, [customCategories]);

  const hasSampleData = useMemo(
    () =>
      goals.some((g) => g.isSample) ||
      targets.some((ti) => ti.isSample) ||
      kpis.some((k) => k.isSample),
    [goals, targets, kpis]
  );

  const savePreferencesRemote = useCallback(
    async (patch: { lang?: Language; theme?: ThemeMode; defaultCurrency?: string }) => {
      if (!uid) return;
      const path = `users/${uid}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (patch.lang) payload.lang = patch.lang;
      if (patch.theme) payload.theme = patch.theme;
      if (patch.defaultCurrency !== undefined) {
        payload.defaultCurrency = clampStr(patch.defaultCurrency, VALIDATION.maxCurrency) || 'USD';
      }
      try {
        await updateDoc(doc(db, 'users', uid), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [uid]
  );

  const syncGoalLinks = useCallback(
    async (sourceType: EntityKind, sourceId: string, desiredGoalIds: string[]) => {
      if (!uid) return;
      const existing = links.filter(
        (l) => l.sourceType === sourceType && l.sourceId === sourceId && l.targetType === 'goal'
      );
      const desiredSet = new Set(desiredGoalIds);
      const batch = writeBatch(db);
      let mutated = false;

      for (const l of existing) {
        if (!desiredSet.has(l.targetId)) {
          batch.delete(doc(db, 'users', uid, 'links', l.id));
          mutated = true;
        }
      }
      const existingTargets = new Set(existing.map((l) => l.targetId));
      for (const gid of desiredGoalIds) {
        if (!existingTargets.has(gid) && gid !== sourceId) {
          const linkId = generateDocId('lnk');
          batch.set(doc(db, 'users', uid, 'links', linkId), {
            ownerId: uid,
            sourceType,
            sourceId,
            targetType: 'goal',
            targetId: gid,
            weight: 1,
            relation: 'supports',
            isSample: false,
            createdAt: serverTimestamp(),
          });
          mutated = true;
        }
      }
      if (mutated) {
        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/links`);
        }
      }
    },
    [uid, links]
  );

  const saveGoal = useCallback(
    async (input: GoalInput) => {
      if (!uid) return;
      const id = input.id || generateDocId('goal');
      const path = `users/${uid}/goals/${id}`;
      const cats = input.categoryIds.slice(0, VALIDATION.maxCategoriesPerItem);
      const start = isValidDateKey(input.startDate) ? input.startDate : todayDateKey();
      const end = isValidDateKey(input.endDate) && input.endDate >= start ? input.endDate : start;
      const base = {
        title: clampStr(input.title, VALIDATION.maxTitle),
        description: clampStr(input.description, VALIDATION.maxGoalDesc),
        horizon: input.horizon,
        startDate: start,
        endDate: end,
        categoryIds: cats.length ? cats : ['personal'],
        manualProgress: Math.max(0, Math.min(100, clampNumber(input.manualProgress, 0))),
        progressMode: input.progressMode,
        status: input.status,
      };
      try {
        if (input.id) {
          await updateDoc(doc(db, 'users', uid, 'goals', id), {
            ...base,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'users', uid, 'goals', id), {
            ownerId: uid,
            ...base,
            isSample: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        pushToast(t.savedToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [uid, pushToast, t]
  );

  const deleteGoal = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'users', uid, 'goals', id));
        links
          .filter(
            (l) =>
              (l.sourceType === 'goal' && l.sourceId === id) ||
              (l.targetType === 'goal' && l.targetId === id)
          )
          .forEach((l) => batch.delete(doc(db, 'users', uid, 'links', l.id)));
        await batch.commit();
        pushToast(t.deletedToast, 'info');
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/goals/${id}`);
      }
    },
    [uid, links, pushToast, t]
  );

  const saveTarget = useCallback(
    async (input: TargetInput) => {
      if (!uid) return;
      const id = input.id || generateDocId('tgt');
      const path = `users/${uid}/targets/${id}`;
      const cats = input.categoryIds.slice(0, VALIDATION.maxCategoriesPerItem);
      const start = isValidDateKey(input.startDate) ? input.startDate : todayDateKey();
      const end = isValidDateKey(input.endDate) && input.endDate >= start ? input.endDate : start;
      const base = {
        title: clampStr(input.title, VALIDATION.maxTitle),
        description: clampStr(input.description, VALIDATION.maxDesc),
        recurrence: input.recurrence,
        targetValue: Math.max(0.01, clampNumber(input.targetValue, 1)),
        currentValue: Math.max(0, clampNumber(input.currentValue, 0)),
        unitType: input.unitType,
        unitLabel: clampStr(input.unitLabel, VALIDATION.maxUnitLabel),
        startDate: start,
        endDate: end,
        categoryIds: cats.length ? cats : ['personal'],
        status: input.status,
      };
      try {
        if (input.id) {
          await updateDoc(doc(db, 'users', uid, 'targets', id), {
            ...base,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'users', uid, 'targets', id), {
            ownerId: uid,
            ...base,
            completedDates: [],
            streak: 0,
            isSample: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (input.linkedGoalIds) {
          await syncGoalLinks('target', id, input.linkedGoalIds);
        }
        pushToast(t.savedToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [uid, syncGoalLinks, pushToast, t]
  );

  const deleteTarget = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'users', uid, 'targets', id));
        links
          .filter(
            (l) =>
              (l.sourceType === 'target' && l.sourceId === id) ||
              (l.targetType === 'target' && l.targetId === id)
          )
          .forEach((l) => batch.delete(doc(db, 'users', uid, 'links', l.id)));
        await batch.commit();
        pushToast(t.deletedToast, 'info');
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/targets/${id}`);
      }
    },
    [uid, links, pushToast, t]
  );

  const toggleTargetDate = useCallback(
    async (targetId: string, dateKey: string) => {
      if (!uid || !isValidDateKey(dateKey)) return;
      const target = targets.find((ti) => ti.id === targetId);
      if (!target) return;
      const exists = target.completedDates.includes(dateKey);
      const nextDates = exists
        ? target.completedDates.filter((d) => d !== dateKey)
        : [...target.completedDates, dateKey].sort().slice(-VALIDATION.maxCompletedDates);
      const nextStreak = calculateStreak(nextDates, target.recurrence);
      const nextCurrent =
        target.recurrence === 'once'
          ? exists
            ? 0
            : target.targetValue
          : target.currentValue;
      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', uid, 'targets', targetId), {
          completedDates: nextDates,
          streak: nextStreak,
          currentValue: nextCurrent,
          status:
            target.recurrence === 'once' && !exists
              ? 'completed'
              : target.status === 'completed' && exists
                ? 'active'
                : target.status,
          updatedAt: serverTimestamp(),
        });
        if (!exists) {
          const cid = generateDocId('chk');
          batch.set(doc(db, 'users', uid, 'checkins', cid), {
            ownerId: uid,
            entityType: 'target',
            entityId: targetId,
            value: target.targetValue,
            delta: target.targetValue,
            dateKey,
            note: '',
            createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
        pushToast(exists ? t.savedToast : t.checkInToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/targets/${targetId}`);
      }
    },
    [uid, targets, pushToast, t]
  );

  const saveKpi = useCallback(
    async (input: KpiInput) => {
      if (!uid) return;
      const id = input.id || generateDocId('kpi');
      const path = `users/${uid}/kpis/${id}`;
      const cats = input.categoryIds.slice(0, VALIDATION.maxCategoriesPerItem);
      const start = isValidDateKey(input.startDate) ? input.startDate : todayDateKey();
      const end = isValidDateKey(input.endDate) && input.endDate >= start ? input.endDate : start;
      const sVal = clampNumber(input.startValue, 0);
      const cVal = clampNumber(input.currentValue, sVal);
      const tVal = clampNumber(input.targetValue, sVal + 1);
      const existingKpi = input.id ? kpis.find((k) => k.id === input.id) : undefined;
      const base = {
        title: clampStr(input.title, VALIDATION.maxTitle),
        description: clampStr(input.description, VALIDATION.maxDesc),
        unitType: input.unitType,
        unitLabel: clampStr(input.unitLabel, VALIDATION.maxUnitLabel),
        direction: input.direction,
        startValue: sVal,
        currentValue: cVal,
        targetValue: tVal,
        startDate: start,
        endDate: end,
        cadence: input.cadence,
        categoryIds: cats.length ? cats : ['financial'],
        status: input.status,
      };
      try {
        if (input.id && existingKpi) {
          await updateDoc(doc(db, 'users', uid, 'kpis', id), {
            ...base,
            updatedAt: serverTimestamp(),
          });
        } else {
          const initialSnaps: SnapshotPoint[] = [
            { dateKey: start, value: sVal },
          ];
          const today = todayDateKey();
          if (today >= start) {
            initialSnaps.push({ dateKey: today <= end ? today : end, value: cVal });
          }
          await setDoc(doc(db, 'users', uid, 'kpis', id), {
            ownerId: uid,
            ...base,
            recentSnapshots: initialSnaps.slice(-VALIDATION.maxSnapshots),
            isSample: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (input.linkedGoalIds) {
          await syncGoalLinks('kpi', id, input.linkedGoalIds);
        }
        pushToast(t.savedToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [uid, kpis, syncGoalLinks, pushToast, t]
  );

  const deleteKpi = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'users', uid, 'kpis', id));
        links
          .filter(
            (l) =>
              (l.sourceType === 'kpi' && l.sourceId === id) ||
              (l.targetType === 'kpi' && l.targetId === id)
          )
          .forEach((l) => batch.delete(doc(db, 'users', uid, 'links', l.id)));
        await batch.commit();
        pushToast(t.deletedToast, 'info');
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/kpis/${id}`);
      }
    },
    [uid, links, pushToast, t]
  );

  const logKpiCheckIn = useCallback(
    async (kpiId: string, newValue: number, dateKey: string, note: string) => {
      if (!uid) return;
      const kpi = kpis.find((k) => k.id === kpiId);
      if (!kpi) return;
      const cleanVal = clampNumber(newValue, kpi.currentValue);
      const dk = isValidDateKey(dateKey) ? dateKey : todayDateKey();
      const delta = Math.round((cleanVal - kpi.currentValue) * 100) / 100;

      const mergedSnaps = [...(kpi.recentSnapshots || [])].filter((s) => s.dateKey !== dk);
      mergedSnaps.push({ dateKey: dk, value: cleanVal });
      mergedSnaps.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
      const nextSnaps = mergedSnaps.slice(-VALIDATION.maxSnapshots);

      const isComplete =
        kpi.direction === 'increase' ? cleanVal >= kpi.targetValue : cleanVal <= kpi.targetValue;

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', uid, 'kpis', kpiId), {
          currentValue: cleanVal,
          recentSnapshots: nextSnaps,
          status: isComplete ? 'completed' : kpi.status === 'completed' ? 'active' : kpi.status,
          updatedAt: serverTimestamp(),
        });
        const cid = generateDocId('chk');
        batch.set(doc(db, 'users', uid, 'checkins', cid), {
          ownerId: uid,
          entityType: 'kpi',
          entityId: kpiId,
          value: cleanVal,
          delta,
          dateKey: dk,
          note: clampStr(note, VALIDATION.maxNote),
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        pushToast(t.checkInToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/kpis/${kpiId}`);
      }
    },
    [uid, kpis, pushToast, t]
  );

  const logTargetCheckIn = useCallback(
    async (targetId: string, newValue: number, dateKey: string, note: string) => {
      if (!uid) return;
      const target = targets.find((ti) => ti.id === targetId);
      if (!target) return;
      const cleanVal = Math.max(0, clampNumber(newValue, target.currentValue));
      const dk = isValidDateKey(dateKey) ? dateKey : todayDateKey();
      const delta = Math.round((cleanVal - target.currentValue) * 100) / 100;
      const hitGoal = cleanVal >= target.targetValue;
      const nextDates = hitGoal && !target.completedDates.includes(dk)
        ? [...target.completedDates, dk].sort().slice(-VALIDATION.maxCompletedDates)
        : target.completedDates;
      const nextStreak = calculateStreak(nextDates, target.recurrence);

      try {
        const batch = writeBatch(db);
        batch.update(doc(db, 'users', uid, 'targets', targetId), {
          currentValue: cleanVal,
          completedDates: nextDates,
          streak: nextStreak,
          status: target.recurrence === 'once' && hitGoal ? 'completed' : target.status,
          updatedAt: serverTimestamp(),
        });
        const cid = generateDocId('chk');
        batch.set(doc(db, 'users', uid, 'checkins', cid), {
          ownerId: uid,
          entityType: 'target',
          entityId: targetId,
          value: cleanVal,
          delta,
          dateKey: dk,
          note: clampStr(note, VALIDATION.maxNote),
          createdAt: serverTimestamp(),
        });
        await batch.commit();
        pushToast(t.checkInToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/targets/${targetId}`);
      }
    },
    [uid, targets, pushToast, t]
  );

  const deleteCheckIn = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'checkins', id));
        pushToast(t.deletedToast, 'info');
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/checkins/${id}`);
      }
    },
    [uid, pushToast, t]
  );

  const saveCategory = useCallback(
    async (input: CategoryInput) => {
      if (!uid) return;
      const id = input.id || generateDocId('cat');
      const color = VALIDATION.colorPattern.test(input.color) ? input.color : '#0E7490';
      const base = {
        nameFa: clampStr(input.nameFa || input.nameEn, VALIDATION.maxCatName),
        nameEn: clampStr(input.nameEn || input.nameFa, VALIDATION.maxCatName),
        color,
        icon: clampStr(input.icon, VALIDATION.maxIconName) || 'Target',
        sortOrder: input.id
          ? customCategories.find((c) => c.id === input.id)?.sortOrder ?? 10
          : 10 + customCategories.length,
      };
      try {
        if (input.id && customCategories.some((c) => c.id === input.id)) {
          await updateDoc(doc(db, 'users', uid, 'categories', id), {
            ...base,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'users', uid, 'categories', id), {
            ownerId: uid,
            ...base,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        pushToast(t.savedToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/categories/${id}`);
      }
    },
    [uid, customCategories, pushToast, t]
  );

  const deleteCategory = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'categories', id));
        pushToast(t.deletedToast, 'info');
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/categories/${id}`);
      }
    },
    [uid, pushToast, t]
  );

  const saveLink = useCallback(
    async (input: LinkInput) => {
      if (!uid) return;
      if (input.sourceType === input.targetType && input.sourceId === input.targetId) return;
      const duplicate = links.some(
        (l) =>
          l.sourceType === input.sourceType &&
          l.sourceId === input.sourceId &&
          l.targetType === input.targetType &&
          l.targetId === input.targetId
      );
      if (duplicate) return;
      const id = generateDocId('lnk');
      try {
        await setDoc(doc(db, 'users', uid, 'links', id), {
          ownerId: uid,
          sourceType: input.sourceType,
          sourceId: input.sourceId,
          targetType: input.targetType,
          targetId: input.targetId,
          weight: Math.max(VALIDATION.minWeight, Math.min(VALIDATION.maxWeight, input.weight)),
          relation: input.relation,
          isSample: false,
          createdAt: serverTimestamp(),
        });
        pushToast(t.savedToast);
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.CREATE, `users/${uid}/links/${id}`);
      }
    },
    [uid, links, pushToast, t]
  );

  const deleteLink = useCallback(
    async (id: string) => {
      if (!uid) return;
      try {
        await deleteDoc(doc(db, 'users', uid, 'links', id));
        pushToast(t.deletedToast, 'info');
      } catch (err) {
        pushToast(t.errorToast, 'error');
        handleFirestoreError(err, OperationType.DELETE, `users/${uid}/links/${id}`);
      }
    },
    [uid, pushToast, t]
  );

  const loadSampleData = useCallback(async () => {
    if (!uid) return;
    const sample = buildSampleWorkspace(uid, lang);
    try {
      const batch = writeBatch(db);
      for (const g of sample.goals) {
        const { id, ...body } = g;
        batch.set(doc(db, 'users', uid, 'goals', id), {
          ...body,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const k of sample.kpis) {
        const { id, ...body } = k;
        batch.set(doc(db, 'users', uid, 'kpis', id), {
          ...body,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const ti of sample.targets) {
        const { id, ...body } = ti;
        batch.set(doc(db, 'users', uid, 'targets', id), {
          ...body,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      for (const l of sample.links) {
        const { id, ...body } = l;
        batch.set(doc(db, 'users', uid, 'links', id), {
          ...body,
          createdAt: serverTimestamp(),
        });
      }
      batch.update(doc(db, 'users', uid), {
        seededSample: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      pushToast(t.sampleLoadedToast);
    } catch (err) {
      pushToast(t.errorToast, 'error');
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  }, [uid, lang, pushToast, t]);

  const clearSampleData = useCallback(async () => {
    if (!uid) return;
    try {
      const batch = writeBatch(db);
      goals.filter((g) => g.isSample).forEach((g) => batch.delete(doc(db, 'users', uid, 'goals', g.id)));
      kpis.filter((k) => k.isSample).forEach((k) => batch.delete(doc(db, 'users', uid, 'kpis', k.id)));
      targets.filter((ti) => ti.isSample).forEach((ti) => batch.delete(doc(db, 'users', uid, 'targets', ti.id)));
      links.filter((l) => l.isSample).forEach((l) => batch.delete(doc(db, 'users', uid, 'links', l.id)));
      batch.update(doc(db, 'users', uid), {
        seededSample: false,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      pushToast(t.sampleClearedToast, 'info');
    } catch (err) {
      pushToast(t.errorToast, 'error');
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
    }
  }, [uid, goals, kpis, targets, links, pushToast, t]);

  return (
    <WorkspaceContext.Provider
      value={{
        loading,
        loadError,
        retrySync,
        hasSampleData,
        categories,
        customCategories,
        goals,
        targets,
        kpis,
        checkins,
        links,
        toasts,
        dismissToast,
        pushToast,
        savePreferencesRemote,
        saveGoal,
        deleteGoal,
        saveTarget,
        deleteTarget,
        toggleTargetDate,
        saveKpi,
        deleteKpi,
        logKpiCheckIn,
        logTargetCheckIn,
        deleteCheckIn,
        saveCategory,
        deleteCategory,
        saveLink,
        deleteLink,
        loadSampleData,
        clearSampleData,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
};

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
