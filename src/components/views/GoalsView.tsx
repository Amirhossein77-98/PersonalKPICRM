import React, { useMemo, useState } from 'react';
import { GitBranch, HelpCircle, Link2, List, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { usePreferences } from '../../hooks/usePreferences';
import { useWorkspace } from '../../hooks/useWorkspace';
import {
  computeGoalProgress,
  computeKpiPacing,
  computeTargetProgress,
  formatUnitValue,
  getPacingColor,
} from '../../lib/analytics';
import { formatDateDisplay, formatNumberLocale } from '../../lib/calendar';
import { getCategoryLabel } from '../../lib/i18n';
import type { EntityKind, Goal, KPI, TargetItem } from '../../lib/types';
import { CategoryIcon, PacingLabel, ProgressRing } from '../ui/Primitives';

interface GoalsViewProps {
  onNewGoal: () => void;
  onNewKpi: () => void;
  onNewTarget: () => void;
  onNewLink: () => void;
  onEditGoal: (g: Goal) => void;
  onEditKpi: (k: KPI) => void;
  onEditTarget: (ti: TargetItem) => void;
  onCheckInKpi: (k: KPI) => void;
}

interface GraphNode {
  ref: string;
  kind: EntityKind;
  id: string;
  title: string;
  pct: number;
  color: string;
  x: number;
  y: number;
}

export const GoalsView: React.FC<GoalsViewProps> = ({
  onNewGoal,
  onNewKpi,
  onNewTarget,
  onNewLink,
  onEditGoal,
  onEditKpi,
  onEditTarget,
  onCheckInKpi,
}) => {
  const { t, lang } = usePreferences();
  const { categories, goals, targets, kpis, links, deleteLink } = useWorkspace();

  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [queryText, setQueryText] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<'all' | EntityKind>('all');
  const [selectedNodeRef, setSelectedNodeRef] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(true);

  const getCategory = (id: string) => categories.find((c) => c.id === id);

  const filteredGoals = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return goals.filter((g) => {
      if (g.status === 'archived') return false;
      if (kindFilter !== 'all' && kindFilter !== 'goal') return false;
      if (catFilter !== 'all' && !g.categoryIds.includes(catFilter)) return false;
      if (q && !g.title.toLowerCase().includes(q) && !g.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [goals, queryText, catFilter, kindFilter]);

  const filteredKpis = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return kpis.filter((k) => {
      if (k.status === 'archived') return false;
      if (kindFilter !== 'all' && kindFilter !== 'kpi') return false;
      if (catFilter !== 'all' && !k.categoryIds.includes(catFilter)) return false;
      if (q && !k.title.toLowerCase().includes(q) && !k.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [kpis, queryText, catFilter, kindFilter]);

  const filteredTargets = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return targets.filter((ti) => {
      if (ti.status === 'archived') return false;
      if (kindFilter !== 'all' && kindFilter !== 'target') return false;
      if (catFilter !== 'all' && !ti.categoryIds.includes(catFilter)) return false;
      if (q && !ti.title.toLowerCase().includes(q) && !ti.description.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [targets, queryText, catFilter, kindFilter]);

  const linkCountFor = (kind: EntityKind, id: string) =>
    links.filter(
      (l) =>
        (l.sourceType === kind && l.sourceId === id) ||
        (l.targetType === kind && l.targetId === id)
    ).length;

  // Build radial interconnected map layout (SVG)
  const graphData = useMemo(() => {
    const nodes: GraphNode[] = [];
    const cx = 340;
    const cy = 220;

    const activeG = goals.filter((g) => g.status !== 'archived');
    const activeK = kpis.filter((k) => k.status !== 'archived');
    const activeT = targets.filter((ti) => ti.status !== 'archived');

    // Goals on inner ring
    const innerR = activeG.length === 1 ? 0 : 84;
    activeG.forEach((g, idx) => {
      const angle = (2 * Math.PI * idx) / Math.max(1, activeG.length) - Math.PI / 2;
      const cat = getCategory(g.categoryIds[0]);
      nodes.push({
        ref: `goal:${g.id}`,
        kind: 'goal',
        id: g.id,
        title: g.title,
        pct: computeGoalProgress(g, kpis, targets, links).actualPct,
        color: cat?.color || '#0E7490',
        x: cx + Math.cos(angle) * innerR,
        y: cy + Math.sin(angle) * innerR,
      });
    });

    // KPIs & Targets on outer ring
    const outerItems = [
      ...activeK.map((k) => ({ kind: 'kpi' as const, item: k })),
      ...activeT.map((ti) => ({ kind: 'target' as const, item: ti })),
    ];
    const outerR = 178;
    outerItems.forEach((entry, idx) => {
      const angle = (2 * Math.PI * idx) / Math.max(1, outerItems.length) - Math.PI / 3;
      const cat = getCategory(entry.item.categoryIds[0]);
      const pct =
        entry.kind === 'kpi'
          ? computeKpiPacing(entry.item).actualPct
          : computeTargetProgress(entry.item).actualPct;
      nodes.push({
        ref: `${entry.kind}:${entry.item.id}`,
        kind: entry.kind,
        id: entry.item.id,
        title: entry.item.title,
        pct,
        color: cat?.color || '#0EA5E9',
        x: cx + Math.cos(angle) * outerR,
        y: cy + Math.sin(angle) * (outerR * 0.85),
      });
    });

    const nodeMap = new Map(nodes.map((n) => [n.ref, n]));
    const edges = links
      .map((l) => {
        const src = nodeMap.get(`${l.sourceType}:${l.sourceId}`);
        const dst = nodeMap.get(`${l.targetType}:${l.targetId}`);
        if (!src || !dst) return null;
        return { link: l, src, dst };
      })
      .filter((e): e is NonNullable<typeof e> => Boolean(e));

    return { nodes, edges };
  }, [goals, kpis, targets, links, categories]);

  const selectedLinks = useMemo(() => {
    if (!selectedNodeRef) return [];
    return graphData.edges.filter(
      (e) => e.src.ref === selectedNodeRef || e.dst.ref === selectedNodeRef
    );
  }, [selectedNodeRef, graphData.edges]);

  const totalShown = filteredGoals.length + filteredKpis.length + filteredTargets.length;

  return (
    <div className="space-y-5">
      {/* Header + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">{t.navGoals}</h1>
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1 p-1 rounded-full glass-card shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                viewMode === 'list' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>{t.viewList}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 px-3.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                viewMode === 'map' ? 'bg-accent text-on-accent shadow-xs' : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              <span>{t.viewMap}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className={`min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-full border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              showGuide
                ? 'border-accent/40 bg-accent-soft text-accent'
                : 'border-line glass-card text-ink-secondary hover:bg-elevated'
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>{t.typeGuideTitle}</span>
          </button>
          <button
            type="button"
            onClick={onNewLink}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-full glass-card text-xs font-semibold text-ink hover:border-accent/40 transition-colors whitespace-nowrap shrink-0"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>{t.addLink}</span>
          </button>
        </div>
      </div>

      {showGuide && (
        <section className="rounded-3xl glass-card p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { key: 'goal', title: t.goal, desc: t.goalExplain, ex: t.goalExample, onAdd: onNewGoal, addLabel: t.addGoal },
            { key: 'kpi', title: t.kpi, desc: t.kpiExplain, ex: t.kpiExample, onAdd: onNewKpi, addLabel: t.addKpi },
            { key: 'target', title: t.target, desc: t.targetExplain, ex: t.targetExample, onAdd: onNewTarget, addLabel: t.addTarget },
            { key: 'link', title: t.link, desc: t.linkExplain, ex: t.linkExample, onAdd: onNewLink, addLabel: t.addLink },
          ].map((entry) => (
            <div key={entry.key} className="flex flex-col justify-between gap-2.5 pt-2 sm:pt-0 first:pt-0 border-t sm:border-t-0 border-line">
              <div>
                <h3 className="text-sm font-semibold text-accent">{entry.title}</h3>
                <p className="mt-1 text-xs text-ink-secondary leading-relaxed">{entry.desc}</p>
                <p className="mt-1 text-[11px] text-ink-muted leading-relaxed">{entry.ex}</p>
              </div>
              <button
                type="button"
                onClick={entry.onAdd}
                className="self-start text-xs font-semibold text-ink hover:text-accent transition-colors inline-flex items-center gap-1"
              >
                <Plus className="h-3 w-3" />
                <span>{entry.addLabel}</span>
              </button>
            </div>
          ))}
        </section>
      )}

      {viewMode === 'list' ? (
        <>
          {/* Search + Filters */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="h-4 w-4 text-ink-muted absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="search"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full min-h-[44px] rounded-full glass-card ps-10 pe-5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {(['all', 'goal', 'kpi', 'target'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKindFilter(k)}
                  className={`min-h-[36px] px-4 rounded-full text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    kindFilter === k
                      ? 'bg-accent text-on-accent shadow-xs'
                      : 'surface-card text-ink-secondary hover:bg-elevated'
                  }`}
                >
                  {k === 'all' ? (lang === 'fa' ? 'همه' : 'All') : k === 'goal' ? t.goals : k === 'kpi' ? t.kpis : t.targets}
                </button>
              ))}
              <span className="h-5 w-px bg-line mx-1 shrink-0" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setCatFilter('all')}
                className={`min-h-[36px] px-4 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  catFilter === 'all'
                    ? 'bg-ink text-canvas'
                    : 'surface-card text-ink-secondary hover:bg-elevated'
                }`}
              >
                {t.allCategories}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCatFilter(cat.id)}
                  className={`min-h-[36px] px-4 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    catFilter === cat.id
                      ? 'text-white shadow-xs'
                      : 'surface-card text-ink-secondary hover:bg-elevated'
                  }`}
                  style={catFilter === cat.id ? { backgroundColor: cat.color } : undefined}
                >
                  {getCategoryLabel(cat, lang)}
                </button>
              ))}
            </div>
          </div>

          {totalShown === 0 ? (
            <div className="rounded-3xl surface-card p-8 text-center">
              <p className="text-sm text-ink-secondary">{t.noItemsMatch}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={onNewGoal}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-full bg-accent text-on-accent text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.addGoal}
                </button>
                <button
                  type="button"
                  onClick={onNewKpi}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-full border border-line bg-surface text-ink text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.addKpi}
                </button>
                <button
                  type="button"
                  onClick={onNewTarget}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-full border border-line bg-surface text-ink text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t.addTarget}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Goals Section */}
              {filteredGoals.length > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-ink">{t.goals}</h2>
                      <p className="text-xs text-ink-muted">{t.goalShortHint}</p>
                    </div>
                    <button
                      type="button"
                      onClick={onNewGoal}
                      className="min-h-[34px] inline-flex items-center gap-1 text-xs font-semibold text-accent hover:opacity-80"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t.addGoal}
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {filteredGoals.map((goal) => {
                      const pacing = computeGoalProgress(goal, kpis, targets, links);
                      const lc = linkCountFor('goal', goal.id);
                      const pColor = getPacingColor(pacing.status);
                      return (
                        <div
                          key={goal.id}
                          onClick={() => onEditGoal(goal)}
                          className="rounded-2xl surface-card p-4 cursor-pointer hover:bg-elevated/35 transition-colors space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                                {goal.categoryIds.slice(0, 3).map((cid, i) => {
                                  const cat = getCategory(cid);
                                  if (!cat) return null;
                                  return (
                                    <React.Fragment key={cid}>
                                      {i > 0 && <span aria-hidden="true">·</span>}
                                      <span style={{ color: cat.color }}>{getCategoryLabel(cat, lang)}</span>
                                    </React.Fragment>
                                  );
                                })}
                                <span aria-hidden="true">·</span>
                                <span>{t[goal.horizon]}</span>
                              </div>
                              <h3 className="mt-1 text-base font-semibold text-ink line-clamp-1">
                                {goal.title}
                              </h3>
                              {goal.description && (
                                <p className="mt-1 text-xs text-ink-secondary line-clamp-2">
                                  {goal.description}
                                </p>
                              )}
                            </div>
                            <ProgressRing value={pacing.actualPct} size={52} strokeWidth={5} color={pColor}>
                              <span className="text-xs font-bold tabular-nums text-ink">
                                {formatNumberLocale(pacing.actualPct, lang, 0)}%
                              </span>
                            </ProgressRing>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs text-ink-muted pt-2 border-t border-line">
                            <PacingLabel status={pacing.status} label={t[pacing.status]} />
                            <div className="flex items-center gap-2 tabular-nums">
                              <span>{formatDateDisplay(goal.endDate, lang, 'short')}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatNumberLocale(lc, lang, 0)} {t.linkedCount}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* KPIs Section */}
              {filteredKpis.length > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-ink">{t.kpis}</h2>
                      <p className="text-xs text-ink-muted">{t.kpiShortHint}</p>
                    </div>
                    <button
                      type="button"
                      onClick={onNewKpi}
                      className="min-h-[34px] inline-flex items-center gap-1 text-xs font-semibold text-accent hover:opacity-80"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t.addKpi}
                    </button>
                  </div>
                  <div className="divide-y divide-line rounded-2xl surface-card overflow-hidden">
                    {filteredKpis.map((kpi) => {
                      const pacing = computeKpiPacing(kpi);
                      const cat = getCategory(kpi.categoryIds[0]);
                      return (
                        <div
                          key={kpi.id}
                          className="p-4 flex items-center gap-3 hover:bg-elevated/35 transition-colors"
                        >
                          <div
                            className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${cat?.color || '#0E7490'}18` }}
                          >
                            <CategoryIcon name={cat?.icon || 'Target'} color={cat?.color || '#0E7490'} className="h-5 w-5" />
                          </div>
                          <div className="flex-1 min-w-0 cursor-pointer" onClick={() => onEditKpi(kpi)}>
                            <div className="text-sm font-semibold text-ink truncate">{kpi.title}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted tabular-nums">
                              <span>
                                {formatUnitValue(kpi.currentValue, kpi.unitType, kpi.unitLabel, lang)} /{' '}
                                {formatUnitValue(kpi.targetValue, kpi.unitType, kpi.unitLabel, lang)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <PacingLabel status={pacing.status} label={t[pacing.status]} />
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onCheckInKpi(kpi)}
                            className="min-h-[36px] px-4 rounded-full bg-accent-soft text-accent text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
                          >
                            {t.logValue}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Targets Section */}
              {filteredTargets.length > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-semibold text-ink">{t.targets}</h2>
                      <p className="text-xs text-ink-muted">{t.targetShortHint}</p>
                    </div>
                    <button
                      type="button"
                      onClick={onNewTarget}
                      className="min-h-[34px] inline-flex items-center gap-1 text-xs font-semibold text-accent hover:opacity-80"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {t.addTarget}
                    </button>
                  </div>
                  <div className="divide-y divide-line rounded-2xl surface-card overflow-hidden">
                    {filteredTargets.map((target) => {
                      const pacing = computeTargetProgress(target);
                      const cat = getCategory(target.categoryIds[0]);
                      return (
                        <div
                          key={target.id}
                          onClick={() => onEditTarget(target)}
                          className="p-4 flex items-center gap-3 cursor-pointer hover:bg-elevated/35 transition-colors"
                        >
                          <div
                            className="h-10 w-10 rounded-xl flex items-center justify-center shrink-0"
                            style={{ backgroundColor: `${cat?.color || '#059669'}18` }}
                          >
                            <CategoryIcon name={cat?.icon || 'Target'} color={cat?.color || '#059669'} className="h-5 w-5" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-semibold text-ink truncate">{target.title}</div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted tabular-nums">
                              <span>{t[target.recurrence]}</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatNumberLocale(pacing.actualPct, lang, 0)}%</span>
                              <span aria-hidden="true">·</span>
                              <span>{formatNumberLocale(target.streak, lang, 0)} {t.days}</span>
                            </div>
                          </div>
                          <Pencil className="h-4 w-4 text-ink-muted shrink-0" />
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      ) : (
        /* Interconnected Orbital Graph Map */
        <div className="space-y-4">
          <div className="rounded-3xl surface-card p-4 sm:p-6">
            <p className="text-xs text-ink-secondary mb-3">{t.mapHint}</p>
            <div className="w-full overflow-x-auto">
              <svg viewBox="0 0 680 440" className="w-full min-w-[560px] h-auto select-none">
                {/* Subtle Orbital Rings */}
                <circle cx="340" cy="220" r="84" fill="none" stroke="var(--border-subtle)" strokeDasharray="4 6" />
                <ellipse cx="340" cy="220" rx="178" ry="151" fill="none" stroke="var(--border-subtle)" strokeDasharray="4 6" />

                {/* Edges */}
                {graphData.edges.map(({ link, src, dst }) => {
                  const active =
                    !selectedNodeRef ||
                    src.ref === selectedNodeRef ||
                    dst.ref === selectedNodeRef;
                  return (
                    <line
                      key={link.id}
                      x1={src.x}
                      y1={src.y}
                      x2={dst.x}
                      y2={dst.y}
                      stroke={active ? src.color : 'var(--border-subtle)'}
                      strokeOpacity={active ? (selectedNodeRef ? 0.85 : 0.45) : 0.16}
                      strokeWidth={Math.min(4, Math.max(1.5, link.weight * 1.4))}
                      strokeLinecap="round"
                    />
                  );
                })}

                {/* Nodes */}
                {graphData.nodes.map((node) => {
                  const isSelected = selectedNodeRef === node.ref;
                  const isDimmed =
                    selectedNodeRef &&
                    !isSelected &&
                    !selectedLinks.some((e) => e.src.ref === node.ref || e.dst.ref === node.ref);
                  const r = node.kind === 'goal' ? 26 : 19;
                  return (
                    <g
                      key={node.ref}
                      transform={`translate(${node.x}, ${node.y})`}
                      onClick={() => setSelectedNodeRef(isSelected ? null : node.ref)}
                      className="cursor-pointer"
                      style={{ opacity: isDimmed ? 0.35 : 1, transition: 'opacity 180ms ease' }}
                    >
                      <circle
                        r={r}
                        fill="var(--bg-surface)"
                        stroke={node.color}
                        strokeWidth={isSelected ? 4 : 2.5}
                      />
                      <text
                        y="4"
                        textAnchor="middle"
                        fontSize={node.kind === 'goal' ? 11 : 9.5}
                        fontWeight="700"
                        fill="var(--text-primary)"
                      >
                        {formatNumberLocale(node.pct, lang, 0)}%
                      </text>
                      <text
                        y={r + 14}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="500"
                        fill="var(--text-secondary)"
                      >
                        {node.title.length > 18 ? `${node.title.slice(0, 17)}…` : node.title}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Active Links List */}
          <div className="rounded-2xl surface-card overflow-hidden">
            <div className="px-4 py-3 border-b border-line flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">
                {t.links} ({formatNumberLocale(links.length, lang, 0)})
              </h3>
              <button
                type="button"
                onClick={onNewLink}
                className="text-xs font-semibold text-accent hover:opacity-80"
              >
                + {t.addLink}
              </button>
            </div>
            {links.length === 0 ? (
              <p className="p-4 text-xs text-ink-muted">{t.noItemsMatch}</p>
            ) : (
              <div className="divide-y divide-line">
                {links.map((l) => {
                  const sNode = graphData.nodes.find((n) => n.ref === `${l.sourceType}:${l.sourceId}`);
                  const dNode = graphData.nodes.find((n) => n.ref === `${l.targetType}:${l.targetId}`);
                  if (!sNode || !dNode) return null;
                  return (
                    <div key={l.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0 text-sm text-ink">
                        <span className="font-medium">{sNode.title}</span>
                        <span className="mx-2 text-xs text-ink-muted">→ {t[l.relation]} →</span>
                        <span className="font-medium">{dNode.title}</span>
                        <span className="ms-2 text-xs text-ink-muted tabular-nums">
                          ({t.weight}: {formatNumberLocale(l.weight, lang, 1)})
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteLink(l.id)}
                        className="min-h-[36px] min-w-[36px] rounded-lg inline-flex items-center justify-center text-ink-muted hover:text-rose-600 hover:bg-rose-500/10 transition-colors shrink-0"
                        aria-label={t.delete}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
