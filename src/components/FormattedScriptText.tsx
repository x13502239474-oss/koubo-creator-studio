import { parseScriptText } from '../utils/scriptUtils';

interface FormattedScriptTextProps {
  text: string;
  showCues?: boolean;
  darkBackground?: boolean;
}

export function FormattedScriptText({
  text,
  showCues = true,
  darkBackground = true,
}: FormattedScriptTextProps) {
  const segments = parseScriptText(text);

  return (
    <>
      {segments.map((seg, i) => {
        if (seg.type === 'text') {
          return <span key={i}>{seg.text}</span>;
        }
        if (seg.type === 'emphasis') {
          return (
            <span
              key={i}
              className="underline decoration-2 decoration-orange-500 underline-offset-4 font-bold"
            >
              {seg.text}
            </span>
          );
        }
        if (seg.type === 'highlight-blue') {
          return (
            <span
              key={i}
              className="px-1 rounded"
              style={{
                backgroundColor: darkBackground
                  ? 'rgba(59, 130, 246, 0.28)'
                  : 'rgba(29, 78, 216, 0.14)',
                color: darkBackground ? '#93c5fd' : '#1d4ed8',
              }}
            >
              {seg.text}
            </span>
          );
        }
        if (seg.type === 'highlight-orange') {
          return (
            <span
              key={i}
              className="px-1 rounded"
              style={{
                backgroundColor: darkBackground
                  ? 'rgba(249, 115, 22, 0.28)'
                  : 'rgba(234, 88, 12, 0.14)',
                color: darkBackground ? '#fdba74' : '#c2410c',
              }}
            >
              {seg.text}
            </span>
          );
        }
        if (seg.type === 'highlight-red') {
          return (
            <span
              key={i}
              className="px-1 rounded font-semibold"
              style={{
                backgroundColor: darkBackground
                  ? 'rgba(244, 63, 94, 0.28)'
                  : 'rgba(225, 29, 72, 0.14)',
                color: darkBackground ? '#fda4af' : '#be123c',
              }}
            >
              {seg.text}
            </span>
          );
        }
        if (seg.type === 'highlight-green') {
          return (
            <span
              key={i}
              className="px-1 rounded"
              style={{
                backgroundColor: darkBackground
                  ? 'rgba(16, 185, 129, 0.26)'
                  : 'rgba(5, 150, 105, 0.14)',
                color: darkBackground ? '#6ee7b7' : '#047857',
              }}
            >
              {seg.text}
            </span>
          );
        }
        if (seg.type === 'highlight-custom') {
          return (
            <span
              key={i}
              className="px-1 rounded font-semibold"
              style={{
                color: seg.color || '#38bdf8',
                borderBottom: `2px solid ${seg.color || '#38bdf8'}`,
              }}
            >
              {seg.text}
            </span>
          );
        }
        if (seg.type === 'cue') {
          if (!showCues) return null;
          return (
            <span
              key={i}
              className="inline-flex items-center mx-1 px-1.5 py-0.5 rounded text-[0.62em] font-medium align-middle select-none"
              style={{
                backgroundColor: darkBackground
                  ? 'rgba(249, 115, 22, 0.22)'
                  : 'rgba(234, 88, 12, 0.12)',
                color: darkBackground ? '#fb923c' : '#c2410c',
                border: '1px solid rgba(249, 115, 22, 0.45)',
              }}
            >
              {seg.text}
            </span>
          );
        }
        return null;
      })}
    </>
  );
}
