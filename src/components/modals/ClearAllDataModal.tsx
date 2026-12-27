import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2 } from '../icons';
import { InPlaceModal } from '../motion/InPlaceModal';
import { SegmentedDroplet } from '../motion/SegmentedDroplet';

export type ClearAllSection = 'timetable' | 'todos' | 'exams';

export interface ClearAllCounts {
  semesterCount: number;
  courseCount: number;
  overrideCount: number;
  todoCount: number;
  examCount: number;
}

interface ClearAllDataModalProps {
  open: boolean;
  counts: ClearAllCounts;
  anchorRect: DOMRect | null;
  sourceEl: HTMLElement | null;
  onClose: () => void;
  onConfirmClear: (section: ClearAllSection) => void;
}

const SECTION_META: Record<
  ClearAllSection,
  {
    label: string;
    nextButtonLabel: string;
    confirmButtonLabel: string;
    emptyLabel: string;
  }
> = {
  timetable: {
    label: '课表',
    nextButtonLabel: '下一步：清空课表',
    confirmButtonLabel: '确认删除课表',
    emptyLabel: '当前没有可清空的课表',
  },
  todos: {
    label: '待办',
    nextButtonLabel: '下一步：清空待办',
    confirmButtonLabel: '确认删除待办',
    emptyLabel: '当前没有可清空的待办',
  },
  exams: {
    label: '考试',
    nextButtonLabel: '下一步：清空考试',
    confirmButtonLabel: '确认删除考试',
    emptyLabel: '当前没有可清空的考试',
  },
};

