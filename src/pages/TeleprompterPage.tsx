import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Maximize2,
  Minimize2,
  FlipHorizontal2,
  SlidersHorizontal,
  X,
  ChevronLeft,
  ChevronRight,
  Sun,
  Eye,
  Lock,
  AlertTriangle,
  ArrowLeft,
  Timer,
} from 'lucide-react';
import type { MirrorMode, ScriptRecord, TeleprompterSettings } from '../types';
import {
  analyzeScriptDuration,
  formatDuration,
  stripNonSpokenCues,
} from '../utils/scriptUtils';
import { FormattedScriptText } from '../components/FormattedScriptText';
import { useWakeLock } from '../hooks/useWakeLock';

interface TeleprompterPageProps {
  scripts: ScriptRecord[];
  activeScript?: ScriptRecord;
  settings: TeleprompterSettings;
  wordsPerMin: number;
  onSelectScript: (scriptId: string) => void;
  onUpdateSettings: (next: TeleprompterSettings) => void;
  onExit: () => void;
  onImmersiveChange: (immersive: boolean) => void;
}

const MIRROR_CYCLE: MirrorMode[] = ['none', 'horizontal', 'vertical', 'both'];
const MIRROR_LABELS: Record<MirrorMode, string> = {
  none: '正常显示',
  horizontal: '水平镜像',
  vertical: '垂直翻转',
  both: '水平+垂直翻转',
};

const COLOR_PRESETS = [
  { name: '黑底白字（标准）', bg: '#050811', text: '#F8FAFC' },
  { name: '纯黑高对比（提词玻璃）', bg: '#000000', text: '#FFFFFF' },
  { name: '白底黑字（日间）', bg: '#FFFFFF', text: '#0B1324' },
  { name: '深蓝护眼', bg: '#0B1324', text: '#E2E8F0' },
];

function isDarkHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return true;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 135;
}

