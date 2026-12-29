import type { ReactNode } from "react";

const CREAM = "#f4eee1";
const INK = "#043827";
const GOLD = "#d9b455";
const BRICK = "#a2452b";

/** Title set on a cover, one string per line. */
function Title({ lines, y, fill, size = 34 }: { lines: string[]; y: number; fill: string; size?: number }) {
  return (
    <text x="28" fontSize={size} fontWeight="800" letterSpacing="-0.8" fill={fill} className="font-display">
      {lines.map((line, index) => (
        <tspan key={line} x="28" y={y + index * size * 1.08}>
          {line}
        </tspan>
      ))}
    </text>
  );
}

function Small({ y, fill, children }: { y: number; fill: string; children: string }) {
  return (
    <text x="28" y={y} fontSize="16" fontWeight="500" fill={fill}>
      {children}
    </text>
  );
}

function ExamCover({ grade, band, paper }: { grade: "10" | "12"; band: string; paper: string }) {
  const answers = grade === "10" ? [1, 3, 0, 2, 1] : [2, 0, 3, 1, 2];
  return (
    <>
      <rect width="300" height="400" fill={paper} />
      <rect width="300" height="178" fill={band} />
      <text x="26" y="58" fontSize="20" fontWeight="600" fill="#ffffff">
        Grade
      </text>
      <text x="20" y="160" fontSize="124" fontWeight="800" letterSpacing="-6" fill="#ffffff" className="font-display">
        {grade}
      </text>
      {answers.map((answer, row) => (
        <g key={row} transform={`translate(0 ${204 + row * 24})`}>
          <text x="28" y="5" fontSize="13" fontWeight="600" fill={INK}>
            {row + 1}
          </text>
          {[0, 1, 2, 3].map((option) => (
            <circle
              key={option}
              cx={62 + option * 28}
              cy="0"
              r="7.5"
              fill={option === answer ? band : "none"}
              stroke={band}
              strokeWidth="1.5"
            />
          ))}
          <path d="M184 0H268" stroke={INK} strokeOpacity="0.2" strokeWidth="2" />
        </g>
      ))}
      <Title lines={["Exam papers", "with answers"]} y={346} fill={INK} size={27} />
    </>
  );
}

