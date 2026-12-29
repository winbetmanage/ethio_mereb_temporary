import type { ReactNode } from "react";
import Link from "next/link";
import type { CategorySummary } from "@/types";

const INK = "#043827";
const PAPER = "#ffffff";
const TINT = "#dfeae4";
const GOLD = "#d9b455";

/**
 * What each stall sells, as line drawings. Everything stands on the counter at
 * y = 160. Shapes inherit an ink outline and a paper fill from the group in
 * Stall; tint and gold are the only accents, used once or twice per stall.
 */
const GOODS: Record<string, ReactNode> = {
  "exams-study": (
    <>
      <path d="M62 160V98H98L110 110V160Z" />
      <path d="M98 98V110H110M72 122H100M72 132H100M72 142H90" fill="none" />
      <path d="M130 160V148H184V160ZM134 148V136H180V148Z" />
      <path d="M130 160V148H184V160Z" fill={TINT} />
      <path d="M157 104L186 115L157 126L128 115Z" fill={INK} />
      <path d="M141 121V131Q157 138 173 131V121" fill="none" />
      <path d="M186 115V130" fill="none" stroke={GOLD} />
    </>
  ),
  children: (
    <>
      <path d="M58 116Q82 106 104 118Q126 106 150 116V158Q126 150 104 160Q82 150 58 158Z" />
      <path d="M104 118V160" fill="none" />
      <path d="M70 146L80 130L87 139L92 133L98 146" fill={TINT} />
      <path d="M114 128Q126 123 140 126M114 137Q126 132 140 135M114 146Q124 142 132 143" fill="none" />
      <path d="M164 160V134H184V160Z" fill={TINT} />
      <path d="M169 134V108L172 102L175 108V134M179 134V114" fill="none" />
      <path d="M169 108L172 102L175 108Z" fill={GOLD} />
    </>
  ),
  business: (
    <>
      <path d="M58 122H124V160H58Z" fill={TINT} />
      <path d="M78 122V112H104V122M58 138H124" fill="none" />
      <path d="M86 133H96V143H86Z" fill={GOLD} />
      <path d="M138 100H184V160H138Z" />
      <path d="M147 150V136M157 150V128M167 150V132M176 150V118" fill="none" />
      <path d="M147 112H166" fill="none" />
    </>
  ),
  "skills-career": (
    <>
      <path d="M62 98H112V160H62Z" />
      <circle cx="76" cy="113" r="6" fill={TINT} />
      <path d="M89 110H103M89 117H99M71 130H103M71 139H103M71 148H92" fill="none" />
      <path d="M130 160V146H148V132H166V118H184V160Z" fill={TINT} />
      <path d="M175 118V98" fill="none" />
      <path d="M175 98H189L185 103L189 108H175Z" fill={GOLD} />
    </>
  ),
  money: (
    <>
      <path d="M60 114Q60 108 66 108H108Q114 108 114 114V154Q114 160 108 160H66Q60 160 60 154Z" />
      <path d="M66 98H108V108H66Z" fill={TINT} />
      <path d="M72 153H102M74 146H100M71 139H98M76 132H102" fill="none" stroke={GOLD} strokeWidth="4" />
      <path d="M128 140H186V160H128Z" fill={TINT} />
      <circle cx="157" cy="150" r="5" />
      <path d="M134 140V131H180V140" />
      <circle cx="157" cy="113" r="14" />
      <circle cx="157" cy="113" r="9" fill="none" stroke={GOLD} />
    </>
  ),
  "culture-faith": (
    <>
      <path d="M84 104H96L95 122Q112 128 112 142Q112 160 90 160Q68 160 68 142Q68 128 85 122Z" fill={TINT} />
      <path d="M84 104L87 97H93L96 104M76 126Q58 120 60 136Q62 146 69 146M108 131Q120 126 119 112" fill="none" />
      <path d="M71 137Q90 144 109 137" fill="none" stroke={GOLD} />
      <path d="M140 160L135 142H183L178 160Z" />
      <path d="M131 142Q138 114 159 108Q180 114 187 142Z" />
      <path d="M135 132Q159 139 183 132M142 121Q159 127 176 121" fill="none" />
      <path d="M133 137Q159 144 185 137" fill="none" stroke={GOLD} />
      <circle cx="159" cy="105" r="3.5" />
    </>
  ),
  "digital-creative": (
    <>
      <path d="M56 100H138V148H56Z" />
      <path d="M90 148H104V160H90ZM80 160H114" />
      <path d="M70 136C76 108 108 144 124 112" fill="none" stroke={GOLD} />
      <path d="M67 133H73V139H67ZM121 109H127V115H121Z" fill={INK} />
      <path d="M156 160V112H164V160ZM170 160V120H178V160Z" fill={TINT} />
      <path d="M156 112L160 102L164 112M170 120Q168 110 174 104Q180 110 178 120Z" />
    </>
  ),
  directories: (
    <>
      <path d="M58 128H122V160H58Z" fill={TINT} />
      <path d="M64 128V112H82L86 106H102L106 112H116V128M70 120H110" />
      <path d="M80 138H100V146H80Z" />
      <path d="M140 100H182V160H140Z" />
      <path d="M148 100V160M182 112H188V122H182M182 128H188V138H182" fill="none" />
      <circle cx="165" cy="121" r="5.5" fill={GOLD} />
      <path d="M154 142Q154 132 165 132Q176 132 176 142Z" fill="none" />
    </>
  ),
};