export function TeleprompterPage({
  scripts,
  activeScript,
  settings,
  wordsPerMin,
  onSelectScript,
  onUpdateSettings,
  onExit,
  onImmersiveChange,
}: TeleprompterPageProps) {
  const [immersive, setImmersive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [progress, setProgress] = useState(0); // 0 to 1
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const sectionNodeRefs = useRef<Array<HTMLDivElement | null>>([]);
  const scrollFloatRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);
  const hideHudTimerRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchMovedRef = useRef(false);

  const wakeLock = useWakeLock();

  const updateSetting = useCallback(
    <K extends keyof TeleprompterSettings>(key: K, value: TeleprompterSettings[K]) => {
      onUpdateSettings({ ...settings, [key]: value });
    },
    [onUpdateSettings, settings]
  );

  // Inform parent shell when immersive fullscreen mode toggles
  useEffect(() => {
    onImmersiveChange(immersive);
    return () => onImmersiveChange(false);
  }, [immersive, onImmersiveChange]);

  // Acquire Wake Lock when entering teleprompter
  useEffect(() => {
    void wakeLock.requestLock();
    return () => {
      void wakeLock.releaseLock();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const syncProgressFromScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const ratio = Math.max(0, Math.min(1, el.scrollTop / maxScroll));
    setProgress(ratio);

    // Determine which section crosses the central reading line (~38% height)
    const readingY = el.scrollTop + el.clientHeight * 0.38;
    let foundIdx = 0;
    sectionNodeRefs.current.forEach((node, idx) => {
      if (node && node.offsetTop <= readingY) {
        foundIdx = idx;
      }
    });
    setActiveSectionIndex(foundIdx);
  }, []);

  // Delta-time based requestAnimationFrame scroll engine (refresh-rate independent!)
  useEffect(() => {
    if (!isPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastFrameTimeRef.current = null;
      return;
    }

    const el = scrollContainerRef.current;
    if (!el) return;
    scrollFloatRef.current = el.scrollTop;

    const tick = (now: number) => {
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const dtSec = Math.min(0.1, (now - lastFrameTimeRef.current) / 1000);
      lastFrameTimeRef.current = now;

      const container = scrollContainerRef.current;
      if (!container) return;

      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      scrollFloatRef.current += settings.speed * dtSec;

      if (scrollFloatRef.current >= maxScroll) {
        scrollFloatRef.current = maxScroll;
        container.scrollTop = maxScroll;
        syncProgressFromScroll();
        setIsPlaying(false);
        setControlsVisible(true);
        return;
      }

      container.scrollTop = scrollFloatRef.current;
      syncProgressFromScroll();
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      lastFrameTimeRef.current = null;
    };
  }, [isPlaying, settings.speed, syncProgressFromScroll]);

  // Auto-hide HUD controls while playing
  const bumpControlsVisibility = useCallback(() => {
    setControlsVisible(true);
    if (hideHudTimerRef.current) window.clearTimeout(hideHudTimerRef.current);
    if (isPlaying && !drawerOpen) {
      hideHudTimerRef.current = window.setTimeout(() => {
        setControlsVisible(false);
      }, 3500);
    }
  }, [drawerOpen, isPlaying]);

  useEffect(() => {
    if (isPlaying && !drawerOpen) {
      hideHudTimerRef.current = window.setTimeout(() => setControlsVisible(false), 3000);
    } else {
      setControlsVisible(true);
    }
    return () => {
      if (hideHudTimerRef.current) window.clearTimeout(hideHudTimerRef.current);
    };
  }, [isPlaying, drawerOpen]);

  // Pre-shoot countdown timer
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      setIsPlaying(true);
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(t);
  }, [countdown]);

  const handleTogglePlay = useCallback(() => {
    if (countdown !== null) {
      setCountdown(null);
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
      setControlsVisible(true);
    } else {
      const el = scrollContainerRef.current;
      const atStart = !el || el.scrollTop < 12;
      if (atStart && settings.countdownSec > 0) {
        setCountdown(settings.countdownSec);
      } else {
        setIsPlaying(true);
      }
    }
  }, [countdown, isPlaying, settings.countdownSec]);

  const handleRestart = useCallback(() => {
    setIsPlaying(false);
    setCountdown(null);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
      scrollFloatRef.current = 0;
    }
    syncProgressFromScroll();
    setControlsVisible(true);
  }, [syncProgressFromScroll]);

  const handleNudge = useCallback(
    (deltaPx: number) => {
      const el = scrollContainerRef.current;
      if (!el) return;
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      const next = Math.max(0, Math.min(maxScroll, el.scrollTop + deltaPx));
      el.scrollTop = next;
      scrollFloatRef.current = next;
      syncProgressFromScroll();
    },
    [syncProgressFromScroll]
  );

  const handleSeekRatio = (ratio: number) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    const next = maxScroll * Math.max(0, Math.min(1, ratio));
    el.scrollTop = next;
    scrollFloatRef.current = next;
    syncProgressFromScroll();
  };

  const handleJumpToSection = (index: number) => {
    const el = scrollContainerRef.current;
    const node = sectionNodeRefs.current[index];
    if (!el || !node) return;
    const target = Math.max(0, node.offsetTop - el.clientHeight * 0.32);
    el.scrollTop = target;
    scrollFloatRef.current = target;
    syncProgressFromScroll();
  };

  const handleToggleFullscreen = useCallback(async () => {
    if (!immersive) {
      setImmersive(true);
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Fallback to pure CSS immersive full-viewport mode
      }
    } else {
      setImmersive(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch {
        // Ignore
      }
    }
  }, [immersive]);

  const handleCycleMirror = useCallback(() => {
    const idx = MIRROR_CYCLE.indexOf(settings.mirrorMode);
    const next = MIRROR_CYCLE[(idx + 1) % MIRROR_CYCLE.length];
    updateSetting('mirrorMode', next);
  }, [settings.mirrorMode, updateSetting]);

  // Desktop keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        handleNudge(-140);
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        handleNudge(140);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        updateSetting('speed', Math.max(10, settings.speed - 8));
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        updateSetting('speed', Math.min(260, settings.speed + 8));
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRestart();
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleCycleMirror();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void handleToggleFullscreen();
      } else if (e.code === 'Escape') {
        if (drawerOpen) {
          setDrawerOpen(false);
        } else if (immersive) {
          void handleToggleFullscreen();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    drawerOpen,
    handleCycleMirror,
    handleNudge,
    handleRestart,
    handleToggleFullscreen,
    handleTogglePlay,
    immersive,
    settings.speed,
    updateSetting,
  ]);

  // Reading stats
  const readingStats = useMemo(() => {
    if (!activeScript) return { totalChars: 0, remainingChars: 0, remainingSec: 0 };
    const analysis = analyzeScriptDuration(activeScript.sections, wordsPerMin);
    const remainingRatio = Math.max(0, 1 - progress);
    return {
      totalChars: analysis.totalChars,
      remainingChars: Math.round(analysis.totalChars * remainingRatio),
      remainingSec: Math.round(analysis.totalEstimatedSec * remainingRatio),
    };
  }, [activeScript, progress, wordsPerMin]);

  const mirrorClass =
    settings.mirrorMode === 'horizontal'
      ? 'mirror-horizontal'
      : settings.mirrorMode === 'vertical'
        ? 'mirror-vertical'
        : settings.mirrorMode === 'both'
          ? 'mirror-both'
          : '';

  const darkBg = isDarkHex(settings.bgColor);

  const stageHeightClass = immersive
    ? 'fixed inset-0 z-[70] h-[100dvh] w-screen'
    : 'relative rounded-xl overflow-hidden border border-[var(--border-subtle)] h-[72dvh] min-h-[460px]';

  return (
    <div className={immersive ? '' : 'space-y-3'}>
      {/* Non-immersive Top Bar */}
      {!immersive && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <select
              value={activeScript?.id ?? ''}
              onChange={(e) => {
                handleRestart();
                onSelectScript(e.target.value);
              }}
              className="flex-1 max-w-md px-3 py-2 rounded-lg studio-input text-sm font-semibold min-h-[40px]"
              aria-label="选择提词脚本"
            >
              {scripts.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleToggleFullscreen()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg btn-accent text-xs font-semibold shrink-0 min-h-[40px]"
            >
              <Maximize2 className="w-4 h-4" />
              全屏提词
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md ${
                wakeLock.active
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'bg-amber-500/15 text-amber-400'
              }`}
              title={wakeLock.error ?? '屏幕常亮状态'}
            >
              {wakeLock.active ? (
                <>
                  <Lock className="w-3.5 h-3.5" />
                  屏幕常亮已开启
                </>
              ) : (
                <>
                  <AlertTriangle className="w-3.5 h-3.5" />
                  {wakeLock.supported ? '待激活常亮' : '需手动防锁屏'}
                </>
              )}
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg btn-secondary font-medium min-h-[36px]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              排版与镜像设置
            </button>
          </div>
        </div>
      )}

      {/* Wake Lock Honest Notice when unsupported */}
      {!immersive && wakeLock.error && (
        <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 px-3.5 py-2 text-xs text-amber-300">
          {wakeLock.error}
        </div>
      )}

      {/* Teleprompter Stage */}
      <div
        ref={stageRef}
        className={`${stageHeightClass} select-none flex flex-col`}
        style={{ backgroundColor: settings.bgColor, color: settings.textColor }}
        onMouseMove={bumpControlsVisibility}
      >
        {/* Top HUD (never mirrored!) */}
        <div
          className={`absolute top-0 left-0 right-0 z-30 pt-safe transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-gradient-to-b from-black/80 via-black/45 to-transparent text-white">
            <div className="flex items-center gap-2 min-w-0">
              {immersive && (
                <button
                  type="button"
                  onClick={() => void handleToggleFullscreen()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-medium min-h-[36px]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  退出全屏
                </button>
              )}
              <span className="text-xs font-medium truncate opacity-90">
                {activeScript?.title ?? '未选择脚本'}
              </span>
            </div>

            {settings.showStats && (
              <div className="hidden sm:flex items-center gap-3 text-xs text-slate-200 bg-black/40 px-3 py-1 rounded-full">
                <span>进度 {Math.round(progress * 100)}%</span>
                <span>剩余 {readingStats.remainingChars} 字</span>
                <span>约 {formatDuration(readingStats.remainingSec)}</span>
              </div>
            )}

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCycleMirror}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs min-h-[36px] ${
                  settings.mirrorMode !== 'none'
                    ? 'bg-orange-500 text-white'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
                title="快捷键 M 切换镜像"
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{MIRROR_LABELS[settings.mirrorMode]}</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen((v) => !v)}
                className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white min-h-[36px]"
                aria-label="打开提词设置"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => void handleToggleFullscreen()}
                className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white min-h-[36px]"
                aria-label={immersive ? '退出全屏' : '进入全屏'}
                title="快捷键 F 切换全屏"
              >
                {immersive || isFullscreen ? (
                  <Minimize2 className="w-4 h-4" />
                ) : (
                  <Maximize2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* Section Quick Jump Bar */}
          {settings.showSectionNav && activeScript && activeScript.sections.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto px-3 pb-2">
              {activeScript.sections.map((sec, idx) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => handleJumpToSection(idx)}
                  className={`px-2.5 py-1 rounded-full text-[11px] shrink-0 transition-colors ${
                    activeSectionIndex === idx
                      ? 'bg-orange-500 text-white font-semibold'
                      : 'bg-black/50 text-slate-200 hover:bg-black/75'
                  }`}
                >
                  {idx + 1}. {sec.title}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Central Reading Guide Line & Highlight Band */}
        {settings.showCurrentHighlight && (
          <div
            className="pointer-events-none absolute left-0 right-0 z-10"
            style={{
              top: '35%',
              height: `${Math.round(settings.fontSize * settings.lineHeight * 1.15)}px`,
              backgroundColor: darkBg ? 'rgba(59, 130, 246, 0.14)' : 'rgba(29, 78, 216, 0.08)',
              borderTop: '1px solid rgba(249, 115, 22, 0.35)',
              borderBottom: '1px solid rgba(249, 115, 22, 0.35)',
            }}
          />
        )}
        {settings.showReadingLine && (
          <div
            className="pointer-events-none absolute left-0 right-0 z-20 flex items-center"
            style={{ top: '38%' }}
          >
            <div className="w-3 h-3 rotate-45 bg-orange-500 -ml-1.5 shadow" />
            <div className="flex-1 h-[2px] bg-orange-500/65" />
            <div className="w-3 h-3 rotate-45 bg-orange-500 -mr-1.5 shadow" />
          </div>
        )}

        {/* Top & Bottom Edge Fade Masks */}
        {settings.showEdgeFade && (
          <>
            <div
              className="pointer-events-none absolute top-0 left-0 right-0 h-24 z-10"
              style={{
                background: `linear-gradient(to bottom, ${settings.bgColor}, transparent)`,
              }}
            />
            <div
              className="pointer-events-none absolute bottom-0 left-0 right-0 h-28 z-10"
              style={{
                background: `linear-gradient(to top, ${settings.bgColor}, transparent)`,
              }}
            />
          </>
        )}

        {/* Scrollable Mirrored Content Viewport */}
        <div
          ref={scrollContainerRef}
          onScroll={() => {
            if (!isPlaying && scrollContainerRef.current) {
              scrollFloatRef.current = scrollContainerRef.current.scrollTop;
            }
            syncProgressFromScroll();
          }}
          onClick={() => {
            if (touchMovedRef.current) {
              touchMovedRef.current = false;
              return;
            }
            handleTogglePlay();
          }}
          onTouchStart={(e) => {
            touchStartYRef.current = e.touches[0]?.clientY ?? null;
            touchMovedRef.current = false;
            if (longPressTimerRef.current) window.clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = window.setTimeout(() => {
              setControlsVisible(true);
              setDrawerOpen(true);
            }, 650);
          }}
          onTouchMove={(e) => {
            if (longPressTimerRef.current) {
              window.clearTimeout(longPressTimerRef.current);
              longPressTimerRef.current = null;
            }
            const curY = e.touches[0]?.clientY;
            if (touchStartYRef.current !== null && curY !== undefined) {
              if (Math.abs(curY - touchStartYRef.current) > 10) {
                touchMovedRef.current = true;
                bumpControlsVisibility();
              }
            }
          }}
          onTouchEnd={() => {
            if (longPressTimerRef.current) {
              window.clearTimeout(longPressTimerRef.current);
              longPressTimerRef.current = null;
            }
            touchStartYRef.current = null;
          }}
          className="flex-1 overflow-y-auto overscroll-contain relative z-0"
        >
          {/* Mirror ONLY applies to text content, never UI controls */}
          <div className={`mx-auto ${mirrorClass}`} style={{ maxWidth: `${settings.maxWidthPercent}%` }}>
            <div
              style={{
                paddingLeft: `${settings.paddingX}px`,
                paddingRight: `${settings.paddingX}px`,
                paddingTop: `${Math.max(settings.paddingY, 160)}px`,
                paddingBottom: '65vh',
                fontSize: `${settings.fontSize}px`,
                fontWeight: settings.fontWeight,
                lineHeight: settings.lineHeight,
                letterSpacing: `${settings.letterSpacing}px`,
                textAlign: settings.textAlign,
              }}
            >
              {!activeScript ? (
                <p className="opacity-60 text-center text-lg">请先选择或创建一条口播脚本</p>
              ) : (
                activeScript.sections.map((sec, idx) => {
                  const hasText = stripNonSpokenCues(sec.content).length > 0 || sec.content.trim().length > 0;
                  if (!hasText) return null;
                  const isCurrent = idx === activeSectionIndex;

                  return (
                    <div
                      key={sec.id}
                      ref={(el) => {
                        sectionNodeRefs.current[idx] = el;
                      }}
                      className={`mb-10 transition-opacity duration-200 ${
                        settings.showCurrentHighlight && !isCurrent ? 'opacity-55' : 'opacity-100'
                      }`}
                    >
                      <div
                        className="font-semibold uppercase tracking-wider mb-3"
                        style={{
                          fontSize: `${Math.max(14, Math.round(settings.fontSize * 0.42))}px`,
                          color: '#F97316',
                        }}
                      >
                        【{sec.title}】
                      </div>
                      <div className="whitespace-pre-wrap break-words">
                        <FormattedScriptText
                          text={sec.content}
                          showCues={settings.showCues}
                          darkBackground={darkBg}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Countdown Overlay */}
        {countdown !== null && (
          <div className="absolute inset-0 z-40 bg-black/75 flex flex-col items-center justify-center text-white">
            <div className="text-xs uppercase tracking-widest text-orange-400 mb-2">
              准备看镜头 · 即将开始滚动
            </div>
            <div className="text-8xl font-black tabular-nums">{countdown}</div>
            <button
              type="button"
              onClick={() => setCountdown(null)}
              className="mt-6 px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-xs"
            >
              取消倒计时
            </button>
          </div>
        )}

        {/* Bottom Floating Control Dock (never mirrored!) */}
        <div
          className={`absolute bottom-0 left-0 right-0 z-30 pb-safe transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="bg-black/80 backdrop-blur border-t border-white/15 px-3.5 py-3 text-white space-y-2.5">
            {/* Scrubber Bar */}
            <div className="flex items-center gap-2.5 text-[11px] text-slate-300">
              <span className="tabular-nums w-9">{Math.round(progress * 100)}%</span>
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                onChange={(e) => handleSeekRatio(Number(e.target.value) / 1000)}
                className="flex-1 accent-orange-500 h-2"
                aria-label="提词进度条"
              />
              <span className="tabular-nums shrink-0">
                剩 {formatDuration(readingStats.remainingSec)}
              </span>
            </div>

            {/* Playback & Continuous Speed Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 text-white text-sm font-semibold min-h-[42px]"
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {isPlaying ? '暂停' : '开始提词'}
                </button>
                <button
                  type="button"
                  onClick={() => handleNudge(-160)}
                  className="p-2.5 rounded-lg bg-white/10 hover:bg-white/20 min-h-[42px]"
                  title="回退一小段 (↑)"
                  aria-label="回退一小段"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleNudge(160)}
                  className="p-2.5 rounded-lg bg-white/10 hover:bg-white/20 min-h-[42px]"
                  title="前进一小段 (↓)"
                  aria-label="前进一小段"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleRestart}
                  className="p-2.5 rounded-lg bg-white/10 hover:bg-white/20 min-h-[42px]"
                  title="重新开始 (R)"
                  aria-label="重新开始"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              {/* Continuous Stepless Speed Slider */}
              <div className="flex items-center gap-2 flex-1 min-w-[180px] max-w-xs">
                <span className="text-xs text-slate-300 shrink-0">速度</span>
                <input
                  type="range"
                  min={10}
                  max={260}
                  step={1}
                  value={settings.speed}
                  onChange={(e) => updateSetting('speed', Number(e.target.value))}
                  className="flex-1 accent-blue-500"
                  aria-label="滚动速度"
                />
                <span className="text-xs font-mono tabular-nums w-12 text-right">
                  {settings.speed}px/s
                </span>
              </div>

              <div className="hidden md:flex items-center gap-2 text-xs">
                <span className="text-slate-300">字号</span>
                <input
                  type="range"
                  min={20}
                  max={120}
                  step={2}
                  value={settings.fontSize}
                  onChange={(e) => updateSetting('fontSize', Number(e.target.value))}
                  className="w-24 accent-blue-500"
                  aria-label="提词字体大小"
                />
                <span className="font-mono w-10">{settings.fontSize}px</span>
              </div>
            </div>
          </div>
        </div>

        {/* Floating Mini Reveal Pill when HUD auto-hidden */}
        {!controlsVisible && (
          <button
            type="button"
            onClick={() => setControlsVisible(true)}
            className="fixed bottom-6 right-5 z-40 px-3 py-2 rounded-full bg-black/70 border border-white/20 text-white text-xs backdrop-blur"
          >
            唤出控制栏
          </button>
        )}

        {/* Settings Side Drawer (Never Mirrored!) */}
        {drawerOpen && (
          <div
            className="absolute inset-0 z-50 bg-black/50 flex justify-end"
            onClick={() => setDrawerOpen(false)}
          >
            <div
              className="w-full max-w-sm h-full bg-[#0f172a] text-slate-100 border-l border-slate-700 flex flex-col overflow-hidden pt-safe pb-safe"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-700">
                <span className="font-semibold text-sm">提词器专业设置（自动记忆）</span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-800"
                  aria-label="关闭设置面板"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
                {/* Color Presets */}
                <div className="space-y-2">
                  <div className="font-semibold text-slate-300 flex items-center gap-1.5">
                    <Sun className="w-3.5 h-3.5 text-orange-400" />
                    配色方案
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {COLOR_PRESETS.map((p) => (
                      <button
                        key={p.name}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ ...settings, bgColor: p.bg, textColor: p.text })
                        }
                        className="px-2.5 py-2 rounded-lg border border-slate-700 text-left hover:border-blue-500"
                        style={{ backgroundColor: p.bg, color: p.text }}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <label className="flex items-center justify-between bg-slate-800/80 px-2.5 py-1.5 rounded-lg">
                      <span>背景色</span>
                      <input
                        type="color"
                        value={settings.bgColor}
                        onChange={(e) => updateSetting('bgColor', e.target.value)}
                        className="w-7 h-6 bg-transparent border-0"
                      />
                    </label>
                    <label className="flex items-center justify-between bg-slate-800/80 px-2.5 py-1.5 rounded-lg">
                      <span>文字色</span>
                      <input
                        type="color"
                        value={settings.textColor}
                        onChange={(e) => updateSetting('textColor', e.target.value)}
                        className="w-7 h-6 bg-transparent border-0"
                      />
                    </label>
                  </div>
                </div>

                {/* Mirror Mode */}
                <div className="space-y-2">
                  <div className="font-semibold text-slate-300 flex items-center gap-1.5">
                    <FlipHorizontal2 className="w-3.5 h-3.5 text-blue-400" />
                    物理提词玻璃镜像模式（仅翻转文字）
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MIRROR_CYCLE.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => updateSetting('mirrorMode', m)}
                        className={`py-2 rounded-lg border text-center ${
                          settings.mirrorMode === m
                            ? 'bg-orange-500 border-orange-400 text-white font-semibold'
                            : 'bg-slate-800 border-slate-700 text-slate-300'
                        }`}
                      >
                        {MIRROR_LABELS[m]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Countdown */}
                <div className="space-y-2">
                  <div className="font-semibold text-slate-300 flex items-center gap-1.5">
                    <Timer className="w-3.5 h-3.5 text-emerald-400" />
                    拍摄前倒计时（秒）
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[0, 3, 5, 10].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => updateSetting('countdownSec', sec)}
                        className={`flex-1 py-1.5 rounded-lg border ${
                          settings.countdownSec === sec
                            ? 'bg-blue-600 border-blue-500 text-white font-semibold'
                            : 'bg-slate-800 border-slate-700'
                        }`}
                      >
                        {sec === 0 ? '关闭' : `${sec}秒`}
                      </button>
                    ))}
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={settings.countdownSec}
                      onChange={(e) =>
                        updateSetting('countdownSec', Math.max(0, Math.min(30, Number(e.target.value) || 0)))
                      }
                      className="w-14 px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-center"
                      aria-label="自定义倒计时秒数"
                    />
                  </div>
                </div>

                {/* Typography Controls */}
                <div className="space-y-3">
                  <div className="font-semibold text-slate-300">排版精细调节</div>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span>字体大小</span>
                      <span className="font-mono">{settings.fontSize}px</span>
                    </div>
                    <input
                      type="range"
                      min={20}
                      max={120}
                      value={settings.fontSize}
                      onChange={(e) => updateSetting('fontSize', Number(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <span className="block mb-1 text-slate-400">字体粗细</span>
                      <select
                        value={settings.fontWeight}
                        onChange={(e) =>
                          updateSetting(
                            'fontWeight',
                            Number(e.target.value) as TeleprompterSettings['fontWeight']
                          )
                        }
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-800 border border-slate-700"
                      >
                        <option value={400}>常规 400</option>
                        <option value={500}>中等 500</option>
                        <option value={600}>半粗 600</option>
                        <option value={700}>粗体 700</option>
                      </select>
                    </div>
                    <div>
                      <span className="block mb-1 text-slate-400">对齐方式</span>
                      <div className="grid grid-cols-2 gap-1">
                        {(['left', 'center'] as const).map((al) => (
                          <button
                            key={al}
                            type="button"
                            onClick={() => updateSetting('textAlign', al)}
                            className={`py-1.5 rounded-lg border ${
                              settings.textAlign === al
                                ? 'bg-blue-600 border-blue-500 text-white'
                                : 'bg-slate-800 border-slate-700'
                            }`}
                          >
                            {al === 'left' ? '左对齐' : '居中'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span>行间距</span>
                      <span className="font-mono">{settings.lineHeight.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={1.2}
                      max={2.6}
                      step={0.05}
                      value={settings.lineHeight}
                      onChange={(e) => updateSetting('lineHeight', Number(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span>字间距</span>
                      <span className="font-mono">{settings.letterSpacing}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={10}
                      step={0.5}
                      value={settings.letterSpacing}
                      onChange={(e) => updateSetting('letterSpacing', Number(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span>文字区域宽度</span>
                      <span className="font-mono">{settings.maxWidthPercent}%</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={100}
                      step={2}
                      value={settings.maxWidthPercent}
                      onChange={(e) => updateSetting('maxWidthPercent', Number(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span>左右边距</span>
                      <span className="font-mono">{settings.paddingX}px</span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={140}
                      step={4}
                      value={settings.paddingX}
                      onChange={(e) => updateSetting('paddingX', Number(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </label>

                  <label className="block space-y-1">
                    <div className="flex justify-between">
                      <span>顶部起始留白</span>
                      <span className="font-mono">{settings.paddingY}px</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={260}
                      step={10}
                      value={settings.paddingY}
                      onChange={(e) => updateSetting('paddingY', Number(e.target.value))}
                      className="w-full accent-blue-500"
                    />
                  </label>
                </div>

                {/* Reading Aids Toggles */}
                <div className="space-y-2">
                  <div className="font-semibold text-slate-300 flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-sky-400" />
                    阅读辅助与提示词
                  </div>
                  {(
                    [
                      ['showReadingLine', '屏幕中央阅读定位线'],
                      ['showCurrentHighlight', '当前阅读行高亮与段落突出'],
                      ['showEdgeFade', '上下边缘渐隐遮罩'],
                      ['showStats', '剩余字数 / 预计时间进度显示'],
                      ['showSectionNav', '顶部段落快捷跳转栏'],
                      ['showCues', '显示仅拍摄者可见的动作/停顿提示'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between py-1.5 px-2.5 rounded-lg bg-slate-800/70 cursor-pointer"
                    >
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={settings[key]}
                        onChange={(e) => updateSetting(key, e.target.checked)}
                        className="w-4 h-4 accent-orange-500"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Shortcuts Hint Bar (Desktop) */}
      {!immersive && (
        <div className="rounded-lg studio-surface px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>电脑快捷键：空格 播放/暂停</span>
            <span>↑↓ 调位置</span>
            <span>←→ 调速度</span>
            <span>R 重头开始</span>
            <span>M 镜像切换</span>
            <span>F 全屏</span>
            <span>手机端：轻点暂停 · 上下滑动调进度 · 长按唤出设置</span>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="text-[var(--brand-blue)] hover:underline shrink-0"
          >
            返回脚本编辑
          </button>
        </div>
      )}
    </div>
  );
}
