import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, Check, Edit3, Plus, Sparkles, Trash2, X } from '../components/icons';
import type { TodoItem } from '../data/types';
import { burstEmeraldSparkles } from '../components/motion/SparkleBurst';
import { SegmentedDroplet } from '../components/motion/SegmentedDroplet';
import { SPRING_SNAPPY } from '../components/motion/springs';

interface TodosPageProps {
  todos: TodoItem[];
  groups: string[];
  storageNotice?: string | null;
  onDismissNotice?: () => void;
  onToggleTodo: (id: string) => void;
  onEditTodo: (todo: TodoItem, el: HTMLElement) => void;
  onDeleteTodo: (id: string) => void;
  onOpenNewTodo: (el: HTMLElement, defaultGroup?: string) => void;
  onAddGroup: (name: string) => { ok: boolean; error?: string };
  onRenameGroup: (oldName: string, newName: string) => { ok: boolean; error?: string };
  onDeleteGroup: (name: string) => void;
}

export const TodosPage: React.FC<TodosPageProps> = ({
  todos,
  groups,
  storageNotice,
  onDismissNotice,
  onToggleTodo,
  onEditTodo,
  onDeleteTodo,
  onOpenNewTodo,
  onAddGroup,
  onRenameGroup,
  onDeleteGroup,
}) => {
  const [activeGroup, setActiveGroup] = useState('全部');
  const [groupFormMode, setGroupFormMode] = useState<'none' | 'add' | 'rename'>('none');
  const [groupNameInput, setGroupNameInput] = useState('');
  const [groupError, setGroupError] = useState('');
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState<string | null>(null);

  useEffect(() => {
    if (activeGroup !== '全部' && !groups.includes(activeGroup)) {
      setActiveGroup('全部');
    }
  }, [groups, activeGroup]);

  const filterOptions = useMemo(
    () => ['全部', ...groups].map((g) => ({ value: g, label: g })),
    [groups]
  );

  const filtered = useMemo(() => {
    const base =
      activeGroup === '全部' ? todos : todos.filter((t) => t.group === activeGroup);
    return [...base].sort((a, b) => Number(a.done) - Number(b.done));
  }, [todos, activeGroup]);

  const pendingCount = filtered.filter((t) => !t.done).length;
  const doneCount = filtered.filter((t) => t.done).length;

  const openAddGroup = () => {
    setGroupFormMode('add');
    setGroupNameInput('');
    setGroupError('');
    setConfirmDeleteGroup(null);
  };

  const openRenameGroup = () => {
    if (activeGroup === '全部') return;
    setGroupFormMode('rename');
    setGroupNameInput(activeGroup);
    setGroupError('');
    setConfirmDeleteGroup(null);
  };

  const handleGroupFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = groupNameInput.trim();
    if (!trimmed) {
      setGroupError('请输入分组名称');
      return;
    }
    if (trimmed === '全部') {
      setGroupError('分组名称不能为「全部」');
      return;
    }
    if (groupFormMode === 'add') {
      const res = onAddGroup(trimmed);
      if (!res.ok) {
        setGroupError(res.error ?? '创建分组失败');
        return;
      }
      setActiveGroup(trimmed);
    } else if (groupFormMode === 'rename' && activeGroup !== '全部') {
      const res = onRenameGroup(activeGroup, trimmed);
      if (!res.ok) {
        setGroupError(res.error ?? '重命名失败');
        return;
      }
      setActiveGroup(trimmed);
    }
    setGroupFormMode('none');
    setGroupNameInput('');
    setGroupError('');
  };

  const affectedCount = confirmDeleteGroup
    ? todos.filter((t) => t.group === confirmDeleteGroup).length
    : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {storageNotice ? (
        <div className="form-error-banner" role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={15} style={{ flexShrink: 0 }} />
            <span>{storageNotice}</span>
          </span>
          {onDismissNotice ? (
            <button type="button" className="btn-icon" style={{ width: 28, height: 28 }} aria-label="关闭提示" onClick={onDismissNotice}>
              <X size={14} />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Filter & group management bar */}
      <div
        className="prism-glass-panel"
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          padding: '10px 14px',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
            <SegmentedDroplet<string>
              ariaLabel="筛选待办分组"
              value={activeGroup}
              onChange={(g) => {
                setActiveGroup(g);
                setConfirmDeleteGroup(null);
              }}
              options={filterOptions}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span className="section-meta tabular-nums">
              全部 {filtered.length} · 进行中 {pendingCount} · 已完成 {doneCount}
            </span>
            <button
              type="button"
              className="btn-primary pressable"
              style={{ height: 34, padding: '0 13px' }}
              onClick={(e) =>
                onOpenNewTodo(e.currentTarget, activeGroup !== '全部' ? activeGroup : undefined)
              }
            >
              <Plus size={15} strokeWidth={2.2} />
              <span>添加待办</span>
            </button>
          </div>
        </div>

        {/* Group management row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            paddingTop: 8,
            borderTop: '1px solid var(--divider)',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-glass"
              style={{ height: 30, padding: '0 11px', fontSize: 12.5 }}
              onClick={openAddGroup}
            >
              <Plus size={13} />
              <span>新建分组</span>
            </button>
            {activeGroup !== '全部' ? (
              <>
                <button
                  type="button"
                  className="btn-glass"
                  style={{ height: 30, padding: '0 11px', fontSize: 12.5 }}
                  onClick={openRenameGroup}
                >
                  <Edit3 size={13} />
                  <span>重命名「{activeGroup}」</span>
                </button>
                <button
                  type="button"
                  className="btn-danger"
                  style={{ height: 30, padding: '0 11px', fontSize: 12.5 }}
                  onClick={() => {
                    setGroupFormMode('none');
                    setConfirmDeleteGroup(activeGroup);
                  }}
                >
                  <Trash2 size={13} />
                  <span>删除分组</span>
                </button>
              </>
            ) : (
              <span style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                选中某个分组后可重命名或删除（删除时会保留该组待办并归入「未分组」）
              </span>
            )}
          </div>
        </div>

        {groupFormMode !== 'none' ? (
          <form
            onSubmit={handleGroupFormSubmit}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '8px 10px',
              borderRadius: 'var(--r-control)',
              background: 'var(--glass-subtle-bg)',
              border: '1px solid var(--divider)',
              flexWrap: 'wrap',
            }}
          >
            <input
              className="form-input"
              style={{ height: 34, flex: '1 1 180px', minWidth: 140 }}
              placeholder={groupFormMode === 'add' ? '输入新分组名称' : '输入新名称'}
              aria-label={groupFormMode === 'add' ? '新分组名称' : '重命名分组'}
              value={groupNameInput}
              onChange={(e) => {
                setGroupNameInput(e.target.value);
                if (groupError) setGroupError('');
              }}
              autoFocus
            />
            <button type="submit" className="btn-primary" style={{ height: 34, padding: '0 12px', fontSize: 13 }}>
              <span>{groupFormMode === 'add' ? '创建分组' : '确认重命名'}</span>
            </button>
            <button
              type="button"
              className="btn-glass"
              style={{ height: 34, padding: '0 12px', fontSize: 13 }}
              onClick={() => {
                setGroupFormMode('none');
                setGroupError('');
              }}
            >
              <span>取消</span>
            </button>
            {groupError ? (
              <span role="alert" style={{ fontSize: 12.5, color: 'var(--rose)', width: '100%' }}>
                {groupError}
              </span>
            ) : null}
          </form>
        ) : null}

        {confirmDeleteGroup ? (
          <div
            role="alertdialog"
            aria-label="确认删除分组"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '8px 12px',
              borderRadius: 'var(--r-control)',
              background: 'var(--amber-soft)',
              color: 'var(--amber-ink)',
              fontSize: 13,
              flexWrap: 'wrap',
            }}
          >
            <span>
              确认删除分组「{confirmDeleteGroup}」？
              {affectedCount > 0
                ? `该分组下 ${affectedCount} 条待办将保留并归为「未分组」。`
                : '该分组当前无待办。'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="btn-glass"
                style={{ height: 30, padding: '0 10px', fontSize: 12.5 }}
                onClick={() => setConfirmDeleteGroup(null)}
              >
                <span>取消</span>
              </button>
              <button
                type="button"
                className="btn-danger"
                style={{ height: 30, padding: '0 10px', fontSize: 12.5 }}
                onClick={() => {
                  const target = confirmDeleteGroup;
                  setConfirmDeleteGroup(null);
                  onDeleteGroup(target);
                  setActiveGroup('全部');
                }}
              >
                <span>确认删除</span>
              </button>
            </div>
          </div>
        ) : null}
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
                    {todo.note ? (
                      <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 4 }}>
                        {todo.note}
                      </div>
                    ) : null}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 34, height: 34 }}
                      aria-label={`编辑 ${todo.title}`}
                      onClick={(e) => onEditTodo(todo, e.currentTarget)}
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      style={{ width: 34, height: 34 }}
                      aria-label={`删除 ${todo.title}`}
                      onClick={() => onDeleteTodo(todo.id)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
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
