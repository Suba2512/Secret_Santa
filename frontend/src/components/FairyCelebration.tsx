import { useEffect } from 'react';
import { X } from 'lucide-react';

export interface CelebrationPayload {
  id: string;
  eyebrow: string;
  title: string;
  message: string;
}

interface FairyCelebrationProps {
  celebration: CelebrationPayload | null;
  onClose: () => void;
}

/**
 * Custom hand-crafted SVG smiling fairy with fluttering amethyst-gold wings.
 * Flies gracefully across the viewport during joyful milestone celebrations.
 */
function CuteSmilingFairy() {
  return (
    <svg
      className="fairy-svg"
      width="92"
      height="92"
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Left wing */}
      <g className="fairy-wing wing-left">
        <path
          d="M52 54 C30 28, 6 32, 14 54 C20 68, 42 66, 52 58 Z"
          fill="url(#wingGrad)"
          fillOpacity="0.72"
          stroke="#f2d999"
          strokeWidth="1.2"
        />
        <path
          d="M52 62 C34 62, 16 74, 24 88 C32 96, 48 80, 52 66 Z"
          fill="url(#wingGrad)"
          fillOpacity="0.55"
          stroke="#cbb8f2"
          strokeWidth="1"
        />
      </g>

      {/* Right wing */}
      <g className="fairy-wing wing-right">
        <path
          d="M68 54 C90 28, 114 32, 106 54 C100 68, 78 66, 68 58 Z"
          fill="url(#wingGrad)"
          fillOpacity="0.72"
          stroke="#f2d999"
          strokeWidth="1.2"
        />
        <path
          d="M68 62 C86 62, 104 74, 96 88 C88 96, 72 80, 68 66 Z"
          fill="url(#wingGrad)"
          fillOpacity="0.55"
          stroke="#cbb8f2"
          strokeWidth="1"
        />
      </g>

      {/* Dress */}
      <path
        d="M52 66 Q60 62 68 66 L76 92 Q60 100 44 92 Z"
        fill="url(#dressGrad)"
        stroke="#f2d999"
        strokeWidth="1"
      />

      {/* Wand */}
      <line x1="74" y1="68" x2="95" y2="48" stroke="#f2d999" strokeWidth="2" strokeLinecap="round" />
      <circle cx="96" cy="47" r="4.5" fill="#fff3c9" />
      <circle cx="96" cy="47" r="8" fill="#f2d999" fillOpacity="0.28" />

      {/* Arms */}
      <path d="M51 67 Q42 72 39 67" stroke="#fde8d6" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M69 67 Q74 69 78 64" stroke="#fde8d6" strokeWidth="3.2" strokeLinecap="round" />

      {/* Soft hair halo */}
      <circle cx="60" cy="46" r="19" fill="#4f3570" />
      <circle cx="60" cy="48" r="15.5" fill="#fde8d6" />

      {/* Bangs */}
      <path
        d="M44 45 Q52 33 60 35 Q68 33 76 45 Q68 40 60 42 Q52 40 44 45 Z"
        fill="#4f3570"
      />

      {/* Tiny golden crown */}
      <path
        d="M52 31 L55 24 L60 29 L65 24 L68 31 Z"
        fill="#f2d999"
        stroke="#b58c42"
        strokeWidth="0.8"
      />

      {/* Bright happy eyes */}
      <circle cx="54.5" cy="47.5" r="2.2" fill="#231936" />
      <circle cx="65.5" cy="47.5" r="2.2" fill="#231936" />
      <circle cx="55.3" cy="46.7" r="0.8" fill="#ffffff" />
      <circle cx="66.3" cy="46.7" r="0.8" fill="#ffffff" />

      {/* Rosy cheeks */}
      <ellipse cx="50.5" cy="52" rx="2.8" ry="1.6" fill="#f29cb0" fillOpacity="0.65" />
      <ellipse cx="69.5" cy="52" rx="2.8" ry="1.6" fill="#f29cb0" fillOpacity="0.65" />

      {/* Big bright joyful smile */}
      <path
        d="M54 53 Q60 60 66 53"
        stroke="#7a3e54"
        strokeWidth="2.1"
        strokeLinecap="round"
        fill="none"
      />

      <defs>
        <linearGradient id="wingGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#efe8ff" />
          <stop offset="55%" stopColor="#b594e8" />
          <stop offset="100%" stopColor="#f2d999" />
        </linearGradient>
        <linearGradient id="dressGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8558b5" />
          <stop offset="100%" stopColor="#3c2159" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function FairyCelebration({ celebration, onClose }: FairyCelebrationProps) {
  useEffect(() => {
    if (!celebration) return;
    const timer = window.setTimeout(onClose, 5200);
    return () => window.clearTimeout(timer);
  }, [celebration, onClose]);

  if (!celebration) return null;

  return (
    <div className="celebration-backdrop" role="dialog" aria-modal="false" aria-label={celebration.title}>
      {/* Flying smiling fairy gliding gently across the scene */}
      <div className="fairy-flight" aria-hidden="true">
        <div className="fairy-aura" />
        <CuteSmilingFairy />
        <span className="fairy-dust d1" />
        <span className="fairy-dust d2" />
        <span className="fairy-dust d3" />
      </div>

      {/* Open, cardless celebration message */}
      <div className="celebration-stage">
        <button
          type="button"
          className="icon-btn celebration-close"
          onClick={onClose}
          aria-label="Close celebration"
        >
          <X size={16} />
        </button>

        <div className="celebration-fairy-crest">
          <CuteSmilingFairy />
        </div>
        <p className="eyebrow">{celebration.eyebrow}</p>
        <h3 className="celebration-title">{celebration.title}</h3>
        <div className="ornament-rule centered" aria-hidden="true" />
        <p className="celebration-copy">{celebration.message}</p>
        <button type="button" className="btn-gold" onClick={onClose}>
          Continue
        </button>
      </div>
    </div>
  );
}
