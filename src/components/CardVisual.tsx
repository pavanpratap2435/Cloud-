import { useState } from 'react';
import type { BookingCategory } from '../types';

interface CardVisualProps {
  inventoryId: string;
  category: BookingCategory;
  imageUrl?: string;
  title: string;
}

const TRAIN_THEMES: Record<
  string,
  { skyTop: string; skyMid: string; skyBot: string; hull: string; stripe: string; hill: string; glow?: string }
> = {
  'TRN-202': {
    skyTop: '#064E3B',
    skyMid: '#059669',
    skyBot: '#A7F3D0',
    hull: '#F8FAFC',
    stripe: '#0D9488',
    hill: '#065F46',
  },
  'TRN-203': {
    skyTop: '#7C2D12',
    skyMid: '#F59E0B',
    skyBot: '#FEF3C7',
    hull: '#F8FAFC',
    stripe: '#1D4ED8',
    hill: '#92400E',
    glow: '#FDE68A',
  },
  'TRN-204': {
    skyTop: '#0F172A',
    skyMid: '#1E1B4B',
    skyBot: '#4338CA',
    hull: '#E2E8F0',
    stripe: '#DC2626',
    hill: '#0F172A',
    glow: '#E0E7FF',
  },
  'TRN-205': {
    skyTop: '#0C4A6E',
    skyMid: '#0284C7',
    skyBot: '#FDBA74',
    hull: '#FFFBEB',
    stripe: '#EA580C',
    hill: '#0F766E',
    glow: '#FED7AA',
  },
  'TRN-206': {
    skyTop: '#1E293B',
    skyMid: '#334155',
    skyBot: '#BAE6FD',
    hull: '#F0FDF4',
    stripe: '#16A34A',
    hill: '#334155',
  },
};

const FLIGHT_THEMES: Record<
  string,
  { skyTop: string; skyMid: string; skyBot: string; accent: string; orb: string; sea?: boolean }
> = {
  'FLT-302': {
    skyTop: '#450A0A',
    skyMid: '#B91C1C',
    skyBot: '#FDE68A',
    accent: '#DC2626',
    orb: '#FBBF24',
  },
  'FLT-303': {
    skyTop: '#0E7490',
    skyMid: '#06B6D4',
    skyBot: '#E0F2FE',
    accent: '#F97316',
    orb: '#FEF08A',
    sea: true,
  },
  'FLT-304': {
    skyTop: '#3B0764',
    skyMid: '#6D28D9',
    skyBot: '#FDE68A',
    accent: '#7C3AED',
    orb: '#FCD34D',
  },
  'FLT-305': {
    skyTop: '#020617',
    skyMid: '#0F172A',
    skyBot: '#1E3A8A',
    accent: '#EF4444',
    orb: '#E2E8F0',
  },
  'FLT-306': {
    skyTop: '#1E3A8A',
    skyMid: '#38BDF8',
    skyBot: '#F0FDF4',
    accent: '#0284C7',
    orb: '#FEF9C3',
  },
};

