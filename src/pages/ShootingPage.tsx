import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  SwitchCamera,
  Mic,
  MicOff,
  Circle,
  Square,
  Download,
  Trash2,
  Grid3X3,
  Crosshair,
  UserSquare2,
  FlipHorizontal2,
  Play,
  Pause,
  RotateCcw,
  Maximize2,
  Minimize2,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import type { ScriptRecord, ShootingRecord } from '../types';
import { SHOOTING_CHECKLIST_ITEMS } from '../data/shootingKnowledge';
import { FormattedScriptText } from '../components/FormattedScriptText';
import { createId, formatTimer, triggerFileDownload } from '../utils/scriptUtils';

interface ShootingPageProps {
  scripts: ScriptRecord[];
  activeScript?: ScriptRecord;
  checklist: Record<string, boolean>;
  shootingRecords: ShootingRecord[];
  onSelectScript: (scriptId: string) => void;
  onToggleChecklist: (id: string) => void;
  onAddShootingRecord: (record: ShootingRecord) => Promise<void>;
  onDeleteShootingRecord: (id: string) => Promise<void>;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

interface SessionClip {
  id: string;
  url: string;
  blob: Blob;
  mimeType: string;
  durationSec: number;
  createdAt: number;
  scriptTitle: string;
}

function detectSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

export function ShootingPage({
  scripts,
  activeScript,
  checklist,
  shootingRecords,
  onSelectScript,
  onToggleChecklist,
  onAddShootingRecord,
  onDeleteShootingRecord,
  onToast,
}: ShootingPageProps) {
  const [layoutMode, setLayoutMode] = useState<'overlay' | 'split' | 'prompterOnly'>('overlay');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [micEnabled, setMicEnabled] = useState(true);
  const [mirrorPreview, setMirrorPreview] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [showCenterLine, setShowCenterLine] = useState(false);
  const [showPortraitGuide, setShowPortraitGuide] = useState(true);
  const [fullscreenPreview, setFullscreenPreview] = useState(false);

  // Overlay teleprompter controls
  const [overlayOpacity, setOverlayOpacity] = useState(0.72);
  const [overlayPosition, setOverlayPosition] = useState<'top' | 'middle' | 'bottom'>('top');
  const [overlayHeightPct, setOverlayHeightPct] = useState(36);
  const [prompterFontSize, setPrompterFontSize] = useState(24);
  const [prompterSpeed, setPrompterSpeed] = useState(52);
  const [prompterPlaying, setPrompterPlaying] = useState(false);

  // Recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [clips, setClips] = useState<SessionClip[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordStartRef = useRef<number>(0);
  const prompterBoxRef = useRef<HTMLDivElement | null>(null);
  const prompterScrollFloatRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  const mediaSupported =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  const recorderSupported = typeof MediaRecorder !== 'undefined';
  const supportedMime = useMemo(() => detectSupportedMimeType(), []);

  const stopCamera = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
    setIsRecording(false);
  }, []);

  const startCamera = useCallback(
    async (targetFacing: 'user' | 'environment', wantAudio: boolean) => {
      setCameraError(null);
      if (!mediaSupported) {
        setCameraError(
          '当前浏览器不支持摄像头 API（请确认使用 HTTPS 或 localhost 访问，并更新浏览器版本）。您仍可切换至「纯提词模式」完成拍摄。'
        );
        return;
      }

      stopCamera();
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: wantAudio,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCameraActive(true);
        setMirrorPreview(targetFacing === 'user');
      } catch (err) {
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            '摄像头或麦克风权限被拒绝。请在浏览器地址栏/系统设置中允许访问后重试，或点击下方直接切换至「纯提词模式」搭配手机自带相机拍摄。'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError('未检测到可用摄像头设备。您可以直接使用「纯提词模式」辅助外接设备拍摄。');
        } else if (name === 'NotReadableError') {
          setCameraError('摄像头正被其他软件占用，请先关闭其他占用摄像头的程序后重试。');
        } else {
          setCameraError(
            `无法开启摄像头（${err instanceof Error ? err.message : '未知设备限制'}）。已自动提供纯提词模式作为降级方案。`
          );
        }
        setCameraActive(false);
      }
    },
    [mediaSupported, stopCamera]
  );

  // Re-attach video stream when switching layoutMode between overlay and split
  useEffect(() => {
    if (cameraActive && streamRef.current && videoRef.current && layoutMode !== 'prompterOnly') {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => undefined);
    }
  }, [cameraActive, layoutMode]);

  // Cleanup camera and blob URLs on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Toggle mic track live
  const handleToggleMic = () => {
    const next = !micEnabled;
    setMicEnabled(next);
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((track) => {
        track.enabled = next;
      });
    }
    onToast(next ? '麦克风已开启' : '麦克风已静音', 'info');
  };

  // Switch front/back camera
  const handleSwitchCamera = () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    if (cameraActive) {
      void startCamera(nextFacing, micEnabled);
    }
  };

  // Recording timer
  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordSec(Math.floor((Date.now() - recordStartRef.current) / 1000));
    }, 300);
    return () => window.clearInterval(id);
  }, [isRecording]);

  const handleStartRecording = () => {
    if (!cameraActive || !streamRef.current) {
      onToast('请先授权并开启摄像头预览', 'error');
      return;
    }
    if (!recorderSupported) {
      onToast('当前浏览器不支持 MediaRecorder 网页录像，建议使用手机自带相机搭配纯提词模式。', 'error');
      return;
    }

    try {
      chunksRef.current = [];
      const options: MediaRecorderOptions = supportedMime ? { mimeType: supportedMime } : {};
      const recorder = new MediaRecorder(streamRef.current, options);
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onerror = () => {
        setIsRecording(false);
        onToast('录制过程中发生错误（可能是存储空间不足或浏览器编码限制），请及时保存。', 'error');
      };
      recorder.onstop = () => {
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartRef.current) / 1000));
        const finalMime = recorder.mimeType || supportedMime || 'video/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const url = URL.createObjectURL(blob);
        const clipId = createId('clip');
        const title = activeScript?.title ?? '自由拍摄片段';

        setClips((prev) => [
          {
            id: clipId,
            url,
            blob,
            mimeType: finalMime,
            durationSec,
            createdAt: Date.now(),
            scriptTitle: title,
          },
          ...prev,
        ]);

        void onAddShootingRecord({
          id: clipId,
          scriptId: activeScript?.id,
          scriptTitle: title,
          durationSec,
          mimeType: finalMime,
          sizeBytes: blob.size,
          createdAt: Date.now(),
        });

        setIsRecording(false);
        onToast('本地录像已完成！视频仅存在本机内存中，请及时点击下载保存。', 'success');
      };

      recordStartRef.current = Date.now();
      setRecordSec(0);
      recorderRef.current = recorder;
      recorder.start(1000);
      setIsRecording(true);
    } catch (err) {
      onToast(
        `无法启动录像：${err instanceof Error ? err.message : '浏览器不支持当前编码格式'}`,
        'error'
      );
    }
  };

  const handleStopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setPrompterPlaying(false);
  };

  // Overlay teleprompter smooth rAF scrolling
  useEffect(() => {
    if (!prompterPlaying) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTimeRef.current = null;
      return;
    }
    const el = prompterBoxRef.current;
    if (!el) return;
    prompterScrollFloatRef.current = el.scrollTop;

    const step = (now: number) => {
      if (lastTimeRef.current === null) lastTimeRef.current = now;
      const dt = Math.min(0.1, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;
      const box = prompterBoxRef.current;
      if (!box) return;
      const max = Math.max(0, box.scrollHeight - box.clientHeight);
      prompterScrollFloatRef.current += prompterSpeed * dt;
      if (prompterScrollFloatRef.current >= max) {
        box.scrollTop = max;
        setPrompterPlaying(false);
        return;
      }
      box.scrollTop = prompterScrollFloatRef.current;
      rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTimeRef.current = null;
    };
  }, [prompterPlaying, prompterSpeed]);

  const resetPrompter = () => {
    setPrompterPlaying(false);
    if (prompterBoxRef.current) {
      prompterBoxRef.current.scrollTop = 0;
      prompterScrollFloatRef.current = 0;
    }
  };

  const checkedCount = SHOOTING_CHECKLIST_ITEMS.filter((i) => checklist[i.id]).length;

  const overlayPositionClass =
    overlayPosition === 'top'
      ? 'top-2'
      : overlayPosition === 'middle'
        ? 'top-1/2 -translate-y-1/2'
        : 'bottom-16';

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h1 className="text-xl font-bold">拍摄辅助工作台</h1>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            摄像头构图参考 + 镜头附近悬浮提词 + 本地录像（不上传任何服务器）
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeScript?.id ?? ''}
            onChange={(e) => onSelectScript(e.target.value)}
            className="px-3 py-2 rounded-lg studio-input text-xs font-medium min-h-[38px] max-w-[240px]"
            aria-label="选择拍摄脚本"
          >
            {scripts.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>

          <div className="flex rounded-lg studio-surface p-0.5 text-xs">
            {(
              [
                ['overlay', '悬浮提词'],
                ['split', '上下分屏'],
                ['prompterOnly', '纯提词'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setLayoutMode(m)}
                className={`px-2.5 py-1.5 rounded-md font-medium ${
                  layoutMode === m ? 'bg-[var(--brand-blue)] text-white' : 'text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Compatibility & Privacy Notice */}
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 flex items-start gap-2 text-xs text-[var(--text-secondary)]">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          所有摄像头画面与录像均在您的设备本地处理，<strong>绝不上传任何服务器</strong>。部分 iOS Safari / 微信内置浏览器对网页同时录像与高码率编码存在系统限制，如遇受限可切换「纯提词」模式配合系统相机使用。
        </div>
      </div>

      {cameraError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-start gap-2 text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{cameraError}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setCameraError(null);
              setLayoutMode('prompterOnly');
            }}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-medium shrink-0"
          >
            切换到纯提词模式
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Main Camera + Teleprompter Stage */}
        <div className="xl:col-span-8 space-y-3">
          <div
            className={
              fullscreenPreview
                ? 'fixed inset-0 z-[75] bg-black flex flex-col pt-safe pb-safe'
                : 'rounded-xl studio-surface overflow-hidden'
            }
          >
            {/* Split Mode: Prompter right at top edge near front camera */}
            {layoutMode === 'split' && (
              <div className="bg-[#050811] text-white border-b border-slate-700 p-3">
                <div className="text-[11px] text-orange-400 mb-1">
                  镜头贴近区（尽量靠近顶部摄像头视线，减少眼神飘移）
                </div>
                <div
                  ref={prompterBoxRef}
                  className="h-40 overflow-y-auto pr-2 leading-relaxed"
                  style={{ fontSize: `${prompterFontSize}px` }}
                >
                  {activeScript?.sections.map((sec) => (
                    <div key={sec.id} className="mb-4">
                      <span className="text-xs text-orange-400 block">【{sec.title}】</span>
                      <FormattedScriptText text={sec.content} showCues darkBackground />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Pure Prompter Fallback Mode */}
            {layoutMode === 'prompterOnly' ? (
              <div className="bg-[#050811] text-slate-100 p-5 h-[58vh] min-h-[380px] flex flex-col">
                <div className="text-xs text-orange-400 mb-2">
                  纯提词降级模式（不调用摄像头，适合搭配独立相机/另一台手机拍摄）
                </div>
                <div
                  ref={prompterBoxRef}
                  className="flex-1 overflow-y-auto leading-relaxed pr-2"
                  style={{ fontSize: `${prompterFontSize + 6}px` }}
                >
                  {activeScript?.sections.map((sec) => (
                    <div key={sec.id} className="mb-6">
                      <div className="text-sm text-orange-400 font-semibold mb-1">
                        【{sec.title}】
                      </div>
                      <FormattedScriptText text={sec.content} showCues darkBackground />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              /* Camera Preview Viewport */
              <div
                className={`relative bg-[#050811] overflow-hidden ${
                  fullscreenPreview ? 'flex-1' : 'aspect-[9/14] sm:aspect-video w-full'
                }`}
              >
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${
                    mirrorPreview ? 'scale-x-[-1]' : ''
                  } ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
                />

                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-slate-300">
                    <Camera className="w-10 h-10 text-blue-400 mb-3" />
                    <p className="text-sm font-semibold">点击下方按钮授权开启本地摄像头预览</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-sm">
                      仅在您主动点击后请求摄像头与麦克风权限，拒绝权限仍可无缝使用纯提词模式。
                    </p>
                    <button
                      type="button"
                      onClick={() => void startCamera(facingMode, micEnabled)}
                      className="mt-4 px-5 py-2.5 rounded-lg btn-primary text-sm font-semibold min-h-[42px]"
                    >
                      开启摄像头预览
                    </button>
                  </div>
                )}

                {/* Framing Guides */}
                {cameraActive && showGrid && (
                  <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                    {Array.from({ length: 9 }).map((_, idx) => (
                      <div key={idx} className="border border-white/20" />
                    ))}
                  </div>
                )}

                {cameraActive && showCenterLine && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                    <div className="w-full h-[1px] bg-orange-500/60 absolute" />
                    <div className="h-full w-[1px] bg-orange-500/60 absolute" />
                  </div>
                )}

                {cameraActive && showPortraitGuide && (
                  <svg
                    viewBox="0 0 200 200"
                    className="pointer-events-none absolute inset-0 w-full h-full opacity-45"
                    preserveAspectRatio="xMidYMid meet"
                  >
                    <circle
                      cx="100"
                      cy="66"
                      r="26"
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                    />
                    <path
                      d="M46 175 Q100 112 154 175"
                      fill="none"
                      stroke="#38bdf8"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                    />
                  </svg>
                )}

                {/* Recording Timer Pill */}
                {isRecording && (
                  <div className="absolute top-3 left-3 z-20 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-600 text-white text-xs font-mono font-bold shadow">
                    <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    REC {formatTimer(recordSec)}
                  </div>
                )}

                {/* Floating Teleprompter Overlay (Overlay Mode) */}
                {layoutMode === 'overlay' && activeScript && (
                  <div
                    className={`absolute left-3 right-3 z-10 rounded-xl border border-white/15 px-3.5 py-2.5 text-white transition-all ${overlayPositionClass}`}
                    style={{
                      backgroundColor: `rgba(5, 8, 17, ${overlayOpacity})`,
                      height: `${overlayHeightPct}%`,
                    }}
                  >
                    <div
                      ref={prompterBoxRef}
                      className="h-full overflow-y-auto leading-relaxed pr-1"
                      style={{ fontSize: `${prompterFontSize}px` }}
                    >
                      {activeScript.sections.map((sec) => (
                        <div key={sec.id} className="mb-4">
                          <span className="text-[11px] text-orange-400 font-semibold block">
                            【{sec.title}】
                          </span>
                          <FormattedScriptText text={sec.content} showCues darkBackground />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Studio Control Bar */}
            <div className="p-3 bg-[#0B1324] text-white space-y-3 border-t border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {layoutMode !== 'prompterOnly' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          cameraActive ? stopCamera() : void startCamera(facingMode, micEnabled)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium min-h-[38px]"
                      >
                        {cameraActive ? (
                          <>
                            <CameraOff className="w-4 h-4 text-rose-400" />
                            关闭镜头
                          </>
                        ) : (
                          <>
                            <Camera className="w-4 h-4 text-blue-400" />
                            开启镜头
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleSwitchCamera}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 min-h-[38px]"
                        title="切换前后摄像头"
                        aria-label="切换前后摄像头"
                      >
                        <SwitchCamera className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleToggleMic}
                        className={`p-2 rounded-lg min-h-[38px] ${
                          micEnabled ? 'bg-slate-800 hover:bg-slate-700' : 'bg-rose-600'
                        }`}
                        title={micEnabled ? '静音麦克风' : '开启麦克风'}
                        aria-label="麦克风开关"
                      >
                        {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setMirrorPreview((v) => !v)}
                        className={`p-2 rounded-lg min-h-[38px] ${
                          mirrorPreview ? 'bg-blue-600' : 'bg-slate-800'
                        }`}
                        title="画面镜像预览"
                      >
                        <FlipHorizontal2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowGrid((v) => !v)}
                        className={`p-2 rounded-lg min-h-[38px] ${
                          showGrid ? 'bg-blue-600' : 'bg-slate-800'
                        }`}
                        title="九宫格辅助线"
                      >
                        <Grid3X3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowCenterLine((v) => !v)}
                        className={`p-2 rounded-lg min-h-[38px] ${
                          showCenterLine ? 'bg-blue-600' : 'bg-slate-800'
                        }`}
                        title="中心定位线"
                      >
                        <Crosshair className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowPortraitGuide((v) => !v)}
                        className={`p-2 rounded-lg min-h-[38px] ${
                          showPortraitGuide ? 'bg-blue-600' : 'bg-slate-800'
                        }`}
                        title="人物构图参考线"
                      >
                        <UserSquare2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>

                {/* Record & Teleprompter Play Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPrompterPlaying((p) => !p)}
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold min-h-[38px]"
                  >
                    {prompterPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {prompterPlaying ? '暂停提词' : '滚动提词'}
                  </button>
                  <button
                    type="button"
                    onClick={resetPrompter}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 min-h-[38px]"
                    title="提词归零"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>

                  {layoutMode !== 'prompterOnly' && (
                    <button
                      type="button"
                      onClick={isRecording ? handleStopRecording : handleStartRecording}
                      disabled={!cameraActive}
                      className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[38px] disabled:opacity-40 ${
                        isRecording
                          ? 'bg-rose-600 hover:bg-rose-500'
                          : 'bg-orange-500 hover:bg-orange-400'
                      }`}
                    >
                      {isRecording ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-white" />
                          停止录像
                        </>
                      ) : (
                        <>
                          <Circle className="w-3.5 h-3.5 fill-white" />
                          开始录像
                        </>
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setFullscreenPreview((v) => !v)}
                    className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 min-h-[38px]"
                    title={fullscreenPreview ? '退出全屏预览' : '全屏预览'}
                  >
                    {fullscreenPreview ? (
                      <Minimize2 className="w-4 h-4" />
                    ) : (
                      <Maximize2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Overlay Tuning Sliders */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-800 text-[11px]">
                <label className="space-y-1">
                  <div className="flex justify-between text-slate-300">
                    <span>滚动速度</span>
                    <span>{prompterSpeed}</span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={180}
                    value={prompterSpeed}
                    onChange={(e) => setPrompterSpeed(Number(e.target.value))}
                    className="w-full accent-orange-500"
                  />
                </label>

                <label className="space-y-1">
                  <div className="flex justify-between text-slate-300">
                    <span>文字大小</span>
                    <span>{prompterFontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={16}
                    max={52}
                    value={prompterFontSize}
                    onChange={(e) => setPrompterFontSize(Number(e.target.value))}
                    className="w-full accent-blue-500"
                  />
                </label>

                {layoutMode === 'overlay' && (
                  <>
                    <label className="space-y-1">
                      <div className="flex justify-between text-slate-300">
                        <span>提词底色透明度</span>
                        <span>{Math.round(overlayOpacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.15}
                        max={0.95}
                        step={0.05}
                        value={overlayOpacity}
                        onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                        className="w-full accent-blue-500"
                      />
                    </label>

                    <div className="space-y-1">
                      <div className="flex justify-between text-slate-300">
                        <span>位置 / 高度</span>
                        <span>{overlayHeightPct}%</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {(['top', 'middle', 'bottom'] as const).map((pos) => (
                          <button
                            key={pos}
                            type="button"
                            onClick={() => setOverlayPosition(pos)}
                            className={`flex-1 py-0.5 rounded text-[10px] ${
                              overlayPosition === pos ? 'bg-orange-500 text-white' : 'bg-slate-800'
                            }`}
                          >
                            {pos === 'top' ? '靠镜头' : pos === 'middle' ? '居中' : '靠下'}
                          </button>
                        ))}
                        <input
                          type="range"
                          min={20}
                          max={65}
                          value={overlayHeightPct}
                          onChange={(e) => setOverlayHeightPct(Number(e.target.value))}
                          className="w-12 accent-blue-500"
                          aria-label="提词区高度"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Recorded Session Clips Playback */}
          {clips.length > 0 && (
            <section className="rounded-xl studio-surface p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-sm">本次会话本地录像回放（请及时保存）</h2>
                <span className="text-xs text-amber-400">刷新页面后临时录像将释放</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {clips.map((clip) => {
                  const ext = clip.mimeType.includes('mp4') ? 'mp4' : 'webm';
                  return (
                    <div key={clip.id} className="rounded-lg studio-surface-2 p-3 space-y-2">
                      <video
                        src={clip.url}
                        controls
                        playsInline
                        className="w-full rounded-md bg-black max-h-56"
                      />
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <div className="font-medium truncate">{clip.scriptTitle}</div>
                          <div className="text-[11px] text-[var(--text-muted)]">
                            {formatTimer(clip.durationSec)} ·{' '}
                            {(clip.blob.size / (1024 * 1024)).toFixed(2)} MB
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              triggerFileDownload(
                                `${clip.scriptTitle}-${clip.id}.${ext}`,
                                clip.blob,
                                clip.mimeType
                              );
                              onToast('已开始下载录像文件到本地', 'success');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md btn-primary text-xs"
                          >
                            <Download className="w-3.5 h-3.5" />
                            保存录像
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              URL.revokeObjectURL(clip.url);
                              setClips((prev) => prev.filter((c) => c.id !== clip.id));
                              onToast('已删除该条临时录像', 'info');
                            }}
                            className="p-1.5 rounded-md btn-secondary hover:text-rose-500"
                            aria-label="删除录像"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right Side: Pre-Shoot Checklist + Past Shooting Logs */}
        <aside className="xl:col-span-4 space-y-4">
          <section className="rounded-xl studio-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-sm">拍摄前 8 项检查清单</h2>
              <span className="text-xs font-medium text-emerald-400">
                {checkedCount} / {SHOOTING_CHECKLIST_ITEMS.length}
              </span>
            </div>

            <div className="space-y-2">
              {SHOOTING_CHECKLIST_ITEMS.map((item) => {
                const checked = Boolean(checklist[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onToggleChecklist(item.id)}
                    className={`w-full flex items-start gap-2.5 p-2.5 rounded-lg border text-left transition-colors ${
                      checked
                        ? 'border-emerald-500/40 bg-emerald-500/10'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface-2)]'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        checked ? 'text-emerald-400' : 'text-[var(--text-muted)]'
                      }`}
                    />
                    <div className="min-w-0">
                      <div
                        className={`text-xs font-medium ${
                          checked ? 'line-through text-[var(--text-muted)]' : ''
                        }`}
                      >
                        {item.label}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        {item.detail}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-xl studio-surface p-4 space-y-2.5">
            <h2 className="font-semibold text-sm">历史拍摄记录 ({shootingRecords.length})</h2>
            {shootingRecords.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">
                暂无本地录制记录，完成一次录像后会自动归档时长与大小信息。
              </p>
            ) : (
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {shootingRecords.slice(0, 10).map((rec) => (
                  <div
                    key={rec.id}
                    className="rounded-lg studio-surface-2 p-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">{rec.scriptTitle}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        时长 {formatTimer(rec.durationSec)} ·{' '}
                        {(rec.sizeBytes / (1024 * 1024)).toFixed(2)} MB
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void onDeleteShootingRecord(rec.id)}
                      className="p-1 text-[var(--text-muted)] hover:text-rose-500"
                      aria-label="删除拍摄记录"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
