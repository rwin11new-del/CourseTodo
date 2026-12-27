import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Trash2 } from '../icons';
import type { AdjustDayItem, AdjustDayKind } from '../../data/calendarExtras';
import { createAdjustDayId } from '../../data/calendarExtras';
import { WEEKDAY_FULL, WEEKDAY_SHORT, addDays, getIsoWeekday, parseIsoDate, toIsoDate } from '../../data/schedule';
import { InPlaceModal } from '../motion/InPlaceModal';
import { GlassDatePicker } from '../ui/GlassDatePicker';
import { GlassSelect } from '../ui/GlassSelect';

interface AdjustDaysModalProps {
  open: boolean;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  adjustDays: AdjustDayItem[];
  onClose: () => void;
  onAddAdjustDays: (items: AdjustDayItem[]) => void;
  onUpdateAdjustDay: (item: AdjustDayItem) => void;
  onDeleteAdjustDay: (id: string) => void;
}

const WEEKDAY_OPTIONS = [
  { value: '', label: '不套用其他星期课表' },
  ...WEEKDAY_FULL.map((label, idx) => ({
    value: String(idx + 1),
    label: `按${label}课程上课`,
  })),
];

function expandDateRange(startIso: string, endIso: string, weekdayFilter: number[]): string[] {
  if (!startIso) return [];
  const effectiveEnd = endIso && endIso >= startIso ? endIso : startIso;
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(effectiveEnd);
  const out: string[] = [];
  const filterSet = new Set(weekdayFilter);
  let cur = start;
  let guard = 0;
  while (cur <= end && guard < 180) {
    if (filterSet.size === 0 || filterSet.has(getIsoWeekday(cur))) {
      out.push(toIsoDate(cur));
    }
    cur = addDays(cur, 1);
    guard += 1;
  }
  return out;
}

