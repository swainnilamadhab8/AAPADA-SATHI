export type DashboardFeatureId =
  | 'house'
  | 'crop'
  | 'livestock'
  | 'missing'
  | 'profile'
  | 'status';

export interface DashboardFeatureVisualProps {
  feature: DashboardFeatureId;
}

export function DashboardFeatureVisual({ feature }: DashboardFeatureVisualProps) {
  return (
    <div className="w-full h-24 rounded-xl bg-royal-50/70 border border-royal-100 flex items-center justify-center p-2 overflow-hidden">
      {feature === 'house' && (
        <svg viewBox="0 0 120 84" className="w-full h-full max-w-[116px]" aria-hidden="true">
          <rect x="6" y="6" width="108" height="72" rx="10" fill="#EFF6FF" />
          {/* Tilted damaged roof */}
          <path d="M22 40 L60 16 L98 36 L93 42 L60 24 L27 45 Z" fill="#1D4ED8" />
          <path d="M56 19 L62 29 L57 34" stroke="#FBBF24" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          {/* House body */}
          <rect x="30" y="40" width="60" height="28" rx="3" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="2" />
          {/* Door & cracked window */}
          <rect x="38" y="49" width="12" height="19" rx="2" fill="#93C5FD" stroke="#1E3A8A" strokeWidth="1.5" />
          <rect x="62" y="47" width="16" height="12" rx="2" fill="#DBEAFE" stroke="#1E3A8A" strokeWidth="1.5" />
          <path d="M62 47 L78 59 M72 47 L66 59" stroke="#DC2626" strokeWidth="1.5" />
          {/* Flood water wave at base */}
          <path d="M12 68 Q26 62 40 68 T68 68 T96 68 T108 68 L108 76 L12 76 Z" fill="#0284C7" opacity="0.85" />
        </svg>
      )}

      {feature === 'crop' && (
        <svg viewBox="0 0 120 84" className="w-full h-full max-w-[116px]" aria-hidden="true">
          <rect x="6" y="6" width="108" height="72" rx="10" fill="#F0FDF4" />
          {/* Sun/cloud */}
          <path d="M22 24 C22 18 30 16 34 20 C38 15 48 17 48 24 Z" fill="#94A3B8" />
          {/* Bent/damaged paddy stalks */}
          <path d="M30 58 Q32 38 44 30" stroke="#15803D" strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <ellipse cx="46" cy="29" rx="5" ry="2.5" transform="rotate(-25 46 29)" fill="#CA8A04" />
          <path d="M52 58 Q56 36 70 33" stroke="#15803D" strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <ellipse cx="72" cy="33" rx="5" ry="2.5" transform="rotate(10 72 33)" fill="#CA8A04" />
          <path d="M78 58 Q82 42 94 38" stroke="#16A34A" strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <ellipse cx="95" cy="38" rx="5" ry="2.5" transform="rotate(15 95 38)" fill="#CA8A04" />
          {/* Flooded field water */}
          <path d="M12 58 Q28 53 44 58 T76 58 T108 58 L108 76 L12 76 Z" fill="#0EA5E9" opacity="0.8" />
          <path d="M20 66 Q36 62 52 66 T84 66 T104 66" stroke="#E0F2FE" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        </svg>
      )}

      {feature === 'livestock' && (
        <svg viewBox="0 0 120 84" className="w-full h-full max-w-[116px]" aria-hidden="true">
          <rect x="6" y="6" width="108" height="72" rx="10" fill="#FFFBEB" />
          {/* Ground */}
          <rect x="10" y="60" width="100" height="14" rx="4" fill="#FDE68A" />
          {/* Cow / Cattle silhouette */}
          <rect x="26" y="34" width="38" height="20" rx="7" fill="#78350F" />
          <circle cx="67" cy="34" r="8" fill="#78350F" />
          <path d="M64 26 Q62 20 66 22 M70 26 Q73 20 71 23" stroke="#D97706" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          <rect x="29" y="52" width="4.5" height="12" rx="2" fill="#78350F" />
          <rect x="38" y="52" width="4.5" height="12" rx="2" fill="#78350F" />
          <rect x="52" y="52" width="4.5" height="12" rx="2" fill="#78350F" />
          <rect x="59" y="52" width="4.5" height="12" rx="2" fill="#78350F" />
          {/* Poultry / Hen */}
          <ellipse cx="90" cy="52" rx="10" ry="7.5" fill="#EA580C" />
          <circle cx="98" cy="44" r="4.5" fill="#EA580C" />
          <polygon points="102,43 107,45 102,47" fill="#FBBF24" />
          <path d="M88 59 L88 64 M93 59 L93 64" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
        </svg>
      )}

      {feature === 'missing' && (
        <svg viewBox="0 0 120 84" className="w-full h-full max-w-[116px]" aria-hidden="true">
          <rect x="6" y="6" width="108" height="72" rx="10" fill="#FEF2F2" />
          {/* Parent figure */}
          <circle cx="40" cy="27" r="8" fill="#1E3A8A" />
          <path d="M27 58 C27 43 53 43 53 58 Z" fill="#1D4ED8" />
          {/* Child/elder figure */}
          <circle cx="60" cy="34" r="6.5" fill="#0F766E" />
          <path d="M50 58 C50 46 70 46 70 58 Z" fill="#14B8A6" />
          {/* Search / magnifying glass */}
          <circle cx="86" cy="37" r="11" fill="#FFFFFF" stroke="#DC2626" strokeWidth="3" />
          <line x1="94" y1="45" x2="103" y2="55" stroke="#DC2626" strokeWidth="4" strokeLinecap="round" />
          <circle cx="86" cy="35" r="3" fill="#DC2626" />
          <path d="M81 43 C81 39 91 39 91 43" stroke="#DC2626" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      )}

      {feature === 'profile' && (
        <svg viewBox="0 0 120 84" className="w-full h-full max-w-[116px]" aria-hidden="true">
          <rect x="6" y="6" width="108" height="72" rx="10" fill="#F1F5F9" />
          {/* ID card */}
          <rect x="22" y="16" width="76" height="52" rx="8" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="2" />
          <circle cx="42" cy="38" r="9" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="2" />
          <path d="M30 58 C30 49 54 49 54 58" fill="#1D4ED8" />
          {/* Lines */}
          <rect x="60" y="30" width="28" height="5" rx="2.5" fill="#1E3A8A" />
          <rect x="60" y="40" width="22" height="4" rx="2" fill="#94A3B8" />
          <rect x="60" y="49" width="26" height="4" rx="2" fill="#CBD5E1" />
          {/* Verified badge */}
          <circle cx="92" cy="58" r="9" fill="#0D9488" />
          <path d="M88 58 L91 61 L97 55" stroke="#FFFFFF" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}

      {feature === 'status' && (
        <svg viewBox="0 0 120 84" className="w-full h-full max-w-[116px]" aria-hidden="true">
          <rect x="6" y="6" width="108" height="72" rx="10" fill="#EFF6FF" />
          {/* Clipboard */}
          <rect x="32" y="14" width="56" height="58" rx="7" fill="#FFFFFF" stroke="#1E3A8A" strokeWidth="2" />
          <rect x="46" y="10" width="28" height="9" rx="4" fill="#1D4ED8" />
          {/* Progress rows */}
          <circle cx="44" cy="32" r="4.5" fill="#0D9488" />
          <path d="M42 32 L43.5 33.5 L46.5 30.5" stroke="#FFFFFF" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <rect x="53" y="30" width="26" height="4" rx="2" fill="#1E3A8A" />

          <circle cx="44" cy="46" r="4.5" fill="#2563EB" />
          <rect x="53" y="44" width="22" height="4" rx="2" fill="#64748B" />

          <circle cx="44" cy="60" r="4.5" fill="#CBD5E1" />
          <rect x="53" y="58" width="18" height="4" rx="2" fill="#CBD5E1" />
        </svg>
      )}
    </div>
  );
}
