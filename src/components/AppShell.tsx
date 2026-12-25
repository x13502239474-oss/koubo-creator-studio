import { useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  FileEdit,
  MonitorPlay,
  Clapperboard,
  Lightbulb,
  Wand2,
  Video,
  Mic,
  FolderKanban,
  Settings,
  MoreHorizontal,
  Sun,
  Moon,
  WifiOff,
  Download,
  RefreshCw,
  X,
} from 'lucide-react';
import type { NavTab } from '../types';

interface NavItem {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
}

const ALL_NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: '创作工作台', shortLabel: '工作台', icon: LayoutDashboard },
  { id: 'editor', label: '脚本编辑', shortLabel: '脚本', icon: FileEdit },
  { id: 'teleprompter', label: '专业提词器', shortLabel: '提词', icon: MonitorPlay },
  { id: 'storyboard', label: '分镜脚手架', shortLabel: '分镜', icon: Clapperboard },
  { id: 'library', label: '灵感素材库', shortLabel: '素材库', icon: Lightbulb },
  { id: 'generator', label: '脚本生成器', shortLabel: '生成器', icon: Wand2 },
  { id: 'shooting', label: '拍摄工作台', shortLabel: '拍摄', icon: Video },
  { id: 'rehearsal', label: '口播排练', shortLabel: '排练', icon: Mic },
  { id: 'scripts', label: '我的脚本', shortLabel: '脚本库', icon: FolderKanban },
  { id: 'settings', label: '设置与备份', shortLabel: '设置', icon: Settings },
];

const MOBILE_PRIMARY_IDS: NavTab[] = ['dashboard', 'editor', 'teleprompter', 'storyboard', 'library'];
const MOBILE_MORE_IDS: NavTab[] = ['generator', 'shooting', 'rehearsal', 'scripts', 'settings'];

interface AppShellProps {
  activeTab: NavTab;
  onNavigate: (tab: NavTab) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  isOffline: boolean;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  needRefresh: boolean;
  onRefreshPwa: () => void;
  hideChrome?: boolean;
  children: ReactNode;
}

export function AppShell({
  activeTab,
  onNavigate,
  theme,
  onToggleTheme,
  isOffline,
  canInstallPwa,
  onInstallPwa,
  needRefresh,
  onRefreshPwa,
  hideChrome = false,
  children,
}: AppShellProps) {
  const [moreOpen, setMoreOpen] = useState(false);

  if (hideChrome) {
    return <div className="min-h-screen w-full">{children}</div>;
  }

  const mobilePrimary = MOBILE_PRIMARY_IDS.map(
    (id) => ALL_NAV_ITEMS.find((n) => n.id === id)!
  );
  const mobileMore = MOBILE_MORE_IDS.map((id) => ALL_NAV_ITEMS.find((n) => n.id === id)!);
  const isMoreActive = MOBILE_MORE_IDS.includes(activeTab);

  return (
    <div className="min-h-screen flex bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 xl:w-64 shrink-0 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] sticky top-0 h-screen">
        <div className="px-4 py-4 border-b border-[var(--border-subtle)] flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#0B1324] border border-blue-500/50 flex items-center justify-center shrink-0">
            <MonitorPlay className="w-5 h-5 text-orange-500" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm tracking-tight truncate">口播大师</div>
            <div className="text-[11px] text-[var(--text-muted)] tracking-wide uppercase">
              Creator Studio
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5" aria-label="主导航">
          {ALL_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isTeleprompter = item.id === 'teleprompter';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? isTeleprompter
                      ? 'bg-[var(--brand-accent)] text-white'
                      : 'bg-[var(--brand-blue)] text-white'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-2)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[var(--border-subtle)] space-y-2">
          {isOffline && (
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-md bg-amber-500/15 text-amber-500 text-xs">
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
              <span>离线模式 · 本地数据正常可用</span>
            </div>
          )}
          {needRefresh && (
            <button
              type="button"
              onClick={onRefreshPwa}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              发现新版本，点击刷新更新
            </button>
          )}
          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg btn-secondary text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              安装到桌面 / 主屏幕
            </button>
          )}
          <button
            type="button"
            onClick={onToggleTheme}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg btn-secondary text-xs font-medium"
          >
            <span className="flex items-center gap-2">
              {theme === 'dark' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {theme === 'dark' ? '深色专业模式' : '浅色清爽模式'}
            </span>
            <span className="text-[var(--text-muted)]">切换</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 bg-[var(--bg-surface)]/95 backdrop-blur border-b border-[var(--border-subtle)] pt-safe">
          <div className="h-12 px-3.5 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="flex items-center gap-2 min-w-0"
            >
              <div className="w-7 h-7 rounded-md bg-[#0B1324] border border-blue-500/50 flex items-center justify-center shrink-0">
                <MonitorPlay className="w-4 h-4 text-orange-500" />
              </div>
              <span className="font-bold text-sm truncate">口播大师</span>
              <span className="text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-surface-2)] text-[var(--text-muted)] truncate">
                {ALL_NAV_ITEMS.find((i) => i.id === activeTab)?.shortLabel}
              </span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {isOffline && (
                <span
                  className="px-2 py-1 rounded text-[11px] bg-amber-500/15 text-amber-500 flex items-center gap-1"
                  title="当前处于离线状态"
                >
                  <WifiOff className="w-3 h-3" />
                  离线
                </span>
              )}
              {needRefresh && (
                <button
                  type="button"
                  onClick={onRefreshPwa}
                  className="px-2 py-1 rounded text-[11px] bg-emerald-600 text-white flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" />
                  更新
                </button>
              )}
              {canInstallPwa && (
                <button
                  type="button"
                  onClick={onInstallPwa}
                  className="px-2 py-1 rounded text-[11px] btn-secondary flex items-center gap-1"
                >
                  <Download className="w-3 h-3" />
                  安装
                </button>
              )}
              <button
                type="button"
                onClick={onToggleTheme}
                className="p-2 rounded-lg btn-secondary"
                aria-label="切换浅色或深色主题"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                className={`p-2 rounded-lg ${
                  isMoreActive ? 'bg-[var(--brand-blue)] text-white' : 'btn-secondary'
                }`}
                aria-label="展开更多功能"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--bg-surface)]/95 backdrop-blur border-t border-[var(--border-subtle)] pb-safe"
        aria-label="移动端底部导航"
      >
        <div className="grid grid-cols-5 h-14">
          {mobilePrimary.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            const isTele = item.id === 'teleprompter';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onNavigate(item.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  active
                    ? isTele
                      ? 'text-[var(--brand-accent)]'
                      : 'text-[var(--brand-blue)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile "More" Drawer */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/60 flex items-end" onClick={() => setMoreOpen(false)}>
          <div
            className="w-full rounded-t-2xl studio-surface p-4 pb-safe"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--border-subtle)]">
              <span className="font-semibold text-sm">更多创作模块</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)]"
                aria-label="关闭菜单"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pb-2">
              {mobileMore.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      onNavigate(item.id);
                    }}
                    className={`flex items-center gap-2.5 p-3 rounded-xl text-left text-sm font-medium min-h-[48px] ${
                      active ? 'bg-[var(--brand-blue)] text-white' : 'studio-surface-2'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
