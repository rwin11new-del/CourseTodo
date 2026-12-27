import React from 'react';
import { motion } from 'framer-motion';
import {
  Calendar,
  Clock,
  CheckSquare,
  BarChart3,
  Settings,
  Plus,
  Sun,
  Moon,
  Monitor,
  ChevronDown,
  Pause,
  Play,
  X,
  PrismMark,
} from '../icons';
import type { NavTab, SemesterOption, ThemePreference } from '../../data/types';
import { SPRING_SNAPPY } from '../motion/springs';

import type { LucideIcon } from 'lucide-react';

export const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: LucideIcon }> = [
  { id: 'today', label: '今天', icon: Clock },
  { id: 'calendar', label: '日历', icon: Calendar },
  { id: 'todos', label: '待办', icon: CheckSquare },
  { id: 'stats', label: '统计', icon: BarChart3 },
  { id: 'settings', label: '设置', icon: Settings },
];

interface AppShellProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  semesters: SemesterOption[];
  activeSemesterId: string;
  onChangeSemester: (id: string) => void;
  themePreference: ThemePreference;
  onCycleTheme: () => void;
  focusSecondsLeft: number | null;
  focusRunning: boolean;
  onToggleFocusRunning: () => void;
  onStopFocus: () => void;
  focusTargetRef: React.RefObject<HTMLDivElement>;
  onOpenNewTodo: (el: HTMLElement) => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  semesters,
  activeSemesterId,
  onChangeSemester,
  themePreference,
  onCycleTheme,
  focusSecondsLeft,
  focusRunning,
  onToggleFocusRunning,
  onStopFocus,
  focusTargetRef,
  onOpenNewTodo,
  children,
}) => {
  const activeTitle = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? '今天';
  const themeLabel =
    themePreference === 'light' ? '日光' : themePreference === 'dark' ? '暗夜' : '自动';
  const ThemeIcon =
    themePreference === 'light' ? Sun : themePreference === 'dark' ? Moon : Monitor;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="desktop-workbench">
      {/* Left glass sidebar */}
      <aside className="sidebar-rail" aria-label="主导航">
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true">
            <PrismMark size={20} />
          </div>
          <span className="brand-name">课迹</span>
        </div>

        <nav className="nav-stack" role="tablist" aria-orientation="vertical">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={item.label}
                title={item.label}
                className={`nav-item pressable ${active ? 'is-active' : ''}`}
                onClick={() => onSelectTab(item.id)}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    className="nav-active-pill"
                    transition={SPRING_SNAPPY}
                  />
                )}
                <Icon size={18} strokeWidth={active ? 2.1 : 1.75} />
                <span className="nav-label">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="nav-item pressable"
            onClick={onCycleTheme}
            aria-label={`切换主题，当前：${themeLabel}`}
            title={`外观：${themeLabel}`}
          >
            <ThemeIcon size={17} strokeWidth={1.8} />
            <span className="sidebar-footer-label" style={{ fontSize: 13 }}>
              外观 · {themeLabel}
            </span>
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="workbench-main">
        <header className="top-toolbar">
          <div className="toolbar-left">
            <h1 className="page-title">{activeTitle}</h1>

            <div className="semester-select-wrap">
              <select
                className="semester-select"
                aria-label="切换学期"
                value={activeSemesterId}
                onChange={(e) => onChangeSemester(e.target.value)}
              >
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.termCode}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} className="semester-chevron" />
            </div>
          </div>

          <div className="toolbar-right">
            <div ref={focusTargetRef} style={{ display: 'inline-flex', alignItems: 'center' }}>
              {focusSecondsLeft !== null ? (
                <div className="focus-pill" role="status" aria-live="polite">
                  <span className="focus-dot" aria-hidden="true" />
                  <span className="tabular-nums">{formatTimer(focusSecondsLeft)}</span>
                  <button
                    type="button"
                    onClick={onToggleFocusRunning}
                    aria-label={focusRunning ? '暂停专注' : '继续专注'}
                    style={{ display: 'inline-flex', padding: 2 }}
                  >
                    {focusRunning ? <Pause size={14} /> : <Play size={14} />}
                  </button>
                  <button
                    type="button"
                    onClick={onStopFocus}
                    aria-label="结束专注"
                    style={{ display: 'inline-flex', padding: 2 }}
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              className="btn-primary pressable toolbar-new-btn"
              onClick={(e) => onOpenNewTodo(e.currentTarget)}
            >
              <Plus size={16} strokeWidth={2.2} />
              <span>新建待办</span>
            </button>
          </div>
        </header>

        <main className="content-stage scroll-contain">
          <div className="content-inner">{children}</div>
        </main>
      </div>

      {/* Responsive compact bottom bar for narrow windows */}
      <nav className="mobile-tab-bar" aria-label="底部导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              className={`mobile-tab-btn ${active ? 'is-active' : ''}`}
              onClick={() => onSelectTab(item.id)}
            >
              <Icon size={18} strokeWidth={active ? 2.1 : 1.75} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
