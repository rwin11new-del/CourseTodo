import React, { useState } from 'react';
import { Trash2, Plus } from '../icons';
import type { AdjustDayItem, AdjustDayKind } from '../../data/calendarExtras';
import { createAdjustDayId } from '../../data/calendarExtras';
import { WEEKDAY_FULL, toIsoDate } from '../../data/schedule';
import { InPlaceModal } from '../motion/InPlaceModal';
import { GlassDatePicker } from '../ui/GlassDatePicker';
import { GlassSelect } from '../ui/GlassSelect';

interface AdjustDaysModalProps {
  open: boolean;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  adjustDays: AdjustDayItem[];
  onClose: () => void;
  onAddAdjustDay: (item: AdjustDayItem) => void;
  onDeleteAdjustDay: (id: string) => void;
}

const WEEKDAY_OPTIONS = [
  { value: '', label: '不套用其他星期课表' },
  ...WEEKDAY_FULL.map((label, idx) => ({
    value: String(idx + 1),
    label: `按${label}课程上课`,
  })),
];

export const AdjustDaysModal: React.FC<AdjustDaysModalProps> = ({
  open,
  anchorRect,
  sourceEl,
  adjustDays,
  onClose,
  onAddAdjustDay,
  onDeleteAdjustDay,
}) => {
  const [date, setDate] = useState(() => toIsoDate(new Date()));
  const [kind, setKind] = useState<AdjustDayKind>('rest');
  const [name, setName] = useState('');
  const [followWeekday, setFollowWeekday] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const label = name.trim() || (kind === 'rest' ? '调休' : '加课');
    if (!date) {
      setError('请选择日期');
      return;
    }
    const fw = kind === 'makeup' && followWeekday ? Number(followWeekday) : undefined;
    onAddAdjustDay({
      id: createAdjustDayId(),
      date,
      kind,
      name: label,
      ...(fw && fw >= 1 && fw <= 7 ? { followWeekday: fw } : {}),
    });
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
      onClose={onClose}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-row-2">
            <div className="form-field">
              <span className="form-label">日期</span>
              <GlassDatePicker ariaLabel="调休或加课日期" value={date} onChange={setDate} />
            </div>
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
          </div>

          <label className="form-field">
            <span className="form-label">名称 / 说明</span>
            <input
              className="form-input"
              placeholder={kind === 'rest' ? '例如：五一调休' : '例如：国庆补班加课'}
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

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button type="submit" className="btn-primary" style={{ height: 36, padding: '0 14px' }}>
              <Plus size={14} strokeWidth={2.2} />
              <span>添加到日程</span>
            </button>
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
                      className={`tag-pill ${item.kind === 'rest' ? 'cal-tag-holiday' : 'cal-tag-amber'}`}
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
                  <button
                    type="button"
                    className="btn-icon"
                    style={{ width: 30, height: 30, flexShrink: 0 }}
                    aria-label={`删除 ${item.date} ${item.name}`}
                    onClick={() => onDeleteAdjustDay(item.id)}
                  >
                    <Trash2 size={14} />
                  </button>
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
          <button type="button" className="btn-glass" onClick={onClose}>
            <span>关闭</span>
          </button>
        </div>
      </div>
    </InPlaceModal>
  );
};
