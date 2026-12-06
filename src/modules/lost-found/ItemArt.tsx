import type { ReactNode } from "react";

/**
 * Cartoon pictures for posts without a photo, one per category.
 * Drawn on a 160×120 canvas (the card's 4:3 frame). Anything not in the map (for example a category
 * an admin added later) gets the "Other" mystery box. Motion lives in globals.css (.art) and stops
 * for people who ask for reduced motion.
 */

const O = "#23302A"; // outline

function Face({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} stroke="none">
      <circle cx={-13} cy={6} r={3.2} fill="#F28B82" opacity={0.6} />
      <circle cx={13} cy={6} r={3.2} fill="#F28B82" opacity={0.6} />
      <g className="eyes">
        <circle cx={-8} cy={0} r={3.3} fill={O} />
        <circle cx={8} cy={0} r={3.3} fill={O} />
        <circle cx={-7} cy={-1.2} r={1} fill="#fff" />
        <circle cx={9} cy={-1.2} r={1} fill="#fff" />
      </g>
      <path d="M-5 7 Q0 12 5 7" fill="none" stroke={O} strokeWidth={2.5} strokeLinecap="round" />
    </g>
  );
}

const ART: Record<string, ReactNode> = {
  Phone: (
    <>
      <rect x={58} y={16} width={44} height={82} rx={10} fill="#3E4C59" />
      <rect x={63} y={25} width={34} height={62} rx={5} fill="#8FD3E8" />
      <rect x={74} y={19} width={12} height={3} rx={1.5} fill="#8FD3E8" stroke="none" />
      <circle cx={80} cy={92} r={2.6} fill="#8FD3E8" stroke="none" />
      <Face x={80} y={54} />
    </>
  ),
  "Laptop or tablet": (
    <>
      <rect x={42} y={24} width={76} height={52} rx={6} fill="#4A5866" />
      <rect x={48} y={30} width={64} height={40} rx={3} fill="#A7E0C4" />
      <path d="M30 78 H130 L122 92 H38 Z" fill="#9AA7B3" />
      <rect x={70} y={78} width={20} height={4} rx={2} fill="#6E7B87" stroke="none" />
      <Face x={80} y={48} />
    </>
  ),
  "Charger or cable": (
    <>
      <path d="M80 78 C80 100 112 94 124 104 C132 110 140 104 142 98" fill="none" strokeWidth={5} />
      <rect x={66} y={20} width={8} height={18} rx={2} fill="#C9CED3" />
      <rect x={86} y={20} width={8} height={18} rx={2} fill="#C9CED3" />
      <rect x={54} y={34} width={52} height={46} rx={12} fill="#F7F7F2" />
      <Face x={80} y={56} />
    </>
  ),
  Earphones: (
    <>
      <circle cx={80} cy={64} r={27} fill="#FFD27A" />
      <path d="M46 70 C44 24 116 24 114 70" fill="none" stroke="#5B6CF0" strokeWidth={8} />
      <rect x={38} y={56} width={18} height={30} rx={8} fill="#6C7BFF" />
      <rect x={104} y={56} width={18} height={30} rx={8} fill="#6C7BFF" />
      <Face x={80} y={66} />
      <path d="M128 40 l4 -8 M134 46 h8" fill="none" stroke="#5B6CF0" strokeWidth={3} className="spark" />
    </>
  ),
  "ID card": (
    <>
      <path d="M62 2 L80 30 L98 2" fill="none" stroke="#2F7DD1" strokeWidth={6} />
      <rect x={50} y={32} width={60} height={68} rx={7} fill="#FFFFFF" />
      <path d="M50 46 V39 a7 7 0 0 1 7 -7 H103 a7 7 0 0 1 7 7 V46 Z" fill="#2F7DD1" />
      <rect x={74} y={26} width={12} height={10} rx={2} fill="#C9CED3" />
      <rect x={57} y={54} width={22} height={26} rx={4} fill="#F2C9A0" />
      <rect x={84} y={57} width={20} height={4} rx={2} fill="#C9CED3" stroke="none" />
      <rect x={84} y={66} width={14} height={4} rx={2} fill="#C9CED3" stroke="none" />
      <rect x={57} y={86} width={47} height={4} rx={2} fill="#C9CED3" stroke="none" />
      <Face x={68} y={65} s={0.6} />
    </>
  ),
  "Wallet or purse": (
    <>
      <rect x={48} y={28} width={52} height={22} rx={3} fill="#8BCF8B" transform="rotate(-8 74 39)" />
      <rect x={38} y={40} width={84} height={56} rx={11} fill="#B5653A" />
      <rect x={88} y={56} width={40} height={24} rx={7} fill="#8E4A26" />
      <circle cx={99} cy={68} r={4.5} fill="#F2C14E" />
      <Face x={63} y={68} />
    </>
  ),
  Keys: (
    <>
      <circle cx={44} cy={44} r={13} fill="none" stroke="#9AA7B3" strokeWidth={5} />
      <path d="M52 52 L58 58" fill="none" strokeWidth={4} />
      <rect x={84} y={53} width={46} height={13} rx={3} fill="#F2C14E" />
      <path d="M112 66 v10 h6 v-10 M122 66 v7 h6 v-7" fill="#F2C14E" />
      <circle cx={72} cy={60} r={20} fill="#F2C14E" />
      <Face x={72} y={60} />
    </>
  ),
  "Bag or backpack": (
    <>
      <path d="M68 30 C68 14 92 14 92 30" fill="none" strokeWidth={5} />
      <rect x={46} y={28} width={68} height={74} rx={20} fill="#E46B4B" />
      <rect x={58} y={68} width={44} height={26} rx={9} fill="#C9533A" />
      <path d="M68 74 H92" fill="none" strokeWidth={3} />
      <Face x={80} y={48} />
    </>
  ),
  "Water bottle": (
    <>
      <rect x={68} y={10} width={24} height={14} rx={4} fill="#4F9DDE" />
      <rect x={71} y={23} width={18} height={9} fill="#DDE3EA" />
      <rect x={58} y={30} width={44} height={72} rx={13} fill="#5FC3E4" />
      <rect x={59.5} y={62} width={41} height={18} fill="#FFFFFF" opacity={0.75} stroke="none" />
      <Face x={80} y={46} />
      <path d="M124 30 C124 30 116 40 116 45 a8 8 0 0 0 16 0 C132 40 124 30 124 30 Z" fill="#8FD3E8" className="spark" />
    </>
  ),
  "Books or notes": (
    <>
      <rect x={52} y={18} width={60} height={82} rx={7} fill="#F2C14E" />
      {[28, 40, 52, 64, 76, 88].map((y) => (
        <circle key={y} cx={52} cy={y} r={4} fill="#FFFFFF" />
      ))}
      <rect x={66} y={30} width={36} height={14} rx={3} fill="#FFFFFF" />
      <Face x={84} y={68} />
    </>
  ),
  Clothing: (
    <>
      <path
        d="M60 22 L44 28 L28 50 L44 60 L50 52 V100 H110 V52 L116 60 L132 50 L116 28 L100 22 C96 34 64 34 60 22 Z"
        fill="#6C9BD2"
      />
      <path d="M80 34 V100" fill="none" strokeWidth={2} />
      <Face x={80} y={64} />
    </>
  ),
  Spectacles: (
    <>
      <path d="M38 56 L24 48 M122 56 L136 48" fill="none" strokeWidth={4} />
      <circle cx={58} cy={60} r={20} fill="#CFEFFF" strokeWidth={5} />
      <circle cx={102} cy={60} r={20} fill="#CFEFFF" strokeWidth={5} />
      <path d="M78 56 Q80 50 82 56" fill="none" strokeWidth={4} />
      <g className="eyes" stroke="none">
        <circle cx={60} cy={62} r={6} fill={O} />
        <circle cx={104} cy={62} r={6} fill={O} />
        <circle cx={62} cy={59.5} r={1.8} fill="#fff" />
        <circle cx={106} cy={59.5} r={1.8} fill="#fff" />
      </g>
      <path d="M72 92 Q80 98 88 92" fill="none" strokeWidth={3} />
    </>
  ),
  "Watch or jewellery": (
    <>
      <rect x={67} y={8} width={26} height={104} rx={9} fill="#5A4636" />
      <rect x={104} y={55} width={9} height={10} rx={2} fill="#C9A227" />
      <circle cx={80} cy={60} r={28} fill="#FFFFFF" stroke="#C9A227" strokeWidth={6} />
      <circle cx={80} cy={60} r={31} fill="none" />
      <Face x={80} y={60} />
    </>
  ),
  Umbrella: (
    <>
      <path d="M80 18 V10" fill="none" strokeWidth={4} />
      <path d="M80 64 V96 Q80 106 71 104" fill="none" strokeWidth={4} />
      <path d="M28 64 Q80 2 132 64 Q119 55 106 64 Q93 55 80 64 Q67 55 54 64 Q41 55 28 64 Z" fill="#9B6BD6" />
      <Face x={80} y={42} />
      <path d="M38 88 l-3 7 M48 96 l-3 7 M116 90 l-3 7" fill="none" stroke="#5FA8E4" strokeWidth={3} className="spark" />
    </>
  ),
  "Sports gear": (
    <>
      <circle cx={80} cy={60} r={36} fill="#C8E04A" />
      <path d="M52 38 Q68 60 52 84 M108 38 Q92 60 108 84" fill="none" stroke="#FFFFFF" strokeWidth={4} />
      <Face x={80} y={60} />
    </>
  ),
  "Calculator or stationery": (
    <>
      <rect x={112} y={22} width={10} height={70} rx={2} fill="#F2C14E" transform="rotate(14 117 57)" />
      <rect x={52} y={18} width={56} height={84} rx={9} fill="#4A5866" />
      <rect x={58} y={25} width={44} height={24} rx={4} fill="#A7E0C4" />
      {[0, 1, 2].flatMap((r) =>
        [0, 1, 2].map((c) => (
          <rect
            key={`${r}-${c}`}
            x={60 + c * 14}
            y={56 + r * 14}
            width={10}
            height={9}
            rx={2}
            fill={r === 2 && c === 2 ? "#F28C38" : "#DDE3EA"}
            stroke="none"
          />
        )),
      )}
      <Face x={80} y={36} s={0.75} />
    </>
  ),
  Other: (
    <>
      <rect x={46} y={46} width={68} height={54} rx={6} fill="#E8C27A" />
      <rect x={40} y={36} width={80} height={16} rx={4} fill="#D9A94E" />
      <path d="M80 36 V100" fill="none" stroke="#C4513A" strokeWidth={6} />
      <Face x={63} y={74} s={0.85} />
      <g className="spark">
        <circle cx={116} cy={22} r={12} fill="#FFFFFF" />
        <text x={116} y={28} textAnchor="middle" fontSize={17} fontWeight={800} fill={O} stroke="none">
          ?
        </text>
      </g>
    </>
  ),
};

export function ItemArt({ category, kind }: { category: string; kind: string }) {
  const art = ART[category] ?? ART.Other;
  return (
    <svg className={"art " + kind} viewBox="0 0 160 120" role="img" aria-label={`No photo. Drawing of: ${category}`}>
      <g className="spark" stroke="none">
        <path d="M18 22 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 Z" />
        <path d="M140 84 l2 4.5 4.5 2 -4.5 2 -2 4.5 -2 -4.5 -4.5 -2 4.5 -2 Z" />
      </g>
      <ellipse className="shadow" cx={80} cy={110} rx={34} ry={5} />
      <g className="bob" stroke={O} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round">
        {art}
      </g>
    </svg>
  );
}
