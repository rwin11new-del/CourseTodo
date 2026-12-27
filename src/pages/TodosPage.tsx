import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, Plus, Sparkles, Trash2 } from '../components/icons';
import type { TodoItem } from '../data/types';
import { burstEmeraldSparkles } from '../components/motion/SparkleBurst';
import { SegmentedDroplet } from '../components/motion/SegmentedDroplet';
import { SPRING_SNAPPY } from '../components/motion/springs';

interface TodosPageProps {
  todos: TodoItem[];
  groups: string[];
  onToggleTodo: (id: string) => void;
  onDeleteTodo: (id: string) => void;
  onOpenNewTodo: (el: HTMLElement) => void;
}

export const TodosPage: React.FC<TodosPageProps> = ({
  todos,
  groups,
  onToggleTodo,
  onDeleteTodo,
  onOpenNewTodo,
}) => {
  const [activeGroup, setActiveGroup] = useState('全部');

  const filtered = useMemo(() => {
    const base =
      activeGroup === '全部' ? todos : todos.filter((t) => t.group === activeGroup);
    return [...base].sort((a, b) => Number(a.done) - Number(b.done));
  }, [todos, activeGroup]);

  const pendingCount = filtered.filter((t) => !t.done).length;
  const doneCount = filtered.filter((t) => t.done).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Filter bar */}
      <div
        className="prism-glass-panel"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          padding: '10px 14px',
          flexWrap: 'wrap',
        }}
      >
        <SegmentedDroplet<string>
          ariaLabel="筛选待办分组"
          value={activeGroup}
          onChange={setActiveGroup}
          options={groups.map((g) => ({ value: g, label: g }))}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span className="section-meta tabular-nums">
            进行中 {pendingCount} · 已完成 {doneCount}
          </span>
          <button
            type="button"
            className="btn-primary pressable"
            style={{ height: 34, padding: '0 13px' }}
            onClick={(e) => onOpenNewTodo(e.currentTarget)}
          >
            <Plus size={15} strokeWidth={2.2} />
            <span>添加待办</span>
          </button>
        </div>
      </div>

      {/* Todo list */}
      <section className="prism-glass-panel">
        <AnimatePresence mode="popLayout">
          {filtered.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {filtered.map((todo) => (
                <motion.div
                  key={todo.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={SPRING_SNAPPY}
                  className={`task-row ${todo.done ? 'is-done' : ''}`}
                >
                  <button
                    type="button"
                    className={`task-check ${todo.done ? 'is-done' : ''}`}
                    aria-label={todo.done ? `取消完成 ${todo.title}` : `完成 ${todo.title}`}
                    onClick={(e) => {
                      if (!todo.done) burstEmeraldSparkles(e.currentTarget);
                      onToggleTodo(todo.id);
                    }}
                  >
                    {todo.done ? <Check size={13} strokeWidth={2.8} /> : null}
                  </button>

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="task-title">{todo.title}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 5, flexWrap: 'wrap' }}>
                      <span
                        className="tag-pill"
                        style={{
                          background: 'var(--glass-neutral-bg)',
                          color: 'var(--ink-secondary)',
                          border: '1px solid var(--divider)',
                        }}
                      >
                        {todo.group}
                      </span>
                      <span className="tabular-nums" style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                        {todo.date} · {todo.allDay ? '全天' : `${todo.startTime}–${todo.endTime}`}
                      </span>
                      {todo.done && todo.doneAt ? (
                        <span className="done-stamp-pill">
                          <Sparkles size={11} />
                          完成于 {todo.doneAt}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn-icon"
                    style={{ width: 34, height: 34 }}
                    aria-label={`删除 ${todo.title}`}
                    onClick={() => onDeleteTodo(todo.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </motion.div>
              ))}
            </div>
          ) : (
            <div style={{ padding: '42px 16px', textAlign: 'center', color: 'var(--ink-muted)' }}>
              当前分组暂无待办
            </div>
          )}
        </AnimatePresence>
      </section>
    </div>
  );
};