/** For categories added later: a few parcels. */
const PARCELS = (
  <>
    <path d="M66 122H114V160H66Z" fill={TINT} />
    <path d="M90 122V160" fill="none" stroke={GOLD} />
    <path d="M126 134H178V160H126ZM84 100H120V122H84Z" />
    <path d="M152 134V160M102 100V122" fill="none" />
  </>
);

/** Ten awning stripes: 16 wide at the rail, 20 wide at the hem. */
const STRIPES = Array.from({ length: 10 }, (_, index) => {
  const top = 40 + index * 16;
  const hem = 20 + index * 20;
  return `M${top} 22H${top + 16}L${hem + 20} 62V68A10 7 0 0 1 ${hem} 68V62Z`;
});

function Stall({ slug }: { slug: string }) {
  return (
    <svg viewBox="0 0 240 204" className="block h-auto w-full" aria-hidden="true">
      <path
        d="M36 60H204V160H36Z"
        className="fill-surface-muted transition-[fill] duration-300 group-hover:fill-gold-soft group-focus-visible:fill-gold-soft"
      />
      <g fill={PAPER} stroke={INK} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {GOODS[slug] ?? PARCELS}
      </g>

      {/* Posts, counter and front panel */}
      <g stroke={INK} strokeWidth="2" strokeLinejoin="round">
        <path d="M36 66V204M204 66V204" />
        <path d="M36 168H204V203H36Z" fill={PAPER} />
        <path d="M64 176V203M92 176V203M120 176V203M148 176V203M176 176V203" strokeOpacity="0.18" />
        <path d="M26 160H214V168H26Z" fill={PAPER} />
      </g>

      <g stroke={INK} strokeWidth="1.5" strokeLinejoin="round">
        {STRIPES.map((path, index) => (
          <path key={path} d={path} fill={index % 2 === 0 ? INK : PAPER} />
        ))}
        <path d="M38 17H202V22H38Z" fill={INK} />
      </g>
    </svg>
  );
}

/** Every category as a stall on one market street, with its own goods on the counter. */
export function MarketStreet({ categories }: { categories: CategorySummary[] }) {
  return (
    <ul className="grid grid-cols-2 gap-y-10 lg:grid-cols-4 lg:gap-y-14">
      {categories.map((category) => (
        <li key={category.id}>
          <Link href={`/category/${category.slug}`} className="group flex h-full flex-col focus-visible:outline-none">
            <span className="block border-b-2 border-forest px-2 sm:px-6">
              <Stall slug={category.slug} />
            </span>
            <span className="block px-2 pt-3.5 sm:px-6 sm:pt-4">
              <span className="block text-balance font-display text-base font-bold leading-tight text-forest underline decoration-transparent decoration-2 underline-offset-4 transition-colors group-hover:decoration-gold group-focus-visible:decoration-gold sm:text-xl">
                {category.name}
              </span>
              {category.description ? (
                <span className="mt-1.5 hidden text-[15px] leading-6 text-ink-muted sm:block">{category.description}</span>
              ) : null}
              {category.productCount > 0 ? (
                <span className="mt-2 block text-sm font-semibold text-brand-dark">
                  {category.productCount} product{category.productCount === 1 ? "" : "s"}
                </span>
              ) : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
