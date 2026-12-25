import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Upload,
  RotateCcw,
  Trash2,
  ShieldCheck,
  Database,
  AlertTriangle,
  Sun,
  Moon,
  BookOpen,
  Smartphone,
} from 'lucide-react';
import type { AppSettings, BackupPayload } from '../types';
import {
  exportFullBackup,
  importFullBackup,
  validateBackupPayload,
} from '../storage/db';
import { triggerFileDownload } from '../utils/scriptUtils';

interface SettingsPageProps {
  settings: AppSettings;
  scriptCount: number;
  favoriteCount: number;
  rehearsalCount: number;
  shootingCount: number;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onUpdateSettings: (next: AppSettings) => Promise<void>;
  onResetSettings: () => Promise<void>;
  onRestoreDemoCases: () => Promise<void>;
  onRequestClearAllData: () => void;
  onAfterImport: () => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export function SettingsPage({
  settings,
  scriptCount,
  favoriteCount,
  rehearsalCount,
  shootingCount,
  canInstallPwa,
  onInstallPwa,
  onUpdateSettings,
  onResetSettings,
  onRestoreDemoCases,
  onRequestClearAllData,
  onAfterImport,
  onToast,
}: SettingsPageProps) {
  const [pendingBackup, setPendingBackup] = useState<BackupPayload | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [storageUsage, setStorageUsage] = useState<string>('正在检测本地存储空间…');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (navigator.storage && navigator.storage.estimate) {
      void navigator.storage
        .estimate()
        .then((est) => {
          const usedMb = ((est.usage ?? 0) / (1024 * 1024)).toFixed(2);
          const quotaMb = ((est.quota ?? 0) / (1024 * 1024)).toFixed(0);
          setStorageUsage(`已使用约 ${usedMb} MB / 可用配额约 ${quotaMb} MB`);
        })
        .catch(() => setStorageUsage('浏览器未返回具体配额，IndexedDB 正常可用'));
    } else {
      setStorageUsage('IndexedDB 本地持久化已启用');
    }
  }, [scriptCount, rehearsalCount, shootingCount]);

  const handleExportFull = async () => {
    const payload = await exportFullBackup();
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      `koubo-creator-studio-backup-${stamp}.json`,
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    onToast(`已导出完整备份（含 ${payload.scripts.length} 条脚本与所有设置）`, 'success');
  };

  const handleFileSelected = async (file: File) => {
    setImportError(null);
    setPendingBackup(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const check = validateBackupPayload(parsed);
      if (!check.valid || !check.payload) {
        setImportError(check.error ?? '备份文件校验未通过。');
        return;
      }
      setPendingBackup(check.payload);
    } catch {
      setImportError('文件解析失败：请确认选择的是本应用导出的合法 JSON 备份文件。');
    }
  };

  const handleExecuteImport = async (mode: 'merge' | 'replace') => {
    if (!pendingBackup) return;
    const result = await importFullBackup(pendingBackup, mode);
    setPendingBackup(null);
    await onAfterImport();
    onToast(
      `恢复成功（${mode === 'merge' ? '合并模式' : '覆盖模式'}）：导入 ${result.importedScripts} 条脚本、${result.importedFavorites} 条收藏、${result.importedRehearsals} 条排练记录`,
      'success'
    );
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h1 className="text-xl font-bold">设置、隐私与数据备份</h1>
        <p className="text-xs text-[var(--text-muted)] mt-0.5">
          纯本地运行架构，掌控您自己的全部脚本、分镜与排练数据
        </p>
      </div>

      {/* Privacy & Local Persistence Warning */}
      <section className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 flex items-start gap-3 text-xs">
        <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-1 leading-relaxed text-[var(--text-secondary)]">
          <div className="font-semibold text-[var(--text-primary)]">
            重要提醒：请定期导出 JSON 备份
          </div>
          <p>
            本工具所有脚本、分镜、收藏、提词器参数和排练记录均存储在您当前设备的浏览器本地
            IndexedDB 中，<strong>绝不会上传到任何云端服务器</strong>。若您主动清除浏览器网站数据、使用无痕模式或卸载浏览器，本地数据可能会丢失，请养成定期备份的好习惯。
          </p>
        </div>
      </section>

      {/* Appearance & Default Speed */}
      <section className="rounded-xl studio-surface p-5 space-y-4">
        <h2 className="font-semibold text-sm">外观与默认参数</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2">
            <div className="text-[var(--text-muted)]">界面主题风格</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void onUpdateSettings({ ...settings, theme: 'dark' })}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg border font-medium ${
                  settings.theme === 'dark'
                    ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]'
                    : 'border-[var(--border-subtle)]'
                }`}
              >
                <Moon className="w-4 h-4" />
                深色工作台
              </button>
              <button
                type="button"
                onClick={() => void onUpdateSettings({ ...settings, theme: 'light' })}
                className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg border font-medium ${
                  settings.theme === 'light'
                    ? 'border-[var(--brand-blue)] bg-[var(--brand-blue-soft)] text-[var(--brand-blue)]'
                    : 'border-[var(--border-subtle)]'
                }`}
              >
                <Sun className="w-4 h-4" />
                浅色清爽模式
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-[var(--text-muted)]">默认时长测算语速</span>
              <span className="font-mono font-semibold">{settings.defaultWordsPerMin} 字/分</span>
            </div>
            <input
              type="range"
              min={140}
              max={320}
              step={5}
              value={settings.defaultWordsPerMin}
              onChange={(e) =>
                void onUpdateSettings({
                  ...settings,
                  defaultWordsPerMin: Number(e.target.value),
                })
              }
              className="w-full accent-[var(--brand-blue)]"
            />
            <div className="text-[11px] text-[var(--text-muted)]">
              慢速 170 · 正常 220 · 快速 270 字/分
            </div>
          </div>
        </div>
      </section>

      {/* Local Data Backup & Restore */}
      <section className="rounded-xl studio-surface p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-sm flex items-center gap-1.5">
            <Database className="w-4 h-4 text-[var(--brand-blue)]" />
            本地数据库统计与备份恢复
          </h2>
          <span className="text-xs text-[var(--text-muted)]">{storageUsage}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div className="rounded-lg studio-surface-2 p-3">
            <div className="text-lg font-bold">{scriptCount}</div>
            <div className="text-[11px] text-[var(--text-muted)]">本地脚本</div>
          </div>
          <div className="rounded-lg studio-surface-2 p-3">
            <div className="text-lg font-bold">{favoriteCount}</div>
            <div className="text-[11px] text-[var(--text-muted)]">灵感收藏</div>
          </div>
          <div className="rounded-lg studio-surface-2 p-3">
            <div className="text-lg font-bold">{rehearsalCount}</div>
            <div className="text-[11px] text-[var(--text-muted)]">排练记录</div>
          </div>
          <div className="rounded-lg studio-surface-2 p-3">
            <div className="text-lg font-bold">{shootingCount}</div>
            <div className="text-[11px] text-[var(--text-muted)]">拍摄日志</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => void handleExportFull()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg btn-primary text-xs font-semibold min-h-[40px]"
          >
            <Download className="w-4 h-4" />
            导出全量 JSON 备份
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileSelected(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg btn-secondary text-xs font-medium min-h-[40px]"
          >
            <Upload className="w-4 h-4" />
            从 JSON 备份恢复
          </button>

          <button
            type="button"
            onClick={() => void onRestoreDemoCases()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg btn-secondary text-xs font-medium min-h-[40px]"
          >
            <BookOpen className="w-4 h-4" />
            重新导入 5 套行业演示案例
          </button>
        </div>

        {importError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-400">
            {importError}
          </div>
        )}

        {pendingBackup && (
          <div className="rounded-xl border border-blue-500/45 bg-blue-500/10 p-4 space-y-3 text-xs">
            <div className="font-semibold text-sm flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              备份文件校验通过 — 请选择导入策略
            </div>
            <p className="text-[var(--text-secondary)]">
              导出时间：{new Date(pendingBackup.exportedAt).toLocaleString()} · 包含{' '}
              <strong>{pendingBackup.scripts.length}</strong> 条脚本、
              <strong>{pendingBackup.favorites?.length ?? 0}</strong> 条收藏、
              <strong>{pendingBackup.rehearsals?.length ?? 0}</strong> 条排练记录。
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleExecuteImport('merge')}
                className="px-4 py-2 rounded-lg btn-primary font-semibold min-h-[38px]"
              >
                合并导入（推荐 · 不删除现有脚本）
              </button>
              <button
                type="button"
                onClick={() => void handleExecuteImport('replace')}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold min-h-[38px]"
              >
                覆盖替换（清空现有并恢复）
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="px-3 py-2 rounded-lg btn-secondary min-h-[38px]"
              >
                取消
              </button>
            </div>
          </div>
        )}
      </section>

      {/* PWA Install & Offline Info */}
      <section className="rounded-xl studio-surface p-5 space-y-3 text-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold text-sm flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-orange-400" />
            添加到手机主屏幕 & 离线 PWA 说明
          </h2>
          {canInstallPwa && (
            <button
              type="button"
              onClick={onInstallPwa}
              className="px-3 py-1.5 rounded-lg btn-accent font-semibold"
            >
              立即安装 PWA
            </button>
          )}
        </div>
        <ul className="space-y-1.5 text-[var(--text-secondary)] list-disc pl-4 leading-relaxed">
          <li>
            <strong>iPhone / iPad (Safari)</strong>：点击浏览器底部「分享」按钮 → 选择「添加到主屏幕」，即可全屏独立窗口离线运行。
          </li>
          <li>
            <strong>Android (Chrome / Edge)</strong>：点击右上角菜单 →「安装应用」或「添加到主屏幕」。
          </li>
          <li>
            <strong>离线能力</strong>：首次访问完成缓存后，断网状态仍可编辑脚本、全屏提词、查看 600+ 灵感库与分镜脚手架。
          </li>
        </ul>
      </section>

      {/* Danger Zone */}
      <section className="rounded-xl border border-rose-500/30 studio-surface p-5 space-y-3">
        <h2 className="font-semibold text-sm text-rose-400">重置与数据清理</h2>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void onResetSettings()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg btn-secondary text-xs font-medium min-h-[38px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            恢复默认设置（保留脚本）
          </button>
          <button
            type="button"
            onClick={onRequestClearAllData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-medium min-h-[38px]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            清空所有本地脚本与记录
          </button>
        </div>
      </section>
    </div>
  );
}
