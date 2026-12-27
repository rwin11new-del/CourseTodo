import React, { useEffect, useMemo, useState } from 'react';
import { Check, Layers } from '../icons';
import type { Exam } from '../../data/types';
import {
  getExamTypes,
  formatExamDateLabel,
  formatExamTimeRange,
  normalizeExamType,
} from '../../data/exams';
import { InPlaceModal } from '../motion/InPlaceModal';

interface StageSelection {
  midterm: boolean;
  final: boolean;
}

export interface ExamStageModalProps {
  exams: Exam[] | null;
  onSkip: () => void;
  onApply: (updates: Record<string, string[]>) => void;
}

const STAGE_MIDTERM = '期中考试';
const STAGE_FINAL = '期末考试';

export const ExamStageModal: React.FC<ExamStageModalProps> = ({
  exams,
  onSkip,
  onApply,
}) => {
  const [selections, setSelections] = useState<Record<string, StageSelection>>({});

  useEffect(() => {
    if (!exams || exams.length === 0) {
      setSelections({});
      return;
    }
    const init: Record<string, StageSelection> = {};
    for (const exam of exams) {
      init[exam.id] = { midterm: false, final: false };
    }
    setSelections(init);
  }, [exams]);

  const groups = useMemo(() => {
    if (!exams) return [];
    const map = new Map<string, Exam[]>();
    for (const exam of exams) {
      const primary = normalizeExamType(exam.type);
      const list = map.get(primary);
      if (list) list.push(exam);
      else map.set(primary, [exam]);
    }
    return Array.from(map.entries()).map(([primaryType, items]) => ({
      primaryType,
      items,
    }));
  }, [exams]);

  const selectedCount = useMemo(() => {
    let count = 0;
    for (const sel of Object.values(selections)) {
      if (sel.midterm || sel.final) count += 1;
    }
    return count;
  }, [selections]);

  const toggleExamStage = (examId: string, field: keyof StageSelection) => {
    setSelections((prev) => {
      const current = prev[examId] ?? { midterm: false, final: false };
      return {
        ...prev,
        [examId]: { ...current, [field]: !current[field] },
      };
    });
  };

  const toggleGroupStage = (items: Exam[], field: keyof StageSelection) => {
    setSelections((prev) => {
      const allSelected = items.every((ex) => prev[ex.id]?.[field]);
      const nextVal = !allSelected;
      const next = { ...prev };
      for (const ex of items) {
        const current = next[ex.id] ?? { midterm: false, final: false };
        next[ex.id] = { ...current, [field]: nextVal };
      }
      return next;
    });
  };

  const handleConfirm = () => {
    const updates: Record<string, string[]> = {};
    for (const [examId, sel] of Object.entries(selections)) {
      const tags: string[] = [];
      if (sel.midterm) tags.push(STAGE_MIDTERM);
      if (sel.final) tags.push(STAGE_FINAL);
      if (tags.length > 0) updates[examId] = tags;
    }
    onApply(updates);
  };

  const open = Boolean(exams && exams.length > 0);

  return (
    <InPlaceModal
      open={open}
      wide
      title="补充考试阶段标签"
      onClose={onSkip}
    >
      {exams && exams.length > 0 ? (
        <div className="exam-stage-modal-body">
          <p className="exam-stage-desc">
            以下 {exams.length} 场考试尚未标注「期中 / 半期」或「期末」。可按主类型批量应用，或逐门勾选；「期中（半期考试）」与「期末考试」可同时选择，也可暂不补充。原始主类型会完整保留。
          </p>

          <div className="exam-stage-groups scroll-contain">
            {groups.map(({ primaryType, items }) => {
              const allMidterm = items.every((ex) => selections[ex.id]?.midterm);
              const allFinal = items.every((ex) => selections[ex.id]?.final);
              return (
                <section
                  key={primaryType}
                  className="prism-glass-panel-inner exam-stage-group"
                  aria-label={`主类型 ${primaryType}`}
                >
                  <div className="exam-stage-group-head">
                    <div className="exam-stage-group-title">
                      <Layers size={14} aria-hidden="true" />
                      <span className="tag-pill cal-tag-amber" style={{ height: 22, padding: '0 8px', fontSize: 11.5 }}>
                        {primaryType}
                      </span>
                      <span className="section-meta tabular-nums">{items.length} 门</span>
                    </div>

                    <div className="exam-stage-batch-actions">
                      <button
                        type="button"
                        aria-pressed={allMidterm}
                        className={`exam-stage-toggle is-batch ${allMidterm ? 'is-active' : ''}`}
                        onClick={() => toggleGroupStage(items, 'midterm')}
                      >
                        {allMidterm ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : null}
                        <span>{items.length > 1 ? '本类全加期中考试' : '期中考试'}</span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={allFinal}
                        className={`exam-stage-toggle is-batch ${allFinal ? 'is-active' : ''}`}
                        onClick={() => toggleGroupStage(items, 'final')}
                      >
                        {allFinal ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : null}
                        <span>{items.length > 1 ? '本类全加期末' : '期末考试'}</span>
                      </button>
                    </div>
                  </div>

                  <div className="exam-stage-list">
                    {items.map((exam) => {
                      const sel = selections[exam.id] ?? { midterm: false, final: false };
                      const metaParts = [
                        `${formatExamDateLabel(exam.date)} ${formatExamTimeRange(exam)}`,
                        exam.location || '地点待定',
                        getExamTypes(exam).join('、'),
                        exam.courseCode,
                        exam.academicYear && exam.term ? `${exam.academicYear}-${exam.term}` : '',
                      ].filter(Boolean);
                      return (
                        <div key={exam.id} className="exam-stage-row">
                          <div className="exam-stage-row-info">
                            <span className="exam-stage-row-name">{exam.name}</span>
                            <span className="exam-stage-row-meta tabular-nums">
                              {metaParts.join(' · ')}
                            </span>
                          </div>
                          <div className="exam-stage-row-actions">
                            <button
                              type="button"
                              aria-pressed={sel.midterm}
                              aria-label={`${exam.name} 添加期中（半期考试）`}
                              className={`exam-stage-toggle ${sel.midterm ? 'is-active' : ''}`}
                              onClick={() => toggleExamStage(exam.id, 'midterm')}
                            >
                              {sel.midterm ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : null}
                              <span>期中考试</span>
                            </button>
                            <button
                              type="button"
                              aria-pressed={sel.final}
                              aria-label={`${exam.name} 添加期末考试`}
                              className={`exam-stage-toggle ${sel.final ? 'is-active' : ''}`}
                              onClick={() => toggleExamStage(exam.id, 'final')}
                            >
                              {sel.final ? <Check size={12} strokeWidth={2.5} aria-hidden="true" /> : null}
                              <span>期末考试</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          <div className="modal-actions" style={{ marginTop: 4 }}>
            <button type="button" className="btn-glass" onClick={onSkip}>
              <span>暂不补充</span>
            </button>
            <button type="button" className="btn-primary" onClick={handleConfirm}>
              <span>{selectedCount > 0 ? `应用标签（${selectedCount} 门）` : '完成'}</span>
            </button>
          </div>
        </div>
      ) : null}
    </InPlaceModal>
  );
};