export const ClearAllDataModal: React.FC<ClearAllDataModalProps> = ({
  open,
  counts,
  anchorRect,
  sourceEl,
  onClose,
  onConfirmClear,
}) => {
  const [section, setSection] = useState<ClearAllSection>('timetable');
  const [step, setStep] = useState<'select' | 'confirm'>('select');

  useEffect(() => {
    if (open) {
      setStep('select');
    }
  }, [open]);

  const timetableHasData =
    counts.semesterCount > 0 || counts.courseCount > 0 || counts.overrideCount > 0;
  const isEmpty =
    section === 'timetable'
      ? !timetableHasData
      : section === 'todos'
        ? counts.todoCount === 0
        : counts.examCount === 0;

  const meta = SECTION_META[section];

  const handleSectionChange = (next: ClearAllSection) => {
    setSection(next);
    setStep('select');
  };

  const handleClose = () => {
    setStep('select');
    onClose();
  };

  const renderScopeSummary = () => {
    if (section === 'timetable') {
      return (
        <>
          <span>
            {timetableHasData ? (
              <>
                将永久删除全部 <strong>{counts.semesterCount} 个学期</strong>、
                <strong>{counts.courseCount} 门课程</strong>
                以及关联的 <strong>{counts.overrideCount} 条</strong>
                调课、停课、补课记录（SessionOverride）。此操作不可撤销。
              </>
            ) : (
              <span>当前没有已导入的课表、课程或调课记录可清空。</span>
            )}
          </span>
        </>
      );
    }
    if (section === 'todos') {
      return (
        <span>
          {counts.todoCount > 0 ? (
            <>
              将永久删除全部 <strong>{counts.todoCount} 条待办</strong>
              （含各分组内与批量生成的待办），并清理待办相关草稿、冲突弹窗状态及提醒中的{' '}
              <code>|todo|</code> 去重键。此操作不可撤销。
            </>
          ) : (
            <span>当前没有待办记录可清空。</span>
          )}
        </span>
      );
    }
    return (
      <span>
        {counts.examCount > 0 ? (
          <>
            将永久删除全部 <strong>{counts.examCount} 场考试</strong>记录。此操作不可撤销。
          </>
        ) : (
          <span>当前没有考试记录可清空。</span>
        )}
      </span>
    );
  };

  const renderKeepSummary = () => {
    if (section === 'timetable') {
      return '纪念日、假期设置、已隐藏假期通知、调休、待办、考试、考试类型、提醒设置等其他数据不受影响，将继续保留。';
    }
    if (section === 'todos') {
      return '将保留待办分组名称；课表、考试、考试类型、纪念日、假期设置、已隐藏假期通知、调休、提醒设置等其他数据不受影响。';
    }
    return '将保留内置与自定义考试类型设置；课表、待办、纪念日、假期设置、已隐藏假期通知、调休、提醒设置等其他数据不受影响。';
  };

  return (
    <InPlaceModal
      open={open}
      title={step === 'confirm' ? `再次确认：清空全部${meta.label}` : '清空 / 删除全部数据'}
      anchorRect={anchorRect}
      sourceEl={sourceEl}
      onClose={handleClose}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {step === 'select' ? (
          <>
            <div style={{ fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.5 }}>
              请选择要全部清空的数据版块，点击下一步后需再次确认才会执行删除。
            </div>

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <SegmentedDroplet<ClearAllSection>
                ariaLabel="选择要清空的数据版块"
                value={section}
                onChange={handleSectionChange}
                options={[
                  { value: 'timetable', label: `课表 (${counts.semesterCount})` },
                  { value: 'todos', label: `待办 (${counts.todoCount})` },
                  { value: 'exams', label: `考试 (${counts.examCount})` },
                ]}
              />
            </div>

            <div
              className="tabular-nums"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: 8,
              }}
            >
              <div
                style={{
                  padding: '9px 10px',
                  borderRadius: 'var(--r-control)',
                  background: section === 'timetable' ? 'var(--rose-soft)' : 'var(--glass-subtle-bg)',
                  border: `1px solid ${section === 'timetable' ? 'rgba(225, 29, 72, 0.28)' : 'var(--divider)'}`,
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>课表</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-primary)' }}>
                  {counts.semesterCount} 学期 · {counts.courseCount} 课
                </div>
              </div>
              <div
                style={{
                  padding: '9px 10px',
                  borderRadius: 'var(--r-control)',
                  background: section === 'todos' ? 'var(--rose-soft)' : 'var(--glass-subtle-bg)',
                  border: `1px solid ${section === 'todos' ? 'rgba(225, 29, 72, 0.28)' : 'var(--divider)'}`,
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>待办</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-primary)' }}>
                  {counts.todoCount} 条
                </div>
              </div>
              <div
                style={{
                  padding: '9px 10px',
                  borderRadius: 'var(--r-control)',
                  background: section === 'exams' ? 'var(--rose-soft)' : 'var(--glass-subtle-bg)',
                  border: `1px solid ${section === 'exams' ? 'rgba(225, 29, 72, 0.28)' : 'var(--divider)'}`,
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>考试</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--ink-primary)' }}>
                  {counts.examCount} 场
                </div>
              </div>
            </div>

            {isEmpty ? (
              <div
                style={{
                  padding: '12px 13px',
                  borderRadius: 'var(--r-control)',
                  background: 'var(--glass-subtle-bg)',
                  border: '1px solid var(--divider)',
                  fontSize: 13.5,
                  color: 'var(--ink-muted)',
                  lineHeight: 1.5,
                }}
                role="status"
              >
                {meta.emptyLabel}。{renderKeepSummary()}
              </div>
            ) : (
              <>
                <div className="form-error-banner" role="alert" style={{ alignItems: 'flex-start' }}>
                  <AlertTriangle
                    size={17}
                    aria-hidden="true"
                    style={{ flexShrink: 0, marginTop: 2 }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, lineHeight: 1.55 }}>
                    {renderScopeSummary()}
                  </div>
                </div>

                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 'var(--r-control)',
                    background: 'var(--glass-subtle-bg)',
                    border: '1px solid var(--divider)',
                    fontSize: 13,
                    color: 'var(--ink-secondary)',
                    lineHeight: 1.55,
                  }}
                >
                  {renderKeepSummary()}
                </div>
              </>
            )}

            <div className="modal-actions" style={{ marginTop: 4 }}>
              <button type="button" className="btn-glass" onClick={handleClose}>
                <span>取消</span>
              </button>
              <button
                type="button"
                className="btn-danger"
                disabled={isEmpty}
                style={{ opacity: isEmpty ? 0.5 : 1, cursor: isEmpty ? 'not-allowed' : 'pointer' }}
                onClick={() => {
                  if (!isEmpty) setStep('confirm');
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>{isEmpty ? meta.emptyLabel : meta.nextButtonLabel}</span>
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="form-error-banner" role="alert" style={{ alignItems: 'flex-start' }}>
              <AlertTriangle
                size={18}
                aria-hidden="true"
                style={{ flexShrink: 0, marginTop: 2 }}
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, lineHeight: 1.55 }}>
                <strong>再次确认：</strong>
                {renderScopeSummary()}
              </div>
            </div>

            <div
              style={{
                padding: '10px 12px',
                borderRadius: 'var(--r-control)',
                background: 'var(--glass-subtle-bg)',
                border: '1px solid var(--divider)',
                fontSize: 13,
                color: 'var(--ink-secondary)',
                lineHeight: 1.55,
              }}
            >
              {renderKeepSummary()}
            </div>

            <div className="modal-actions" style={{ marginTop: 4 }}>
              <button
                type="button"
                className="btn-glass"
                onClick={() => setStep('select')}
              >
                <span>返回</span>
              </button>
              <button type="button" className="btn-glass" onClick={handleClose}>
                <span>取消</span>
              </button>
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  onConfirmClear(section);
                  setStep('select');
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
                <span>{meta.confirmButtonLabel}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </InPlaceModal>
  );
};
