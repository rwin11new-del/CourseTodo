import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CheckSquare,
  BarChart3,
  Settings,
  Plus,
  Sun,
  Moon,
  Monitor,
  Pause,
  Play,
  X,
} from '../icons';
import type { NavTab, ThemePreference } from '../../data/types';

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
  themePreference: ThemePreference;
  onCycleTheme: () => void;
  focusSecondsLeft: number | null;
  focusRunning: boolean;
  onToggleFocusRunning: () => void;
  onStopFocus: () => void;
  focusTargetRef: React.RefObject<HTMLDivElement>;
  onOpenNewTodo: (el: HTMLElement) => void;
  topNotice?: string | null;
  onDismissTopNotice?: () => void;
  children: React.ReactNode;
}

const NAV_UI_STORAGE_KEY = 'course-todo.nav-ui.v1';

function loadNavUiState(): { sidebarCollapsed: boolean; mobileNavHidden: boolean } {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { sidebarCollapsed: false, mobileNavHidden: false };
    }
    const raw = window.localStorage.getItem(NAV_UI_STORAGE_KEY);
    if (!raw) return { sidebarCollapsed: false, mobileNavHidden: false };
    const parsed = JSON.parse(raw) as { sidebarCollapsed?: unknown; mobileNavHidden?: unknown };
    return {
      sidebarCollapsed: Boolean(parsed?.sidebarCollapsed),
      mobileNavHidden: Boolean(parsed?.mobileNavHidden),
    };
  } catch {
    return { sidebarCollapsed: false, mobileNavHidden: false };
  }
}

function saveNavUiState(state: { sidebarCollapsed: boolean; mobileNavHidden: boolean }) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(NAV_UI_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore storage errors
  }
}

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  themePreference,
  onCycleTheme,
  focusSecondsLeft,
  focusRunning,
  onToggleFocusRunning,
  onStopFocus,
  focusTargetRef,
  onOpenNewTodo,
  topNotice,
  onDismissTopNotice,
  children,
}) => {
  const sidebarTabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [navUi, setNavUi] = useState(loadNavUiState);
  const { sidebarCollapsed, mobileNavHidden } = navUi;

  useEffect(() => {
    saveNavUiState(navUi);
  }, [navUi]);

  const toggleSidebar = () =>
    setNavUi((prev) => ({ ...prev, sidebarCollapsed: !prev.sidebarCollapsed }));
  const toggleMobileNav = () =>
    setNavUi((prev) => ({ ...prev, mobileNavHidden: !prev.mobileNavHidden }));
  const prefersReduced = useReducedMotion();
  const navLensTransition = prefersReduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 420, damping: 30, mass: 0.72 };
  const navIconTransition = prefersReduced
    ? { duration: 0 }
    : { type: 'spring' as const, stiffness: 460, damping: 24, mass: 0.6 };
  const activeNavIdx = Math.max(
    0,
    NAV_ITEMS.findIndex((i) => i.id === activeTab)
  );

  const handleSidebarKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    const focusedIdx = sidebarTabRefs.current.indexOf(
      document.activeElement as HTMLButtonElement
    );
    const baseIdx = focusedIdx !== -1 ? focusedIdx : activeNavIdx;

    let nextIdx: number | null = null;
    if (e.key === 'ArrowDown') {
      nextIdx = (baseIdx + 1) % NAV_ITEMS.length;
    } else if (e.key === 'ArrowUp') {
      nextIdx = (baseIdx - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = NAV_ITEMS.length - 1;
    }
    if (nextIdx === null) return;
    e.preventDefault();
    const targetIdx = nextIdx;
    onSelectTab(NAV_ITEMS[targetIdx].id);
    sidebarTabRefs.current[targetIdx]?.focus();
  };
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
    <div
      className={`desktop-workbench ${sidebarCollapsed ? 'is-sidebar-collapsed' : ''} ${mobileNavHidden ? 'is-mobile-nav-hidden' : ''}`}
    >
      {/* Left glass sidebar */}
      <aside className="sidebar-rail" aria-label="主导航">
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true">
            <img
              src="/brand-logo.png"
              alt=""
              className="brand-mark-img"
              width={36}
              height={36}
              decoding="async"
              draggable={false}
            />
          </div>
          <span className="brand-name">课迹</span>
          <button
            type="button"
            className="btn-icon sidebar-collapse-btn pressable"
            aria-label={sidebarCollapsed ? '展开导航栏' : '折叠导航栏'}
            aria-expanded={!sidebarCollapsed}
            title={sidebarCollapsed ? '展开导航栏' : '折叠导航栏'}
            onClick={toggleSidebar}
          >
            {sidebarCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        </div>

        <nav
          className="nav-stack"
          role="tablist"
          aria-orientation="vertical"
          aria-label="页面切换"
          onKeyDown={handleSidebarKeyDown}
        >
          {NAV_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  sidebarTabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                aria-label={item.label}
                title={item.label}
                className={`nav-item pressable ${active ? 'is-active' : ''}`}
                onClick={() => onSelectTab(item.id)}
              >
                {active && (
                  <motion.span
                    layoutId="sidebar-active-pill"
                    className="nav-active-pill"
                    transition={navLensTransition}
                  />
                )}
                <motion.span
                  className="nav-item-icon"
                  animate={{ scale: active && !prefersReduced ? 1.08 : 1 }}
                  transition={navIconTransition}
                >
                  <Icon size={18} strokeWidth={active ? 2.15 : 1.75} />
                </motion.span>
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
        <header className="top-toolbar" style={{ justifyContent: 'flex-end' }}>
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
          <div className="content-inner">
            {topNotice ? (
              <div
                className="exams-notice-banner global-timetable-notice"
                role="status"
                aria-live="polite"
              >
                <AlertTriangle size={15} aria-hidden="true" style={{ flexShrink: 0 }} />
                <span className="exams-notice-text">{topNotice}</span>
                {onDismissTopNotice ? (
                  <button
                    type="button"
                    className="btn-icon exams-notice-close"
                    aria-label="关闭课表数据修复提示"
                    onClick={onDismissTopNotice}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ) : null}
            {children}
          </div>
        </main>
      </div>

      {/* Responsive floating liquid glass bottom bar for narrow windows */}
      {!mobileNavHidden ? (
        <nav className="mobile-tab-bar" aria-label="底部导航">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                className={`mobile-tab-btn ${active ? 'is-active' : ''}`}
                onClick={() => onSelectTab(item.id)}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-active-pill"
                    className="mobile-active-pill"
                    aria-hidden="true"
                    transition={navLensTransition}
                  />
                )}
                <motion.span
                  className="nav-item-icon"
                  animate={{ scale: active && !prefersReduced ? 1.08 : 1 }}
                  transition={navIconTransition}
                >
                  <Icon size={18} strokeWidth={active ? 2.15 : 1.75} />
                </motion.span>
                <span className="mobile-tab-label">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            className="mobile-nav-hide-btn"
            aria-label="隐藏底栏"
            aria-expanded="true"
            title="隐藏底栏"
            onClick={toggleMobileNav}
          >
            <ChevronDown size={15} />
          </button>
        </nav>
      ) : (
        <button
          type="button"
          className="mobile-nav-restore-btn pressable"
          aria-label="展开底栏"
          aria-expanded="false"
          title="展开底栏"
          onClick={toggleMobileNav}
        >
          <ChevronUp size={15} />
          <span>导航</span>
        </button>
      )}
    </div>
  );
};
