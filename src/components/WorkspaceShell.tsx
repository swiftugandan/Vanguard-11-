import React, { useEffect, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CalendarCheck,
  Clock,
  Compass,
  Gamepad2,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PenTool,
  Printer,
  RotateCcw,
  Table2,
  X,
} from 'lucide-react';
import type { CandidateProfileDTO } from '../types/vanguard.ts';
import { GoofyFishIcon } from './DoodleBuddy.tsx';

export type WorkspaceView =
  | 'HUB'
  | 'ARENA'
  | 'LESSON'
  | 'PAPER'
  | 'CODEX'
  | 'FORGE'
  | 'VAULT'
  | 'ARCADE'
  | 'PARENT';
export type ParentTab = 'OVERVIEW' | 'HEATMAP' | 'PAPER_BRIDGE' | 'MILESTONES';

interface WorkspaceShellProps {
  view: WorkspaceView;
  parentTab: ParentTab;
  parentUnlocked: boolean;
  hasActivePractice: boolean;
  profile: CandidateProfileDTO | null;
  readyFixCount: number;
  vocabDueCount?: number;
  arcadeEnabled: boolean;
  arcadeTokens: number;
  launchingQuest: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  onNavigateView: (next: WorkspaceView) => void;
  onSelectParentTab: (tab: ParentTab) => void;
  onOpenParentGate: () => void;
  onLockParent: () => void;
  onStartPractice: () => void;
  onStartTour?: () => void;
  onSignOut: () => void;
  breadcrumb: string;
  topBarRight?: React.ReactNode;
  children: React.ReactNode;
}