export const AdjustDaysModal: React.FC<AdjustDaysModalProps> = ({
  open,
  anchorRect,
  sourceEl,
  adjustDays,
  onClose,
  onAddAdjustDays,
  onUpdateAdjustDay,
  onDeleteAdjustDay,
}) => {
  const todayIso = toIsoDate(new Date());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(todayIso);
  const [weekdayFilter, setWeekdayFilter] = useState<number[]>([]);
  const [kind, setKind] = useState<AdjustDayKind>('rest');
  const [name, setName] = useState('');
  const [followWeekday, setFollowWeekday] = useState('');
  const [error, setError] = useState('');

  const targetDates = useMemo(() => {
    if (editingId) return [startDate];
    if (endDate && endDate < startDate) return [];
    return expandDateRange(startDate, endDate, weekdayFilter);
  }, [editingId, startDate, endDate, weekdayFilter]);

  const resetForm = () => {
    setEditingId(null);
    setStartDate(todayIso);
    setEndDate(todayIso);
    setWeekdayFilter([]);
    setKind('rest');
    setName('');
    setFollowWeekday('');
    setError('');
  };

  const toggleWeekdayFilter = (wd: number) => {
    setWeekdayFilter((prev) =>
      prev.includes(wd) ? prev.filter((x) => x !== wd) : [...prev, wd].sort((a, b) => a - b)
    );
  };

  const handleEdit = (item: AdjustDayItem) => {
    setEditingId(item.id);
    setStartDate(item.date);
    setEndDate(item.date);
    setWeekdayFilter([]);
    setKind(item.kind);
    setName(item.name);
    setFollowWeekday(item.followWeekday ? String(item.followWeekday) : '');
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!startDate) {
      setError('请选择日期');
      return;
    }
    if (!editingId && endDate && endDate < startDate) {
      setError('结束日期不能早于开始日期');
      return;
    }
    if (targetDates.length === 0) {
      setError('当前区间与星期筛选下没有可添加的日期');
      return;
    }
    const label = name.trim() || (kind === 'rest' ? '调休' : '加课');
    const fw = kind === 'makeup' && followWeekday ? Number(followWeekday) : undefined;

    if (editingId) {
      onUpdateAdjustDay({
        id: editingId,
        date: startDate,
        kind,
        name: label,
        ...(fw && fw >= 1 && fw <= 7 ? { followWeekday: fw } : {}),
      });
      resetForm();
      return;
    }

    const items: AdjustDayItem[] = targetDates.map((d) => ({
      id: createAdjustDayId(),
      date: d,
      kind,
      name: label,
      ...(fw && fw >= 1 && fw <= 7 ? { followWeekday: fw } : {}),
    }));
    onAddAdjustDays(items);
    setName('');
    setFollowWeekday('');
    setError('');
  };

  const sorted = [...adjustDays].sort((a, b) => a.date.localeCompare(b.date));

  return (
    <InPlaceModal
      open={open}
      title="设置调休与加课"
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      onClose={() => {
        resetForm();
        onClose();
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-row-2">
            <div className="form-field">
              <span className="form-label">{editingId ? '日期' : '开始日期'}</span>
              <GlassDatePicker
                ariaLabel="调休或加课开始日期"
                value={startDate}
                onChange={(v) => {
                  setStartDate(v);
                  if (!editingId && endDate < v) setEndDate(v);
                  if (error) setError('');
                }}
              />
            </div>
            {!editingId ? (
              <div className="form-field">
                <span className="form-label">结束日期（多天可选）</span>
                <GlassDatePicker
                  ariaLabel="调休或加课结束日期"
                  value={endDate}
                  onChange={(v) => {
                    setEndDate(v);
                    if (error) setError('');
                  }}
                />
              </div>
            ) : (
              <div className="form-field">
                <span className="form-label">类型</span>
                <div style={{ display: 'flex', gap: 8, height: 44, alignItems: 'center' }}>
                  <button
                    type="button"
                    className={kind === 'rest' ? 'btn-primary' : 'btn-glass'}
                    style={{ flex: 1, height: 38 }}
                    onClick={() => setKind('rest')}
                  >
                    <span>调休</span>
                  </button>
                  <button
                    type="button"
                    className={kind === 'makeup' ? 'btn-primary' : 'btn-glass'}
                    style={{ flex: 1, height: 38 }}
                    onClick={() => setKind('makeup')}
                  >
                    <span>加课</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {!editingId ? (
            <div className="form-row-2">
              <div className="form-field">
                <span className="form-label">类型</span>
                <div style={{ display: 'flex', gap: 8, height: 38, alignItems: 'center' }}>
                  <button
                    type="button"
                    className={kind === 'rest' ? 'btn-primary' : 'btn-glass'}
                    style={{ flex: 1, height: 36 }}
                    onClick={() => setKind('rest')}
                  >
                    <span>调休</span>
                  </button>
                  <button
                    type="button"
                    className={kind === 'makeup' ? 'btn-primary' : 'btn-glass'}
                    style={{ flex: 1, height: 36 }}
                    onClick={() => setKind('makeup')}
                  >
                    <span>加课</span>
                  </button>
                </div>
              </div>
              <div className="form-field">
                <span className="form-label">星期筛选（留空=全部）</span>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', alignItems: 'center', minHeight: 38 }}>
                  {WEEKDAY_SHORT.map((lbl, idx) => {
                    const wd = idx + 1;
                    const active = weekdayFilter.includes(wd);
                    return (
                      <button
                        key={wd}
                        type="button"
                        aria-pressed={active}
                        className={active ? 'btn-primary' : 'btn-glass'}
                        style={{ width: 28, height: 28, padding: 0, borderRadius: 999, fontSize: 12 }}
                        onClick={() => toggleWeekdayFilter(wd)}
                      >
                        <span>{lbl}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          <label className="form-field">
            <span className="form-label">名称 / 说明</span>
            <input
              className="form-input"
              placeholder={kind === 'rest' ? '例如：五一调休' : '例如：补班加课'}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
            />
          </label>

          {kind === 'makeup' ? (
            <div className="form-field">
              <span className="form-label">按星期几上课（选填）</span>
              <GlassSelect
                ariaLabel="按星期几上课"
                value={followWeekday}
                onChange={setFollowWeekday}
                options={WEEKDAY_OPTIONS}
              />
            </div>
          ) : null}

          {error ? (
            <p role="alert" style={{ fontSize: 13, color: 'var(--rose)', fontWeight: 500 }}>
              {error}
            </p>
          ) : null}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            {!editingId ? (
              <span className="tag-pill cal-tag-amber tabular-nums">
                将添加 {targetDates.length} 条
              </span>
            ) : (
              <span className="tag-pill cal-tag-amber">正在编辑记录</span>
            )}
            <div style={{ display: 'flex', gap: 8 }}>
              {editingId ? (
                <button type="button" className="btn-glass" style={{ height: 34, padding: '0 12px' }} onClick={resetForm}>
                  <span>取消编辑</span>
                </button>
              ) : null}
              <button type="submit" className="btn-primary" style={{ height: 34, padding: '0 14px' }}>
                <Plus size={14} strokeWidth={2.2} />
                <span>{editingId ? '保存修改' : targetDates.length > 1 ? `批量添加（${targetDates.length} 天）` : '添加到日程'}</span>
              </button>
            </div>
          </div>
        </form>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            paddingTop: 10,
            borderTop: '1px solid var(--divider)',
          }}
        >
          <span className="form-label">已设置的调休与加课（{sorted.length}）</span>
          {sorted.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
              {sorted.map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 'var(--r-control)',
                    background: 'var(--glass-subtle-bg)',
                    border: '1px solid var(--divider)',
                    fontSize: 13,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
                    <span
                      className="tag-pill cal-tag-amber"
                      style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}
                    >
                      {item.kind === 'rest' ? '调休' : '加课'}
                    </span>
                    <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                      {item.date}
                    </span>
                    <span style={{ color: 'var(--ink-secondary)' }}>{item.name}</span>
                    {item.kind === 'makeup' && item.followWeekday ? (
                      <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                        按{WEEKDAY_FULL[item.followWeekday - 1]}课表
                      </span>
                    ) : null}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 28, height: 28 }}
                      aria-label={`编辑 ${item.date} ${item.name}`}
                      onClick={() => handleEdit(item)}
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 28, height: 28 }}
                      aria-label={`删除 ${item.date} ${item.name}`}
                      onClick={() => {
                        if (editingId === item.id) resetForm();
                        onDeleteAdjustDay(item.id);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '14px 8px', textAlign: 'center', fontSize: 13, color: 'var(--ink-muted)' }}>
              暂未设置调休或加课
            </div>
          )}
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn-glass"
            onClick={() => {
              resetForm();
              onClose();
            }}
          >
            <span>关闭</span>
          </button>
        </div>
      </div>
    </InPlaceModal>
  );
};