export function CardVisual({
  inventoryId,
  category,
  imageUrl,
  title,
}: CardVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (imageUrl && !imgFailed) {
    return (
      <div className="relative h-48 w-full overflow-hidden bg-slate-100">
        <img
          src={imageUrl}
          alt={title}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  if (category === 'bus') {
    const isMini = inventoryId === 'BUS-106';
    const gradId = `busGrad-${inventoryId}`;
    return (
      <div
        className="relative h-48 w-full overflow-hidden bg-slate-900"
        role="img"
        aria-label={title}
      >
        <svg
          viewBox="0 0 640 320"
          className="h-full w-full object-cover"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor={isMini ? '#064E3B' : '#1E3A8A'} />
              <stop offset="55%" stopColor={isMini ? '#0D9488' : '#2563EB'} />
              <stop offset="100%" stopColor={isMini ? '#A7F3D0' : '#F59E0B'} />
            </linearGradient>
          </defs>
          <rect width="640" height="320" fill={`url(#${gradId})`} />
          <path
            d="M0 225 Q160 155 340 205 T640 175 L640 320 L0 320 Z"
            fill={isMini ? '#065F46' : '#0F172A'}
            opacity="0.45"
          />
          <path
            d="M0 250 Q260 225 640 245 L640 320 L0 320 Z"
            fill="#1E293B"
          />
          <line
            x1="24"
            y1="286"
            x2="616"
            y2="280"
            stroke="#FDE68A"
            strokeWidth="4"
            strokeDasharray="28 22"
            opacity="0.75"
          />
          {isMini ? (
            <g transform="translate(155, 132)">
              <path
                d="M18 18 H266 C296 18 318 42 324 72 V98 H12 V28 C12 22 14 18 18 18 Z"
                fill="#F8FAFC"
              />
              <rect x="28" y="34" width="64" height="30" rx="5" fill="#0F172A" />
              <rect x="102" y="34" width="64" height="30" rx="5" fill="#0F172A" />
              <rect x="176" y="34" width="64" height="30" rx="5" fill="#0F172A" />
              <path d="M250 34 H296 L310 64 H250 Z" fill="#0F172A" />
              <rect x="14" y="74" width="308" height="8" fill="#059669" />
              <circle cx="82" cy="102" r="18" fill="#0F172A" />
              <circle cx="82" cy="102" r="8" fill="#CBD5E1" />
              <circle cx="256" cy="102" r="18" fill="#0F172A" />
              <circle cx="256" cy="102" r="8" fill="#CBD5E1" />
            </g>
          ) : (
            <g transform="translate(105, 118)">
              <rect x="10" y="16" width="415" height="98" rx="18" fill="#F8FAFC" />
              <rect x="30" y="32" width="276" height="34" rx="6" fill="#1E293B" />
              <rect x="316" y="32" width="90" height="44" rx="6" fill="#0F172A" />
              <rect x="28" y="80" width="380" height="10" rx="4" fill="#EA580C" />
              <circle cx="102" cy="116" r="19" fill="#0F172A" />
              <circle cx="102" cy="116" r="8" fill="#CBD5E1" />
              <circle cx="332" cy="116" r="19" fill="#0F172A" />
              <circle cx="332" cy="116" r="8" fill="#CBD5E1" />
            </g>
          )}
        </svg>
      </div>
    );
  }

  if (category === 'train') {
    const t = TRAIN_THEMES[inventoryId] ?? TRAIN_THEMES['TRN-202'];
    const gradId = `trainSky-${inventoryId}`;
    return (
      <div
        className="relative h-48 w-full overflow-hidden bg-slate-900"
        role="img"
        aria-label={title}
      >
        <svg
          viewBox="0 0 640 320"
          className="h-full w-full object-cover"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={t.skyTop} />
              <stop offset="55%" stopColor={t.skyMid} />
              <stop offset="100%" stopColor={t.skyBot} />
            </linearGradient>
          </defs>
          <rect width="640" height="320" fill={`url(#${gradId})`} />
          {t.glow && <circle cx="520" cy="84" r="34" fill={t.glow} opacity="0.65" />}
          <path
            d="M0 215 L120 145 L240 190 L380 120 L520 175 L640 135 L640 320 L0 320 Z"
            fill={t.hill}
            opacity="0.55"
          />
          <rect x="0" y="232" width="640" height="88" fill="#334155" />
          <rect x="0" y="226" width="640" height="10" fill="#94A3B8" />
          <path
            d="M40 320 V266 A34 34 0 0 1 108 266 V320 Z M170 320 V266 A34 34 0 0 1 238 266 V320 Z M300 320 V266 A34 34 0 0 1 368 266 V320 Z M430 320 V266 A34 34 0 0 1 498 266 V320 Z"
            fill="#0F172A"
            opacity="0.55"
          />
          <path
            d="M40 174 L488 174 C526 174 558 192 574 220 L40 220 Z"
            fill={t.hull}
          />
          <path d="M40 204 L562 204 L570 214 L40 214 Z" fill={t.stripe} />
          <path
            d="M492 180 C516 182 536 192 548 202 L492 202 Z"
            fill="#0F172A"
          />
          <g fill="#1E293B">
            <rect x="74" y="183" width="38" height="14" rx="3" />
            <rect x="122" y="183" width="38" height="14" rx="3" />
            <rect x="170" y="183" width="38" height="14" rx="3" />
            <rect x="234" y="183" width="38" height="14" rx="3" />
            <rect x="282" y="183" width="38" height="14" rx="3" />
            <rect x="330" y="183" width="38" height="14" rx="3" />
            <rect x="394" y="183" width="38" height="14" rx="3" />
            <rect x="442" y="183" width="38" height="14" rx="3" />
          </g>
          <circle cx="556" cy="212" r="4" fill="#FEF08A" />
        </svg>
      </div>
    );
  }

  if (category === 'flight') {
    const f = FLIGHT_THEMES[inventoryId] ?? FLIGHT_THEMES['FLT-302'];
    const gradId = `flightSky-${inventoryId}`;
    return (
      <div
        className="relative h-48 w-full overflow-hidden bg-slate-900"
        role="img"
        aria-label={title}
      >
        <svg
          viewBox="0 0 640 320"
          className="h-full w-full object-cover"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={f.skyTop} />
              <stop offset="52%" stopColor={f.skyMid} />
              <stop offset="100%" stopColor={f.skyBot} />
            </linearGradient>
          </defs>
          <rect width="640" height="320" fill={`url(#${gradId})`} />
          <circle cx="520" cy="195" r="44" fill={f.orb} opacity="0.65" />
          <path
            d="M0 265 Q80 230 165 255 Q245 215 340 248 Q435 210 530 245 Q590 232 640 250 L640 320 L0 320 Z"
            fill={f.sea ? '#0284C7' : '#FFFFFF'}
            opacity="0.72"
          />
          <path
            d="M0 285 Q110 250 230 278 Q350 242 470 275 Q560 255 640 275 L640 320 L0 320 Z"
            fill={f.sea ? '#0369A1' : '#F1F5F9'}
          />
          <g transform="translate(196, 108) rotate(-8)">
            <path
              d="M25 46 L188 30 C228 26 260 32 275 44 C258 56 226 60 186 58 L25 56 Z"
              fill="#FFFFFF"
            />
            <path d="M12 12 L48 44 L22 50 L4 24 Z" fill={f.accent} />
            <path d="M108 50 L175 88 L152 92 L85 52 Z" fill="#CBD5E1" />
            <path d="M126 35 L168 6 L152 6 L108 37 Z" fill="#E2E8F0" />
            <ellipse cx="148" cy="64" rx="16" ry="7" fill="#475569" />
            <path
              d="M222 36 C234 36 244 39 250 43 L222 44 Z"
              fill="#0F172A"
            />
          </g>
        </svg>
      </div>
    );
  }

  return (
    <div
      className="relative h-48 w-full overflow-hidden bg-slate-900"
      role="img"
      aria-label={title}
    >
      <svg
        viewBox="0 0 640 320"
        className="h-full w-full object-cover"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`hotelBay-${inventoryId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0F172A" />
            <stop offset="55%" stopColor="#1E3A8A" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <rect width="640" height="320" fill={`url(#hotelBay-${inventoryId})`} />
        <rect x="130" y="64" width="380" height="176" rx="10" fill="#F8FAFC" />
        <g fill="#0F172A">
          <rect x="158" y="90" width="54" height="32" rx="4" />
          <rect x="228" y="90" width="54" height="32" rx="4" />
          <rect x="298" y="90" width="54" height="32" rx="4" />
          <rect x="368" y="90" width="54" height="32" rx="4" />
          <rect x="438" y="90" width="44" height="32" rx="4" />
          <rect x="158" y="138" width="54" height="32" rx="4" />
          <rect x="228" y="138" width="54" height="32" rx="4" />
          <rect x="368" y="138" width="54" height="32" rx="4" />
          <rect x="438" y="138" width="44" height="32" rx="4" />
        </g>
        <rect x="292" y="156" width="66" height="84" rx="4" fill="#1D4ED8" />
        <rect x="0" y="238" width="640" height="82" fill="#0284C7" opacity="0.72" />
      </svg>
    </div>
  );
}