export const WorkspaceShell: React.FC<WorkspaceShellProps> = ({
  view,
  parentTab,
  parentUnlocked,
  hasActivePractice,
  profile,
  readyFixCount,
  vocabDueCount = 0,
  arcadeEnabled,
  arcadeTokens,
  launchingQuest,
  collapsed,
  onToggleCollapsed,
  onNavigateView,
  onSelectParentTab,
  onOpenParentGate,
  onLockParent,
  onStartPractice,
  onStartTour,
  onSignOut,
  breadcrumb,
  topBarRight,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isStudentMode = view !== 'PARENT';

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  const minutesDone = profile ? Math.floor(profile.dailyActiveSeconds / 60) : 0;
  const goalMinutes = profile ? Math.round(profile.dailyCapSeconds / 60) : 25;
  const goalPct = profile
    ? Math.min(100, Math.round((profile.dailyActiveSeconds / profile.dailyCapSeconds) * 100))
    : 0;

  const navBtnClass = (active: boolean) => {
    if (isStudentMode) {
      return `w-full min-h-[40px] flex items-center ${
        collapsed ? 'justify-center px-2' : 'justify-between px-3'
      } py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer whitespace-nowrap ${
        active
          ? 'bg-[#FEF9C3] text-slate-900 font-bold border-2 border-[#1E293B] shadow-[2px_2px_0_#1E293B]'
          : 'text-slate-700 border-2 border-transparent hover:bg-amber-50/70 hover:text-slate-900'
      }`;
    }
    return `w-full min-h-[40px] flex items-center ${
      collapsed ? 'justify-center px-2' : 'justify-between px-3'
    } py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
      active
        ? 'bg-sky-50 text-[#0284C7] font-semibold'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
    }`;
  };

  const renderSidebarBody = (isMobile = false) => {
    const rail = !isMobile && collapsed;
    return (
      <div
        className={`flex flex-col h-full text-slate-900 ${
          isStudentMode ? 'bg-[#FFFDF7]' : 'bg-white'
        }`}
      >
        {/* Brand Row */}
        <div
          className={`h-14 flex items-center ${
            isStudentMode ? 'border-b-2 border-[#1E293B]' : 'border-b border-slate-200'
          } ${rail ? 'justify-center px-2' : 'justify-between px-4'}`}
        >
          {!rail && (
            <button
              type="button"
              onClick={() => {
                onNavigateView('HUB');
                setMobileOpen(false);
              }}
              className="inline-flex items-center gap-2 font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap cursor-pointer"
            >
              {isStudentMode && <GoofyFishIcon size={22} />}
              <span>Vanguard 11+</span>
            </button>
          )}
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapsed}
              title={rail ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              {rail ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Scrollable Nav Groups */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-6">
          {/* Study Group */}
          <div className="space-y-1">
            {!rail && (
              <div className="px-3 pb-1 text-[11px] font-semibold text-slate-500">Study</div>
            )}
            <button
              type="button"
              onClick={() => {
                onNavigateView('HUB');
                setMobileOpen(false);
              }}
              title="Home"
              className={navBtnClass(view === 'HUB')}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Home className="w-4 h-4 shrink-0" />
                {!rail && <span className="truncate">Home</span>}
              </span>
            </button>

            <button
              type="button"
              disabled={launchingQuest || !profile}
              onClick={() => {
                if (hasActivePractice) {
                  onNavigateView('ARENA');
                } else {
                  onStartPractice();
                }
                setMobileOpen(false);
              }}
              title={hasActivePractice && view !== 'ARENA' ? 'Resume Practice' : 'Practice'}
              className={`${navBtnClass(view === 'ARENA' || view === 'PAPER')} disabled:opacity-50`}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <PenTool className="w-4 h-4 shrink-0" />
                {!rail && (
                  <span className="truncate">
                    {launchingQuest ? 'Starting...' : 'Practice'}
                  </span>
                )}
              </span>
              {!rail && hasActivePractice && view !== 'ARENA' && (
                <span className="text-[11px] font-semibold text-[#0284C7]">Resume</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigateView('FORGE');
                setMobileOpen(false);
              }}
              title="Fix-It List"
              className={navBtnClass(view === 'FORGE')}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <RotateCcw className="w-4 h-4 shrink-0" />
                {!rail && <span className="truncate">Fix-It List</span>}
              </span>
              {!rail && readyFixCount > 0 && (
                <span className="font-mono text-xs font-bold text-amber-700 tabular-nums">
                  {readyFixCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigateView('CODEX');
                setMobileOpen(false);
              }}
              title="Skill Guide"
              className={navBtnClass(view === 'CODEX' || view === 'LESSON')}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <BookOpen className="w-4 h-4 shrink-0" />
                {!rail && <span className="truncate">Skill Guide</span>}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                onNavigateView('VAULT');
                setMobileOpen(false);
              }}
              title="Word Vault"
              className={navBtnClass(view === 'VAULT')}
            >
              <span className="inline-flex items-center gap-2.5 min-w-0">
                <Bookmark className="w-4 h-4 shrink-0 text-[#0284C7]" />
                {!rail && <span className="truncate">Word Vault</span>}
              </span>
              {!rail && vocabDueCount > 0 && (
                <span className="font-mono text-xs font-bold text-amber-700 tabular-nums">
                  {vocabDueCount}
                </span>
              )}
            </button>

            {arcadeEnabled && (
              <button
                type="button"
                onClick={() => {
                  onNavigateView('ARCADE');
                  setMobileOpen(false);
                }}
                title="Goofy Arcade"
                className={navBtnClass(view === 'ARCADE')}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Gamepad2 className="w-4 h-4 shrink-0 text-[#0284C7]" />
                  {!rail && <span className="truncate">Goofy Arcade</span>}
                </span>
                {!rail && (
                  <span className="font-mono text-xs font-bold text-amber-800 tabular-nums">
                    {arcadeTokens}
                  </span>
                )}
              </button>
            )}

            {onStartTour && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onStartTour();
                }}
                title="Getting Started Guide"
                className={navBtnClass(false)}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Compass className="w-4 h-4 shrink-0 text-[#0284C7]" />
                  {!rail && <span className="truncate">Getting Started</span>}
                </span>
              </button>
            )}
          </div>

          {/* Parent Group */}
          <div
            className={`pt-4 space-y-1 ${
              isStudentMode ? 'border-t border-slate-200/90' : 'border-t border-slate-100'
            }`}
          >
            {!rail && (
              <div className="px-3 pb-1 text-[11px] font-semibold text-slate-400">Parent</div>
            )}

            {!parentUnlocked ? (
              <button
                type="button"
                onClick={() => {
                  onOpenParentGate();
                  setMobileOpen(false);
                }}
                title="Parent View (PIN protected)"
                className={navBtnClass(false)}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0">
                  <Lock className="w-4 h-4 shrink-0 text-slate-400" />
                  {!rail && <span className="truncate">Parent View</span>}
                </span>
              </button>
            ) : (
              <>
                {(
                  [
                    ['OVERVIEW', 'Summary', LayoutDashboard],
                    ['HEATMAP', 'Topic Progress', Table2],
                    ['PAPER_BRIDGE', 'Print & Scan', Printer],
                    ['MILESTONES', '2027 Dates', CalendarCheck],
                  ] as const
                ).map(([tabKey, label, Icon]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => {
                      onSelectParentTab(tabKey);
                      setMobileOpen(false);
                    }}
                    title={label}
                    className={navBtnClass(view === 'PARENT' && parentTab === tabKey)}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      {!rail && <span className="truncate">{label}</span>}
                    </span>
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => {
                    onLockParent();
                    setMobileOpen(false);
                  }}
                  title="Lock Parent View"
                  className={`w-full flex items-center ${
                    rail ? 'justify-center px-2' : 'gap-2.5 px-3'
                  } py-2 rounded-xl text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap mt-2`}
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  {!rail && <span>Lock Parent View</span>}
                </button>
              </>
            )}
          </div>
        </nav>

        {/* Quiet Sidebar Footer: Today's Goal + Sign Out */}
        <div
          className={`p-3.5 space-y-3 ${
            isStudentMode ? 'border-t-2 border-[#1E293B]' : 'border-t border-slate-200'
          }`}
        >
          {profile && !rail && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                  <Clock className="w-3 h-3 text-[#0284C7]" />
                  Today’s Goal
                </span>
                <span className="font-mono tabular-nums font-medium">
                  {minutesDone}/{goalMinutes}m
                </span>
              </div>
              <div
                className={`h-2 w-full rounded-full overflow-hidden ${
                  isStudentMode
                    ? 'bg-white border-[1.5px] border-[#1E293B]'
                    : 'bg-slate-100'
                }`}
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    goalPct >= 100 ? 'bg-emerald-500' : 'bg-[#0284C7]'
                  }`}
                  style={{ width: `${goalPct}%` }}
                />
              </div>
            </div>
          )}

          <div
            className={`flex items-center ${
              rail ? 'justify-center' : 'justify-between gap-2'
            } text-xs text-slate-500`}
          >
            {!rail && (
              <span className="font-semibold text-slate-800 truncate">
                {profile?.callsign ?? 'Student'}
              </span>
            )}
            <button
              type="button"
              onClick={onSignOut}
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex items-center gap-1.5 rounded-xl p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              {!rail && <span>Sign out</span>}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className={`print-shell-root min-h-screen text-slate-900 flex ${
        isStudentMode ? 'student-sketchbook-bg' : 'bg-[#F7F8FA]'
      }`}
    >
      {/* Desktop Persistent Sidebar */}
      <aside
        className={`no-print hidden lg:flex flex-col shrink-0 sticky top-0 h-screen transition-[width] duration-150 ${
          isStudentMode ? 'border-r-2 border-[#1E293B]' : 'border-r border-slate-200'
        } ${collapsed ? 'w-[68px]' : 'w-[248px]'}`}
      >
        {renderSidebarBody(false)}
      </aside>

      {/* Mobile Slide-Over Sidebar */}
      {mobileOpen && (
        <div className="no-print lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside
            className={`relative z-10 w-[264px] max-w-[82vw] h-full shadow-xl ${
              isStudentMode ? 'border-r-2 border-[#1E293B]' : 'border-r border-slate-200'
            }`}
          >
            {renderSidebarBody(true)}
          </aside>
        </div>
      )}

      {/* Unified Main Viewport */}
      <div className="print-shell-main flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Bar */}
        <header
          className={`no-print sticky top-0 z-30 h-14 px-4 sm:px-6 flex items-center justify-between gap-4 ${
            isStudentMode
              ? 'border-b-2 border-[#1E293B] bg-[#FFFDF7]/95 backdrop-blur-xs'
              : 'border-b border-slate-200 bg-white/95 backdrop-blur-xs'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer shrink-0"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-slate-900 truncate">{breadcrumb}</div>
          </div>

          {topBarRight && <div className="flex items-center gap-3 shrink-0">{topBarRight}</div>}
        </header>

        {/* Active Page Canvas */}
        <main className="print-shell-content flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
};