export const COVERS: Record<string, ReactNode> = {
  computer: (
    <>
      <rect width="300" height="400" fill="#12352f" />
      <g fill="none" stroke="#7fb3a1" strokeWidth="2">
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <path d={`M${114 + i * 24} 178V${150 - i * 14}H${300}`} />
            <path d={`M${114 + i * 24} 290V${308 + (3 - i) * 14}H0`} />
            <path d={`M94 ${198 + i * 24}H${64 - i * 12}V${150 - i * 4}`} />
            <path d={`M206 ${198 + i * 24}H${236 + (3 - i) * 12}V${316 + i * 4}`} />
          </g>
        ))}
      </g>
      <g fill={GOLD}>
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <circle cx={64 - i * 12} cy={150 - i * 4} r="3.5" />
            <circle cx={236 + (3 - i) * 12} cy={316 + i * 4} r="3.5" />
          </g>
        ))}
      </g>
      <rect x="94" y="178" width="112" height="112" rx="6" fill="#0a201c" stroke={GOLD} strokeWidth="2.5" />
      <rect x="116" y="200" width="68" height="68" rx="3" fill={GOLD} />
      <path d="M126 210H142M126 218H136" stroke="#12352f" strokeWidth="3" />
      <Title lines={["Computer", "Maintenance"]} y={54} fill={CREAM} />
      <Small y={378} fill="#b9d3ca">
        A practical repair guide
      </Small>
    </>
  ),
  economics: (
    <>
      <rect width="300" height="400" fill={CREAM} />
      <Title lines={["Economics", "Made Clear"]} y={58} fill={INK} />
      <path d="M44 136V334H268" fill="none" stroke={INK} strokeWidth="2.5" />
      <path d="M156 236V334M156 236H44" fill="none" stroke={INK} strokeWidth="1.5" strokeDasharray="4 5" />
      <path d="M62 150Q110 236 252 306" fill="none" stroke={BRICK} strokeWidth="6" strokeLinecap="round" />
      <path d="M62 314Q190 262 252 152" fill="none" stroke="#1f7a5c" strokeWidth="6" strokeLinecap="round" />
      <circle cx="156" cy="251" r="9" fill={CREAM} stroke={INK} strokeWidth="3" />
      <Small y={378} fill={INK}>
        Supply, demand and daily life
      </Small>
    </>
  ),
  photography: (
    <>
      <rect width="300" height="400" fill="#1b1d1f" />
      <circle cx="150" cy="222" r="112" fill="none" stroke="#55595d" strokeWidth="2" />
      <circle cx="150" cy="222" r="112" fill="none" stroke="#8c9196" strokeWidth="10" strokeDasharray="2 12.66" />
      <circle cx="150" cy="222" r="92" fill="#34383b" stroke={CREAM} strokeWidth="2.5" />
      <path d="M184 222L167 251.4H133L116 222L133 192.6H167Z" fill={GOLD} />
      <path d="M184.0 222.0L131.9 312.2M167.0 251.4L62.8 251.4M133.0 251.4L80.9 161.2M116.0 222.0L168.1 131.8M133.0 192.6L237.2 192.6M167.0 192.6L219.1 282.8" stroke={CREAM} strokeWidth="2.5" />
      <Title lines={["Photography"]} y={58} fill={CREAM} />
      <Small y={378} fill="#c3c7ca">
        Light, lens and composition
      </Small>
    </>
  ),
  history: (
    <>
      <rect width="300" height="400" fill={BRICK} />
      {/* Bete Giyorgis in Lalibela, seen from above */}
      <rect x="48" y="122" width="204" height="204" fill="#7d311c" />
      <g fill="none" stroke={CREAM} strokeLinejoin="miter">
        <path d="M118 142H182V192H232V256H182V306H118V256H68V192H118Z" fill={BRICK} strokeWidth="5" />
        <path d="M130 154H170V204H220V244H170V294H130V244H80V204H130Z" strokeWidth="3.5" />
        <path d="M141 165H159V215H209V233H159V283H141V233H91V215H141Z" strokeWidth="2.5" />
      </g>
      <Title lines={["A History", "of Ethiopia"]} y={54} fill={CREAM} />
      <text x="28" y="378" fontSize="24" fontWeight="800" fill={CREAM} className="font-ethiopic">
        ታሪክ
      </text>
    </>
  ),
  stories: (
    <>
      <rect width="300" height="400" fill="#26345a" />
      <circle cx="214" cy="166" r="38" fill="#f0dca0" />
      <circle cx="199" cy="156" r="34" fill="#26345a" />
      <g fill="#f0dca0">
        <circle cx="52" cy="142" r="2.5" />
        <circle cx="98" cy="176" r="2" />
        <circle cx="140" cy="136" r="2.5" />
        <circle cx="268" cy="214" r="2" />
        <circle cx="44" cy="214" r="2" />
        <circle cx="160" cy="206" r="2" />
      </g>
      <path d="M0 292Q70 232 150 276T300 250V400H0Z" fill="#3b4d7c" />
      <path d="M0 330Q90 286 180 320T300 306V400H0Z" fill="#1a2442" />
      {/* A tukul with a light on */}
      <path d="M92 278H140V314H92Z" fill="#c98f5a" />
      <path d="M80 282L116 238L152 282Z" fill="#8a5a34" />
      <path d="M109 292H123V314H109Z" fill="#f0dca0" />
      <Title lines={["Bedtime Stories", "for Kids"]} y={54} fill={CREAM} size={32} />
      <text x="28" y="378" fontSize="22" fontWeight="800" fill="#f0dca0" className="font-ethiopic">
        ተረት ተረት
      </text>
    </>
  ),
  grade10: <ExamCover grade="10" band="#1f6b52" paper="#ffffff" />,
  grade12: <ExamCover grade="12" band="#2f4a73" paper="#ffffff" />,
};
