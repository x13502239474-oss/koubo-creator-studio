import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import type {
  AppSettings,
  FavoriteInspiration,
  RehearsalRecord,
  ScriptRecord,
  ScriptTemplateItem,
  ShootingRecord,
  TeleprompterSettings,
} from './types';
import {
  DEFAULT_APP_SETTINGS,
  addRehearsalRecord,
  addShootingRecord,
  clearAllUserData,
  deleteRehearsalRecord,
  deleteScript,
  deleteScriptsBatch,
  deleteShootingRecord,
  ensureInitialized,
  getAppSettings,
  listFavorites,
  listRehearsals,
  listScripts,
  listShootingRecords,
  resetAppSettings,
  restoreDemoCases,
  saveAppSettings,
  saveScript,
  toggleFavoriteInspiration,
} from './storage/db';
import { createBlankScript, createId } from './utils/scriptUtils';
import { autoSplitScriptToStoryboard } from './services/storyboardSplitter';
import { useHashRoute } from './hooks/useHashRoute';
import { AppShell } from './components/AppShell';
import { ToastHost, type ToastItem } from './components/ToastHost';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardPage } from './pages/DashboardPage';
import { EditorPage } from './pages/EditorPage';
import { TeleprompterPage } from './pages/TeleprompterPage';
import { StoryboardPage } from './pages/StoryboardPage';
import { LibraryPage } from './pages/LibraryPage';
import { GeneratorPage } from './pages/GeneratorPage';
import { ShootingPage } from './pages/ShootingPage';
import { RehearsalPage } from './pages/RehearsalPage';
import { ScriptsPage } from './pages/ScriptsPage';
import { SettingsPage } from './pages/SettingsPage';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const { route, navigate } = useHashRoute();

  const [ready, setReady] = useState(false);
  const [scripts, setScripts] = useState<ScriptRecord[]>([]);
  const [activeScriptId, setActiveScriptId] = useState<string | undefined>(undefined);
  const [favorites, setFavorites] = useState<FavoriteInspiration[]>([]);
  const [rehearsals, setRehearsals] = useState<RehearsalRecord[]>([]);
  const [shootingRecords, setShootingRecords] = useState<ShootingRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [immersiveTeleprompter, setImmersiveTeleprompter] = useState(false);

  // PWA & network state
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [needRefresh, setNeedRefresh] = useState(false);
  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  // Toast & confirmation modal
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    description: string;
    confirmLabel: string;
    onConfirm: () => void;
  }>({
    open: false,
    title: '',
    description: '',
    confirmLabel: '确认',
    onConfirm: () => undefined,
  });

  const pushToast = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = createId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const loadAllData = useCallback(async () => {
    await ensureInitialized();
    const [loadedScripts, loadedFavs, loadedRehearsals, loadedShoots, loadedSettings] =
      await Promise.all([
        listScripts(),
        listFavorites(),
        listRehearsals(),
        listShootingRecords(),
        getAppSettings(),
      ]);
    setScripts(loadedScripts);
    setFavorites(loadedFavs);
    setRehearsals(loadedRehearsals);
    setShootingRecords(loadedShoots);
    setSettings(loadedSettings);
    setActiveScriptId((prev) => {
      if (prev && loadedScripts.some((s) => s.id === prev)) return prev;
      return loadedScripts[0]?.id;
    });
    setReady(true);
  }, []);

  useEffect(() => {
    void loadAllData();
  }, [loadAllData]);

  // Sync activeScriptId from route hash if present
  useEffect(() => {
    if (route.scriptId && scripts.some((s) => s.id === route.scriptId)) {
      setActiveScriptId(route.scriptId);
    }
  }, [route.scriptId, scripts]);

  // Apply light/dark theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Register Service Worker & online/offline + install prompt listeners
  useEffect(() => {
    try {
      const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
          setNeedRefresh(true);
        },
        onOfflineReady() {
          pushToast('离线缓存已就绪，断网状态亦可正常提词与编辑', 'info');
        },
      });
      updateSwRef.current = updateSW;
    } catch {
      // Ignore SW registration errors in dev or unsupported contexts
    }

    const onOnline = () => {
      setIsOffline(false);
      pushToast('网络已恢复连接', 'info');
    };
    const onOffline = () => {
      setIsOffline(true);
      pushToast('当前处于离线模式，所有本地脚本与灵感库照常可用', 'info');
    };
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
    };
  }, [pushToast]);

  const activeScript = useMemo(() => {
    if (route.scriptId) {
      const byRoute = scripts.find((s) => s.id === route.scriptId);
      if (byRoute) return byRoute;
    }
    if (activeScriptId) {
      const byActive = scripts.find((s) => s.id === activeScriptId);
      if (byActive) return byActive;
    }
    return scripts[0];
  }, [activeScriptId, route.scriptId, scripts]);

  const handleSaveScript = useCallback(async (script: ScriptRecord) => {
    const saved = await saveScript(script);
    setScripts((prev) => {
      const exists = prev.some((s) => s.id === saved.id);
      const next = exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...prev];
      return next.sort((a, b) => b.updatedAt - a.updatedAt);
    });
  }, []);

  const handleCreateNewScript = useCallback(
    async (initialHook?: string, industry?: string) => {
      const blank = createBlankScript({
        industry: industry || '门窗定制',
        title: initialHook ? `${industry || '口播'}｜${initialHook.slice(0, 14)}` : '未命名口播脚本',
      });
      if (initialHook && blank.sections[0]) {
        blank.sections[0].content = initialHook;
      }
      await handleSaveScript(blank);
      setActiveScriptId(blank.id);
      navigate('editor', blank.id);
      pushToast('已创建新口播脚本', 'success');
    },
    [handleSaveScript, navigate, pushToast]
  );

  const handleDuplicateScript = useCallback(
    async (script: ScriptRecord) => {
      const now = Date.now();
      const copy: ScriptRecord = {
        ...script,
        id: createId('script'),
        title: `${script.title}（副本）`,
        isDemoCase: false,
        sections: script.sections.map((s) => ({ ...s, id: createId('sec') })),
        shots: script.shots.map((sh) => ({ ...sh, id: createId('shot') })),
        createdAt: now,
        updatedAt: now,
      };
      await handleSaveScript(copy);
      setActiveScriptId(copy.id);
      pushToast(`已复制脚本「${copy.title}」`, 'success');
    },
    [handleSaveScript, pushToast]
  );

  const handleRequestDeleteScript = useCallback(
    (script: ScriptRecord) => {
      setConfirmState({
        open: true,
        title: '确认删除这条脚本？',
        description: `即将永久删除「${script.title}」及其关联的 ${script.shots.length} 个分镜，此操作无法撤销。`,
        confirmLabel: '确认删除',
        onConfirm: () => {
          setConfirmState((prev) => ({ ...prev, open: false }));
          void deleteScript(script.id).then(() => {
            setScripts((prev) => {
              const next = prev.filter((s) => s.id !== script.id);
              if (activeScriptId === script.id) {
                setActiveScriptId(next[0]?.id);
              }
              return next;
            });
            pushToast(`已删除脚本「${script.title}」`, 'info');
          });
        },
      });
    },
    [activeScriptId, pushToast]
  );

  const handleRequestBatchDelete = useCallback(
    (ids: string[]) => {
      setConfirmState({
        open: true,
        title: `确认批量删除 ${ids.length} 条脚本？`,
        description: '批量删除后无法撤销，建议先在「设置与备份」导出 JSON 备份。',
        confirmLabel: `删除 ${ids.length} 条`,
        onConfirm: () => {
          setConfirmState((prev) => ({ ...prev, open: false }));
          void deleteScriptsBatch(ids).then(() => {
            setScripts((prev) => prev.filter((s) => !ids.includes(s.id)));
            pushToast(`已批量删除 ${ids.length} 条脚本`, 'info');
          });
        },
      });
    },
    [pushToast]
  );

  const handleCopyText = useCallback(
    (text: string, label: string) => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        void navigator.clipboard
          .writeText(text)
          .then(() => pushToast(`已复制${label}到剪贴板`, 'success'))
          .catch(() => pushToast('复制失败，请手动长按选中复制', 'error'));
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        pushToast(`已复制${label}到剪贴板`, 'success');
      }
    },
    [pushToast]
  );

  const handleUpdateSettings = useCallback(async (next: AppSettings) => {
    setSettings(next);
    await saveAppSettings(next);
  }, []);

  const handleUpdateTeleprompter = useCallback(
    (nextTp: TeleprompterSettings) => {
      setSettings((prev) => {
        const next = { ...prev, teleprompter: nextTp };
        void saveAppSettings(next);
        return next;
      });
    },
    []
  );

  const handleToggleChecklist = useCallback((id: string) => {
    setSettings((prev) => {
      const next: AppSettings = {
        ...prev,
        shootingChecklist: {
          ...prev.shootingChecklist,
          [id]: !prev.shootingChecklist[id],
        },
      };
      void saveAppSettings(next);
      return next;
    });
  }, []);

  const handleToggleFavorite = useCallback(
    async (kind: FavoriteInspiration['kind'], itemId: string) => {
      const added = await toggleFavoriteInspiration(kind, itemId);
      const updated = await listFavorites();
      setFavorites(updated);
      pushToast(added ? '已收藏到灵感夹' : '已取消收藏', 'info');
    },
    [pushToast]
  );

  const handleInsertIntoActiveScript = useCallback(
    async (sectionTitle: string, text: string) => {
      let target = activeScript;
      if (!target) {
        target = createBlankScript({ title: '新口播脚本' });
      }
      const existingIdx = target.sections.findIndex((s) => s.title.includes(sectionTitle.slice(0, 2)));
      let nextSections = [...target.sections];
      if (existingIdx >= 0) {
        const cur = nextSections[existingIdx];
        nextSections[existingIdx] = {
          ...cur,
          content: cur.content.trim() ? `${cur.content.trim()}\n${text}` : text,
        };
      } else {
        nextSections = [
          ...nextSections,
          { id: createId('sec'), title: sectionTitle, content: text, color: 'blue' },
        ];
      }
      const updated: ScriptRecord = { ...target, sections: nextSections, updatedAt: Date.now() };
      await handleSaveScript(updated);
      setActiveScriptId(updated.id);
      pushToast(`已插入到「${updated.title}」的【${sectionTitle}】段落`, 'success');
    },
    [activeScript, handleSaveScript, pushToast]
  );

  const handleCreateScriptFromSnippet = useCallback(
    async (params: { title: string; industry: string; sectionTitle: string; content: string }) => {
      const blank = createBlankScript({
        title: params.title,
        industry: params.industry,
      });
      const idx = blank.sections.findIndex((s) => s.title.includes(params.sectionTitle.slice(0, 2)));
      if (idx >= 0) {
        blank.sections[idx].content = params.content;
      } else {
        blank.sections[0].content = params.content;
      }
      await handleSaveScript(blank);
      setActiveScriptId(blank.id);
      navigate('editor', blank.id);
      pushToast('已基于该灵感创建新脚本', 'success');
    },
    [handleSaveScript, navigate, pushToast]
  );

  const handleCreateScriptFromTemplate = useCallback(
    async (tpl: ScriptTemplateItem) => {
      const now = Date.now();
      const rec: ScriptRecord = {
        id: createId('script'),
        title: tpl.title,
        industry: tpl.industry,
        platform: '抖音',
        topic: tpl.summary,
        targetAudience: '',
        productOrService: '',
        videoGoal: tpl.category,
        estimatedDurationSec: tpl.durationSec,
        style: tpl.style,
        notes: `套用内置模板：${tpl.category}`,
        status: '创作中',
        tags: [tpl.industry, tpl.category],
        isFavorite: false,
        sections: tpl.sections.map((s) => ({
          id: createId('sec'),
          title: s.title,
          content: s.content,
          color: s.color,
        })),
        shots: [],
        createdAt: now,
        updatedAt: now,
      };
      rec.shots = autoSplitScriptToStoryboard(rec, settings.defaultWordsPerMin);
      await handleSaveScript(rec);
      setActiveScriptId(rec.id);
      navigate('editor', rec.id);
      pushToast(`已套用模板「${tpl.title}」并生成配套分镜`, 'success');
    },
    [handleSaveScript, navigate, pushToast, settings.defaultWordsPerMin]
  );

  const handleOpenDemoCase = useCallback(
    async (demo: ScriptRecord) => {
      const exists = scripts.find((s) => s.id === demo.id);
      if (!exists) {
        await handleSaveScript(demo);
      }
      setActiveScriptId(demo.id);
      navigate('editor', demo.id);
      pushToast(`已打开行业案例「${demo.title}」`, 'success');
    },
    [handleSaveScript, navigate, pushToast, scripts]
  );

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const res = await installPrompt.userChoice;
    if (res.outcome === 'accepted') {
      setInstallPrompt(null);
      pushToast('正在安装到桌面/主屏幕', 'success');
    }
  };

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#080e1a] text-slate-200 text-sm">
        正在初始化本地创作工作台…
      </div>
    );
  }

  return (
    <>
      <AppShell
        activeTab={route.tab}
        onNavigate={(tab) => navigate(tab, activeScript?.id)}
        theme={settings.theme}
        onToggleTheme={() =>
          void handleUpdateSettings({
            ...settings,
            theme: settings.theme === 'dark' ? 'light' : 'dark',
          })
        }
        isOffline={isOffline}
        canInstallPwa={Boolean(installPrompt)}
        onInstallPwa={() => void handleInstallPwa()}
        needRefresh={needRefresh}
        onRefreshPwa={() => void updateSwRef.current?.(true)}
        hideChrome={immersiveTeleprompter}
      >
        {route.tab === 'dashboard' && (
          <DashboardPage
            scripts={scripts}
            wordsPerMin={settings.defaultWordsPerMin}
            onNavigate={(tab, id) => {
              if (id) setActiveScriptId(id);
              navigate(tab, id);
            }}
            onCreateNewScript={(hook, ind) => void handleCreateNewScript(hook, ind)}
            onDuplicateScript={(s) => void handleDuplicateScript(s)}
            onRequestDeleteScript={handleRequestDeleteScript}
            onCopyText={handleCopyText}
          />
        )}

        {route.tab === 'editor' && (
          <EditorPage
            scripts={scripts}
            activeScript={activeScript}
            wordsPerMin={settings.defaultWordsPerMin}
            onChangeWordsPerMin={(wpm) =>
              void handleUpdateSettings({ ...settings, defaultWordsPerMin: wpm })
            }
            onSelectScript={(id) => {
              setActiveScriptId(id);
              navigate('editor', id);
            }}
            onSaveScript={handleSaveScript}
            onCreateNew={() => void handleCreateNewScript()}
            onRequestDeleteScript={handleRequestDeleteScript}
            onNavigate={(tab, id) => navigate(tab, id)}
            onCopyText={handleCopyText}
            onToast={pushToast}
          />
        )}

        {route.tab === 'teleprompter' && (
          <TeleprompterPage
            scripts={scripts}
            activeScript={activeScript}
            settings={settings.teleprompter}
            wordsPerMin={settings.defaultWordsPerMin}
            onSelectScript={(id) => {
              setActiveScriptId(id);
              navigate('teleprompter', id);
            }}
            onUpdateSettings={handleUpdateTeleprompter}
            onExit={() => navigate('editor', activeScript?.id)}
            onImmersiveChange={setImmersiveTeleprompter}
          />
        )}

        {route.tab === 'storyboard' && (
          <StoryboardPage
            scripts={scripts}
            activeScript={activeScript}
            wordsPerMin={settings.defaultWordsPerMin}
            onSelectScript={(id) => {
              setActiveScriptId(id);
              navigate('storyboard', id);
            }}
            onSaveScript={handleSaveScript}
            onNavigate={(tab, id) => navigate(tab, id)}
            onToast={pushToast}
          />
        )}

        {route.tab === 'library' && (
          <LibraryPage
            favorites={favorites}
            activeScript={activeScript}
            onToggleFavorite={(kind, id) => void handleToggleFavorite(kind, id)}
            onCopyText={handleCopyText}
            onInsertIntoActiveScript={(secTitle, text) =>
              void handleInsertIntoActiveScript(secTitle, text)
            }
            onCreateScriptFromSnippet={(params) => void handleCreateScriptFromSnippet(params)}
            onCreateScriptFromTemplate={(tpl) => void handleCreateScriptFromTemplate(tpl)}
            onOpenDemoCase={(demo) => void handleOpenDemoCase(demo)}
          />
        )}

        {route.tab === 'generator' && (
          <GeneratorPage
            onSaveGeneratedScript={async (rec) => {
              await handleSaveScript(rec);
              setActiveScriptId(rec.id);
              navigate('editor', rec.id);
              pushToast('已保存为正式脚本并自动生成分镜', 'success');
            }}
            onCopyText={handleCopyText}
            onToast={pushToast}
          />
        )}

        {route.tab === 'shooting' && (
          <ShootingPage
            scripts={scripts}
            activeScript={activeScript}
            checklist={settings.shootingChecklist}
            shootingRecords={shootingRecords}
            onSelectScript={(id) => {
              setActiveScriptId(id);
              navigate('shooting', id);
            }}
            onToggleChecklist={handleToggleChecklist}
            onAddShootingRecord={async (rec) => {
              await addShootingRecord(rec);
              setShootingRecords(await listShootingRecords());
            }}
            onDeleteShootingRecord={async (id) => {
              await deleteShootingRecord(id);
              setShootingRecords(await listShootingRecords());
              pushToast('已删除拍摄记录', 'info');
            }}
            onToast={pushToast}
          />
        )}

        {route.tab === 'rehearsal' && (
          <RehearsalPage
            scripts={scripts}
            activeScript={activeScript}
            rehearsals={rehearsals}
            wordsPerMin={settings.defaultWordsPerMin}
            onSelectScript={(id) => {
              setActiveScriptId(id);
              navigate('rehearsal', id);
            }}
            onAddRehearsal={async (rec) => {
              await addRehearsalRecord(rec);
              setRehearsals(await listRehearsals());
            }}
            onDeleteRehearsal={async (id) => {
              await deleteRehearsalRecord(id);
              setRehearsals(await listRehearsals());
              pushToast('已删除排练记录', 'info');
            }}
            onToast={pushToast}
          />
        )}

        {route.tab === 'scripts' && (
          <ScriptsPage
            scripts={scripts}
            wordsPerMin={settings.defaultWordsPerMin}
            onNavigate={(tab, id) => {
              if (id) setActiveScriptId(id);
              navigate(tab, id);
            }}
            onCreateNew={() => void handleCreateNewScript()}
            onSaveScript={handleSaveScript}
            onDuplicateScript={(s) => void handleDuplicateScript(s)}
            onRequestDeleteScript={handleRequestDeleteScript}
            onRequestBatchDelete={handleRequestBatchDelete}
            onToast={pushToast}
          />
        )}

        {route.tab === 'settings' && (
          <SettingsPage
            settings={settings}
            scriptCount={scripts.length}
            favoriteCount={favorites.length}
            rehearsalCount={rehearsals.length}
            shootingCount={shootingRecords.length}
            canInstallPwa={Boolean(installPrompt)}
            onInstallPwa={() => void handleInstallPwa()}
            onUpdateSettings={handleUpdateSettings}
            onResetSettings={async () => {
              const reset = await resetAppSettings();
              setSettings(reset);
              pushToast('已恢复默认设置（所有脚本保持不变）', 'success');
            }}
            onRestoreDemoCases={async () => {
              const count = await restoreDemoCases();
              await loadAllData();
              pushToast(`已重新导入 ${count} 套完整行业演示案例`, 'success');
            }}
            onRequestClearAllData={() => {
              setConfirmState({
                open: true,
                title: '确认清空所有本地数据？',
                description:
                  '将删除全部本地脚本、分镜、灵感收藏、排练记录与拍摄日志，无法撤销。请确认已导出 JSON 备份。',
                confirmLabel: '确认清空',
                onConfirm: () => {
                  setConfirmState((prev) => ({ ...prev, open: false }));
                  void clearAllUserData().then(async () => {
                    await loadAllData();
                    pushToast('已清空所有本地脚本与记录', 'info');
                  });
                },
              });
            }}
            onAfterImport={loadAllData}
            onToast={pushToast}
          />
        )}
      </AppShell>

      <ToastHost
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />

      <ConfirmDialog
        open={confirmState.open}
        title={confirmState.title}
        description={confirmState.description}
        confirmLabel={confirmState.confirmLabel}
        onConfirm={confirmState.onConfirm}
        onCancel={() => setConfirmState((prev) => ({ ...prev, open: false }))}
      />
    </>
  );
}
