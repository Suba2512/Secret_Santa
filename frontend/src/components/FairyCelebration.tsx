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
 * Aesthetic Pinterest-inspired royal winter fairy with big expressive blinking eyes,
 * fluttering iridescent petal wings, gently swinging legs with golden slippers,
 * flowing lavender-plum hair, crescent-moon wand, and rosy joyful smile.
 */
function CuteSmilingFairy() {
  return (
    <svg
      className="fairy-svg"
      width="116"
      height="128"
      viewBox="0 0 140 156"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wingUpperGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fff8f0" stopOpacity="0.92" />
          <stop offset="48%" stopColor="#d9c2ff" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#f5d9a3" stopOpacity="0.58" />
        </linearGradient>
        <linearGradient id="wingLowerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f4dcff" stopOpacity="0.78" />
          <stop offset="100%" stopColor="#c4a4ed" stopOpacity="0.46" />
        </linearGradient>
        <linearGradient id="dressPetalGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#b188dc" />
          <stop offset="55%" stopColor="#6c4598" />
          <stop offset="100%" stopColor="#3c215b" />
        </linearGradient>
        <linearGradient id="hairGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#e8dff9" />
          <stop offset="52%" stopColor="#b59ad9" />
          <stop offset="100%" stopColor="#6a4b8f" />
        </linearGradient>
        <radialGradient id="skinGrad" cx="50%" cy="42%" r="58%">
          <stop offset="0%" stopColor="#fff1e6" />
          <stop offset="100%" stopColor="#f7dac9" />
        </radialGradient>
        <radialGradient id="wandOrbGrad" cx="40%" cy="40%" r="60%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#fae3a8" />
          <stop offset="100%" stopColor="#e6b868" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="eyeIrisGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#3c2459" />
          <stop offset="65%" stopColor="#6a4396" />
          <stop offset="100%" stopColor="#b89ae8" />
        </linearGradient>
      </defs>

      {/* Left delicate butterfly wings */}
      <g className="fairy-wing wing-left">
        <path
          d="M62 68 C34 26, 2 34, 14 64 C22 82, 48 80, 62 72 Z"
          fill="url(#wingUpperGrad)"
          stroke="#f5dfb0"
          strokeWidth="1.2"
        />
        <path
          d="M54 64 C36 44, 18 48, 22 62"
          stroke="#ffffff"
          strokeOpacity="0.48"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <path
          d="M62 76 C38 78, 16 96, 28 112 C40 122, 56 100, 62 82 Z"
          fill="url(#wingLowerGrad)"
          stroke="#e2cff9"
          strokeWidth="1"
        />
      </g>

      {/* Right delicate butterfly wings */}
      <g className="fairy-wing wing-right">
        <path
          d="M78 68 C106 26, 138 34, 126 64 C118 82, 92 80, 78 72 Z"
          fill="url(#wingUpperGrad)"
          stroke="#f5dfb0"
          strokeWidth="1.2"
        />
        <path
          d="M86 64 C104 44, 122 48, 118 62"
          stroke="#ffffff"
          strokeOpacity="0.48"
          strokeWidth="0.9"
          strokeLinecap="round"
        />
        <path
          d="M78 76 C102 78, 124 96, 112 112 C100 122, 84 100, 78 82 Z"
          fill="url(#wingLowerGrad)"
          stroke="#e2cff9"
          strokeWidth="1"
        />
      </g>

      {/* Moving cute legs with golden fairy slippers */}
      <g className="fairy-leg leg-left">
        <path
          d="M62 104 Q56 122 50 134"
          stroke="#f8dfcf"
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M45 135 Q49 131 54 134 Q52 140 46 139 Z"
          fill="#f2d999"
          stroke="#b88f46"
          strokeWidth="0.8"
        />
      </g>
      <g className="fairy-leg leg-right">
        <path
          d="M78 104 Q82 121 88 132"
          stroke="#f8dfcf"
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        <path
          d="M84 133 Q89 129 94 133 Q91 139 85 137 Z"
          fill="#f2d999"
          stroke="#b88f46"
          strokeWidth="0.8"
        />
      </g>

      {/* Flowing back hair curls */}
      <path
        d="M42 48 C34 62, 34 80, 44 90 C50 80, 52 70, 52 60 Z"
        fill="url(#hairGrad)"
      />
      <path
        d="M98 48 C106 62, 106 80, 96 90 C90 80, 88 70, 88 60 Z"
        fill="url(#hairGrad)"
      />

      {/* Layered petal dress with golden waist ribbon */}
      <path
        d="M60 76 Q70 72 80 76 L88 104 Q79 112 70 105 Q61 112 52 104 Z"
        fill="url(#dressPetalGrad)"
        stroke="#f2d999"
        strokeWidth="1.05"
      />
      <path
        d="M60 76 Q70 84 80 76 L94 102 Q84 114 70 108 Q56 114 46 102 Z"
        fill="#a37dd1"
        fillOpacity="0.32"
      />
      <path d="M58 84 Q70 88 82 84" stroke="#f5dfb0" strokeWidth="2" strokeLinecap="round" />

      {/* Graceful arms & delicate crescent-moon wand */}
      <path
        d="M58 79 Q47 82 41 74"
        stroke="#f8dfcf"
        strokeWidth="4.1"
        strokeLinecap="round"
      />
      <path
        d="M82 79 Q94 76 100 66"
        stroke="#f8dfcf"
        strokeWidth="4.1"
        strokeLinecap="round"
      />
      <g className="fairy-wand">
        <line
          x1="99"
          y1="67"
          x2="117"
          y2="40"
          stroke="#f2d999"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
        <circle cx="118" cy="39" r="11" fill="url(#wandOrbGrad)" />
        <path
          d="M119 32 A6.5 6.5 0 1 0 123 43 A4.8 4.8 0 1 1 119 32 Z"
          fill="#fff6db"
          stroke="#d4af63"
          strokeWidth="0.6"
        />
      </g>

      {/* Hair top volume */}
      <ellipse cx="70" cy="46" rx="25" ry="23" fill="url(#hairGrad)" />

      {/* Sweet soft round face */}
      <ellipse cx="70" cy="52" rx="21.5" ry="19.5" fill="url(#skinGrad)" />

      {/* Soft swept bangs */}
      <path
        d="M47 47 C52 34, 62 32, 70 35 C78 32, 88 34, 93 47 C85 40, 77 41, 70 46 C63 41, 55 40, 47 47 Z"
        fill="url(#hairGrad)"
      />

      {/* Tiny pearl-tipped golden crescent tiara */}
      <path
        d="M58 31 L62 23 L70 28 L78 23 L82 31 Z"
        fill="#f3daa0"
        stroke="#b88f46"
        strokeWidth="0.9"
      />
      <circle cx="62" cy="22" r="1.8" fill="#fff6e0" />
      <circle cx="70" cy="21" r="2.2" fill="#e6d3ff" />
      <circle cx="78" cy="22" r="1.8" fill="#fff6e0" />

      {/* Big expressive sparkling eyes with periodic cute blink */}
      <g className="fairy-eyes">
        {/* Left eye */}
        <ellipse cx="60.5" cy="53" rx="5.6" ry="6.2" fill="#ffffff" />
        <ellipse cx="61" cy="53.6" rx="4.2" ry="4.9" fill="url(#eyeIrisGrad)" />
        <circle cx="61" cy="53.8" r="2.2" fill="#1d1230" />
        <circle cx="59.3" cy="51.3" r="1.9" fill="#ffffff" />
        <circle cx="62.9" cy="55.6" r="1" fill="#fff4d6" />
        <path
          d="M54.6 50.2 Q60.5 45.2 66.2 50.0"
          stroke="#2f1c47"
          strokeWidth="1.9"
          strokeLinecap="round"
          fill="none"
        />

        {/* Right eye */}
        <ellipse cx="79.5" cy="53" rx="5.6" ry="6.2" fill="#ffffff" />
        <ellipse cx="79" cy="53.6" rx="4.2" ry="4.9" fill="url(#eyeIrisGrad)" />
        <circle cx="79" cy="53.8" r="2.2" fill="#1d1230" />
        <circle cx="77.3" cy="51.3" r="1.9" fill="#ffffff" />
        <circle cx="80.9" cy="55.6" r="1" fill="#fff4d6" />
        <path
          d="M73.8 50.0 Q79.5 45.2 85.4 50.2"
          stroke="#2f1c47"
          strokeWidth="1.9"
          strokeLinecap="round"
          fill="none"
        />
      </g>

      {/* Soft dreamy blush cheeks */}
      <ellipse cx="53.5" cy="59.5" rx="4.2" ry="2.2" fill="#f3a2ba" fillOpacity="0.58" />
      <ellipse cx="86.5" cy="59.5" rx="4.2" ry="2.2" fill="#f3a2ba" fillOpacity="0.58" />

      {/* Warm joyful smile */}
      <path
        d="M64.5 60.5 Q70 67.2 75.5 60.5"
        stroke="#8d4963"
        strokeWidth="2.1"
        strokeLinecap="round"
        fill="none"
      />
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
