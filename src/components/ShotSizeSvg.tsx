import type { ShotSize } from '../types';

interface ShotSizeSvgProps {
  shotSize: ShotSize;
  className?: string;
}

/**
 * Local vector framing diagram illustrating the 7 standard video shot sizes.
 */
export function ShotSizeSvg({ shotSize, className = 'w-20 h-14' }: ShotSizeSvgProps) {
  return (
    <svg
      viewBox="0 0 120 76"
      className={`${className} rounded border border-[var(--border-subtle)] bg-[#0b1324] shrink-0`}
      aria-label={`${shotSize}构图示意图`}
    >
      {/* Subtle rule-of-thirds grid */}
      <line x1="40" y1="0" x2="40" y2="76" stroke="#1e293b" strokeWidth="1" />
      <line x1="80" y1="0" x2="80" y2="76" stroke="#1e293b" strokeWidth="1" />
      <line x1="0" y1="25" x2="120" y2="25" stroke="#1e293b" strokeWidth="1" />
      <line x1="0" y1="51" x2="120" y2="51" stroke="#1e293b" strokeWidth="1" />

      {shotSize === '大远景' && (
        <g>
          <path d="M0 58 L28 38 L52 50 L84 30 L120 56 L120 76 L0 76 Z" fill="#1e3a5f" />
          <circle cx="60" cy="52" r="2.2" fill="#f97316" />
          <line x1="60" y1="54.2" x2="60" y2="62" stroke="#f97316" strokeWidth="2" />
        </g>
      )}

      {shotSize === '远景' && (
        <g>
          <rect x="0" y="60" width="120" height="16" fill="#172554" />
          <rect x="12" y="24" width="22" height="36" fill="#1e293b" />
          <rect x="86" y="30" width="24" height="30" fill="#1e293b" />
          <circle cx="60" cy="36" r="4" fill="#60a5fa" />
          <path d="M55 42 L65 42 L64 58 L56 58 Z" fill="#3b82f6" />
          <line x1="58" y1="58" x2="57" y2="68" stroke="#60a5fa" strokeWidth="2" />
          <line x1="62" y1="58" x2="63" y2="68" stroke="#60a5fa" strokeWidth="2" />
        </g>
      )}

      {shotSize === '全景' && (
        <g>
          <line x1="8" y1="68" x2="112" y2="68" stroke="#334155" strokeWidth="1.5" />
          <circle cx="60" cy="18" r="6.5" fill="#60a5fa" />
          <path d="M49 27 Q60 24 71 27 L69 48 L51 48 Z" fill="#3b82f6" />
          <line x1="55" y1="48" x2="54" y2="68" stroke="#60a5fa" strokeWidth="3.5" strokeLinecap="round" />
          <line x1="65" y1="48" x2="66" y2="68" stroke="#60a5fa" strokeWidth="3.5" strokeLinecap="round" />
        </g>
      )}

      {shotSize === '中景' && (
        <g>
          <circle cx="60" cy="22" r="10" fill="#60a5fa" />
          <path d="M38 40 Q60 32 82 40 L80 76 L40 76 Z" fill="#3b82f6" />
          <line x1="20" y1="73" x2="100" y2="73" stroke="#f97316" strokeWidth="1.5" strokeDasharray="3 2" />
        </g>
      )}

      {shotSize === '近景' && (
        <g>
          <circle cx="60" cy="30" r="16" fill="#60a5fa" />
          <path d="M26 58 Q60 44 94 58 L98 76 L22 76 Z" fill="#3b82f6" />
          <circle cx="54" cy="28" r="1.8" fill="#0b1324" />
          <circle cx="66" cy="28" r="1.8" fill="#0b1324" />
        </g>
      )}

      {shotSize === '特写' && (
        <g>
          <circle cx="60" cy="40" r="24" fill="#60a5fa" />
          <circle cx="51" cy="36" r="2.6" fill="#0b1324" />
          <circle cx="69" cy="36" r="2.6" fill="#0b1324" />
          <path d="M52 48 Q60 54 68 48" stroke="#0b1324" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <rect x="28" y="10" width="64" height="58" fill="none" stroke="#f97316" strokeWidth="1.5" strokeDasharray="4 3" />
        </g>
      )}

      {shotSize === '大特写' && (
        <g>
          <ellipse cx="60" cy="38" rx="36" ry="20" fill="#1d4ed8" stroke="#60a5fa" strokeWidth="2" />
          <circle cx="60" cy="38" r="11" fill="#f8fafc" />
          <circle cx="60" cy="38" r="5.5" fill="#0b1324" />
          <circle cx="63" cy="35" r="2" fill="#f97316" />
        </g>
      )}

      {/* Framing corners */}
      <path d="M5 12 L5 5 L12 5" stroke="#94a3b8" strokeWidth="1.2" fill="none" />
      <path d="M108 5 L115 5 L115 12" stroke="#94a3b8" strokeWidth="1.2" fill="none" />
      <path d="M5 64 L5 71 L12 71" stroke="#94a3b8" strokeWidth="1.2" fill="none" />
      <path d="M108 71 L115 71 L115 64" stroke="#94a3b8" strokeWidth="1.2" fill="none" />
    </svg>
  );
}
