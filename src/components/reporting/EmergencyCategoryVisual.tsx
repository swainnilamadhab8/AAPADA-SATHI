import type { EmergencyCategory } from '../../services/emergencyReportService';

export function EmergencyCategoryVisual({
  category,
  selected = false,
}: {
  category: EmergencyCategory;
  selected?: boolean;
}) {
  const bg = selected ? '#FEF2F2' : '#F8FAFC';

  switch (category) {
    case 'trapped_rescue':
      return (
        <svg viewBox="0 0 160 100" className="w-full max-w-[136px] aspect-[16/10] rounded-xl" aria-hidden="true">
          <rect width="160" height="100" rx="12" fill={bg} />
          {/* Sky */}
          <rect x="0" y="0" width="160" height="62" rx="12" fill="#DBEAFE" />
          {/* Submerged House */}
          <rect x="34" y="42" width="52" height="30" fill="#FDE68A" stroke="#92400E" strokeWidth="2" />
          <polygon points="26,44 60,22 94,44" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
          {/* Person waving on roof */}
          <circle cx="60" cy="14" r="5.5" fill="#7C2D12" />
          <path d="M48 12 L56 20 L64 20 L72 12" stroke="#1E3A8A" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          <line x1="60" y1="19" x2="60" y2="27" stroke="#1E3A8A" strokeWidth="4" strokeLinecap="round" />
          {/* Rescue Lifebuoy */}
          <circle cx="122" cy="52" r="15" fill="#FFFFFF" stroke="#EA580C" strokeWidth="6" />
          <circle cx="122" cy="52" r="9" fill="#DBEAFE" />
          {/* Floodwater Waves */}
          <path d="M0 64 Q20 56 40 64 T80 64 T120 64 T160 64 L160 100 L0 100 Z" fill="#0284C7" />
          <path d="M0 78 Q20 70 40 78 T80 78 T120 78 T160 78 L160 100 L0 100 Z" fill="#0369A1" />
        </svg>
      );

    case 'road_blocked':
      return (
        <svg viewBox="0 0 160 100" className="w-full max-w-[136px] aspect-[16/10] rounded-xl" aria-hidden="true">
          <rect width="160" height="100" rx="12" fill="#ECFDF5" />
          {/* Road */}
          <polygon points="18,100 54,40 106,40 142,100" fill="#475569" />
          <line x1="80" y1="45" x2="80" y2="96" stroke="#FACC15" strokeWidth="3" strokeDasharray="7 6" />
          {/* Fallen Tree Trunk across road */}
          <path d="M22 68 L112 52 L116 64 L25 79 Z" fill="#78350F" />
          {/* Leafy Canopy */}
          <circle cx="114" cy="50" r="18" fill="#16A34A" />
          <circle cx="132" cy="58" r="14" fill="#15803D" />
          <circle cx="102" cy="62" r="12" fill="#22C55E" />
          {/* Warning Cone */}
          <polygon points="32,92 40,68 48,92" fill="#EA580C" />
          <rect x="29" y="92" width="22" height="4" rx="2" fill="#9A3412" />
          <rect x="35.5" y="78" width="9" height="4" fill="#FFFFFF" />
        </svg>
      );

    case 'electric_hazard':
      return (
        <svg viewBox="0 0 160 100" className="w-full max-w-[136px] aspect-[16/10] rounded-xl" aria-hidden="true">
          <rect width="160" height="100" rx="12" fill="#FEFCE8" />
          {/* Ground */}
          <rect x="0" y="76" width="160" height="24" fill="#CBD5E1" />
          {/* Tilted Broken Electric Pole */}
          <line x1="36" y1="86" x2="88" y2="20" stroke="#475569" strokeWidth="8" strokeLinecap="round" />
          <line x1="72" y1="26" x2="104" y2="34" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
          {/* Snapped Dangling Wires */}
          <path d="M74 27 Q90 55 72 78" stroke="#1E293B" strokeWidth="2.5" fill="none" />
          <path d="M102 34 Q122 54 114 80" stroke="#1E293B" strokeWidth="2.5" fill="none" />
          {/* Electric Sparks / Bolt */}
          <polygon points="116,52 106,66 115,66 108,82 128,63 118,63" fill="#EAB308" stroke="#B45309" strokeWidth="1.5" />
          <circle cx="72" cy="78" r="5" fill="#FACC15" />
        </svg>
      );

    case 'fire_hazard':
      return (
        <svg viewBox="0 0 160 100" className="w-full max-w-[136px] aspect-[16/10] rounded-xl" aria-hidden="true">
          <rect width="160" height="100" rx="12" fill="#FFF7ED" />
          {/* Gas Cylinder */}
          <rect x="102" y="42" width="30" height="44" rx="8" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
          <rect x="110" y="34" width="14" height="8" rx="2" fill="#991B1B" />
          <rect x="102" y="56" width="30" height="7" fill="#FACC15" />
          {/* Large Flames */}
          <path d="M62 86 C36 86 28 62 42 42 C46 50 52 50 54 40 C56 26 68 16 74 12 C76 26 88 34 86 52 C92 48 96 42 96 42 C104 60 94 86 62 86 Z" fill="#EA580C" />
          <path d="M63 86 C47 86 44 70 53 56 C58 62 62 60 65 48 C68 38 74 34 74 34 C76 46 84 54 80 68 C84 74 78 86 63 86 Z" fill="#FACC15" />
          {/* Ground */}
          <rect x="0" y="86" width="160" height="14" fill="#FED7AA" />
        </svg>
      );

    case 'medical_emergency':
      return (
        <svg viewBox="0 0 160 100" className="w-full max-w-[136px] aspect-[16/10] rounded-xl" aria-hidden="true">
          <rect width="160" height="100" rx="12" fill="#FEF2F2" />
          {/* Ambulance Body */}
          <rect x="22" y="34" width="84" height="44" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <path d="M106 44 L128 44 L138 60 L138 78 L106 78 Z" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="2" />
          <polygon points="111,48 124,48 131,59 111,59" fill="#93C5FD" />
          {/* Siren */}
          <rect x="74" y="26" width="14" height="8" rx="3" fill="#DC2626" />
          {/* Red Cross */}
          <rect x="56" y="43" width="12" height="28" rx="2" fill="#DC2626" />
          <rect x="48" y="51" width="28" height="12" rx="2" fill="#DC2626" />
          {/* Wheels */}
          <circle cx="48" cy="80" r="10" fill="#1E293B" />
          <circle cx="48" cy="80" r="4.5" fill="#CBD5E1" />
          <circle cx="118" cy="80" r="10" fill="#1E293B" />
          <circle cx="118" cy="80" r="4.5" fill="#CBD5E1" />
        </svg>
      );

    case 'flood_water':
      return (
        <svg viewBox="0 0 160 100" className="w-full max-w-[136px] aspect-[16/10] rounded-xl" aria-hidden="true">
          <rect width="160" height="100" rx="12" fill="#E0F2FE" />
          {/* Rain Cloud */}
          <circle cx="46" cy="24" r="12" fill="#94A3B8" />
          <circle cx="62" cy="20" r="14" fill="#64748B" />
          <circle cx="78" cy="24" r="11" fill="#94A3B8" />
          {/* Houses in floodwater */}
          <rect x="28" y="44" width="44" height="30" fill="#FDE68A" stroke="#92400E" strokeWidth="2" />
          <polygon points="22,46 50,26 78,46" fill="#B45309" />
          <rect x="92" y="50" width="42" height="24" fill="#FED7AA" stroke="#9A3412" strokeWidth="2" />
          <polygon points="86,52 113,34 140,52" fill="#DC2626" />
          {/* High Flood Waves */}
          <path d="M0 60 Q20 52 40 60 T80 60 T120 60 T160 60 L160 100 L0 100 Z" fill="#0EA5E9" />
          <path d="M0 76 Q20 68 40 76 T80 76 T120 76 T160 76 L160 100 L0 100 Z" fill="#0369A1" />
        </svg>
      );

    case 'lightning_storm':
      return (
        <svg viewBox="0 0 160 100" className="w-full max-w-[136px] aspect-[16/10] rounded-xl" aria-hidden="true">
          <rect width="160" height="100" rx="12" fill="#1E293B" />
          {/* Storm Cloud */}
          <circle cx="52" cy="28" r="16" fill="#64748B" />
          <circle cx="78" cy="24" r="20" fill="#475569" />
          <circle cx="106" cy="28" r="16" fill="#64748B" />
          <rect x="44" y="28" width="70" height="16" rx="8" fill="#475569" />
          {/* Bright Lightning Bolt */}
          <polygon
            points="84,38 66,64 79,64 68,90 100,58 86,58"
            fill="#FACC15"
            stroke="#FEF08A"
            strokeWidth="2"
          />
          {/* Ground & Small Hut */}
          <rect x="0" y="86" width="160" height="14" fill="#334155" />
          <rect x="22" y="68" width="24" height="18" fill="#94A3B8" />
          <polygon points="18,70 34,58 50,70" fill="#CBD5E1" />
        </svg>
      );

    case 'other_urgent':
    default:
      return (
        <svg viewBox="0 0 160 100" className="w-full max-w-[136px] aspect-[16/10] rounded-xl" aria-hidden="true">
          <rect width="160" height="100" rx="12" fill="#FFF1F2" />
          {/* Radiating Alert Rings */}
          <circle cx="80" cy="52" r="38" fill="none" stroke="#FCA5A5" strokeWidth="2.5" strokeDasharray="5 4" />
          {/* Warning Triangle */}
          <polygon
            points="80,18 118,80 42,80"
            fill="#DC2626"
            stroke="#991B1B"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          {/* Exclamation Mark */}
          <rect x="76.5" y="37" width="7" height="23" rx="3.5" fill="#FFFFFF" />
          <circle cx="80" cy="69" r="4" fill="#FFFFFF" />
        </svg>
      );
  }
}
