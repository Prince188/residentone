/**
 * @file Illustrations.js
 * @description Hand-drawn, flat line-and-fill illustrations shared across the public
 * marketing pages. Every scene uses the same emerald/sage/cream palette and a 520x320
 * canvas so pages can mix and match them without looking assembled from a kit.
 *
 * Exports: BillingIllustration, GateIllustration, LedgerIllustration,
 * NoticesIllustration, AmenitiesIllustration, SupportIllustration.
 */

const C = {
  ink: "#1b4836",
  deep: "#0f3d2c",
  mid: "#2f7355",
  soft: "#cfe5d5",
  pale: "#edf4ec",
  cream: "#f7f2e2",
  paper: "#fffdf6",
  sand: "#e8d8b4",
  skin: "#f1d8bd",
  skinLight: "#f7e6d3",
  teal: "#b9ded5",
  coral: "#ee9f7a",
  white: "#ffffff",
};

const FONT = "Figtree, system-ui, sans-serif";

/** Shared organic backdrop and ground hint used by every scene. */
function Backdrop({ fill = C.soft }) {
  return (
    <>
      <path
        d="M64 262C28 192 64 48 226 32c150-15 266 46 262 154-4 102-88 138-234 134C138 316 88 306 64 262Z"
        fill={fill}
      />
      <path
        d="M48 292c126-10 302-10 424 0"
        fill="none"
        stroke={C.mid}
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity=".35"
      />
    </>
  );
}

/** A small leafy sprig for the corners of scenes. */
function Sprig({ x = 452, y = 248, flip = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${flip} 1)`}>
      <path d="M-24 0h48l-8 40h-32z" fill={C.cream} stroke={C.ink} strokeWidth="2.8" />
      <path
        d="M0 0c-4-24-16-36-30-42M0 0c2-28 15-44 32-52M0-6c-2-20 4-34 13-44"
        fill="none"
        stroke={C.mid}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path d="M-32-42c-11-2-17-9-19-19 10 1 17 6 19 19ZM32-52c9-4 16-11 18-22-11 3-18 9-18 22ZM13-50c7-2 13-8 15-15-8 2-14 7-15 15Z" fill={C.mid} />
    </g>
  );
}

/** Repeating emerald striped boom barrier arm. */
function StripedArm({ transform }) {
  return (
    <g transform={transform}>
      <rect x="0" y="-8" width="136" height="16" rx="8" fill={C.white} stroke={C.ink} strokeWidth="3" />
      {[16, 52, 88].map((x) => (
        <path key={x} d={`M${x} -6l16 12h18l-16-12z`} fill={C.mid} opacity=".85" />
      ))}
    </g>
  );
}

/** Maintenance billing: phone receipt, UPI toast and rupee coin. */
export function BillingIllustration({ className = "" }) {
  return (
    <svg viewBox="0 0 520 320" className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <Backdrop />
      <Sprig x={452} y={248} />

      {/* Phone with the paid invoice open */}
      <g transform="rotate(-4 234 170)">
        <rect x="152" y="38" width="164" height="248" rx="24" fill={C.ink} />
        <rect x="161" y="49" width="146" height="226" rx="17" fill={C.paper} />
        <rect x="208" y="59" width="52" height="6" rx="3" fill={C.soft} />
        <rect x="177" y="82" width="114" height="56" rx="10" fill={C.pale} />
        <circle cx="199" cy="110" r="14" fill={C.mid} />
        <path d="M192 110l5 5 9-10" fill="none" stroke={C.white} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="221" y="98" width="54" height="8" rx="4" fill={C.soft} />
        <rect x="221" y="114" width="36" height="7" rx="3.5" fill={C.soft} />
        <text x="234" y="174" textAnchor="middle" fontFamily={FONT} fontSize="27" fontWeight="700" fill={C.deep}>
          ₹2,500
        </text>
        <rect x="191" y="190" width="86" height="22" rx="11" fill={C.mid} />
        <text x="234" y="205" textAnchor="middle" fontFamily={FONT} fontSize="10.5" fontWeight="700" fill={C.white} letterSpacing=".6">
          PAID VIA UPI
        </text>
        {[228, 242, 256].map((y, i) => (
          <rect key={y} x="181" y={y} width={i === 2 ? 66 : 108} height="6" rx="3" fill={C.soft} opacity=".8" />
        ))}
      </g>

      {/* Rupee coin tucked at the left */}
      <g transform="translate(104 238)">
        <circle r="30" fill={C.sand} stroke={C.ink} strokeWidth="3.2" />
        <circle r="21" fill="none" stroke={C.ink} strokeWidth="1.8" strokeDasharray="3 5" opacity=".45" />
        <text y="9" textAnchor="middle" fontFamily={FONT} fontSize="26" fontWeight="700" fill={C.ink}>
          ₹
        </text>
      </g>
      <g transform="translate(142 268)">
        <circle r="18" fill={C.cream} stroke={C.ink} strokeWidth="2.8" />
        <text y="6" textAnchor="middle" fontFamily={FONT} fontSize="16" fontWeight="700" fill={C.ink}>
          ₹
        </text>
      </g>

      {/* Floating UPI receipt toast */}
      <g transform="rotate(4 348 220)">
        <rect x="282" y="178" width="142" height="84" rx="12" fill={C.paper} stroke={C.ink} strokeWidth="3" />
        <circle cx="306" cy="204" r="13" fill={C.mid} />
        <path d="M300 204l4 4 8-9" fill="none" stroke={C.white} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="327" y="196" width="66" height="8" rx="4" fill={C.deep} />
        <rect x="327" y="210" width="46" height="6" rx="3" fill={C.soft} />
        <rect x="298" y="233" width="110" height="7" rx="3.5" fill={C.soft} />
        <rect x="298" y="246" width="76" height="7" rx="3.5" fill={C.soft} />
      </g>

      {/* Little motion marks */}
      <path d="M92 96l10 8m10-22 10 8M438 120l12-6m-16-14 12-4" stroke={C.mid} strokeWidth="2.6" strokeLinecap="round" fill="none" opacity=".65" />
    </svg>
  );
}

/** Gate security: visitor with a phone pass, guard with tablet, raised barrier. */
export function GateIllustration({ className = "" }) {
  return (
    <svg viewBox="0 0 520 320" className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <Backdrop />

      {/* Society gate: left and right pillars with a hanging sign */}
      <rect x="30" y="110" width="54" height="158" rx="4" fill={C.cream} stroke={C.ink} strokeWidth="3.2" />
      <rect x="22" y="98" width="70" height="15" rx="4" fill={C.pale} stroke={C.ink} strokeWidth="3" />
      <rect x="396" y="110" width="54" height="158" rx="4" fill={C.cream} stroke={C.ink} strokeWidth="3.2" />
      <rect x="388" y="98" width="70" height="15" rx="4" fill={C.pale} stroke={C.ink} strokeWidth="3" />
      <path d="M84 102c104-10 232-10 312 0" fill="none" stroke={C.ink} strokeWidth="3" />
      <rect x="188" y="58" width="108" height="42" rx="9" fill={C.deep} stroke={C.ink} strokeWidth="3" />
      <text x="242" y="85" textAnchor="middle" fontFamily={FONT} fontSize="18" fontWeight="700" fill={C.white} letterSpacing="2">
        GATE 1
      </text>
      <path d="M202 100v8m76-8v8" stroke={C.ink} strokeWidth="3" strokeLinecap="round" />

      {/* Raised boom barrier on the right side of the lane */}
      <g transform="translate(364 212) rotate(-72)">
        <StripedArm />
      </g>
      <rect x="357" y="204" width="20" height="62" rx="4" fill={C.cream} stroke={C.ink} strokeWidth="3" />
      <circle cx="367" cy="212" r="5" fill={C.mid} />

      {/* Guard in uniform, holding the gate console */}
      <g>
        <circle cx="328" cy="158" r="16" fill={C.skin} />
        <path d="M312 154c1-11 8-18 17-18 10 0 16 7 17 17-9-4-23-3-34 1Z" fill={C.deep} />
        <path d="M312 153h44v5h-44z" fill={C.deep} />
        <rect x="327" y="150" width="12" height="6" rx="2" fill={C.sand} />
        <path d="M309 182c4-8 12-12 20-12s17 4 21 12l5 42h-52z" fill={C.mid} stroke={C.ink} strokeWidth="2.6" />
        <path d="M322 180v44M322 192h-9M322 204h-7" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" opacity=".55" />
        <rect x="315" y="224" width="28" height="14" fill={C.deep} />
        <rect x="315" y="236" width="10" height="28" rx="3" fill={C.deep} />
        <rect x="333" y="236" width="10" height="28" rx="3" fill={C.deep} />
        <path d="M311 190l-22 10" fill="none" stroke={C.mid} strokeWidth="7" strokeLinecap="round" />
        <g transform="rotate(-8 286 204)">
          <rect x="272" y="188" width="30" height="38" rx="5" fill={C.paper} stroke={C.ink} strokeWidth="2.6" />
          <rect x="277" y="194" width="20" height="26" rx="2" fill={C.pale} />
          <path d="M281 202h12m-12 6h12m-12 6h7" stroke={C.mid} strokeWidth="2" strokeLinecap="round" />
        </g>
      </g>

      {/* Visitor holding up a pre-approved pass on their phone */}
      <g>
        <circle cx="182" cy="158" r="17" fill={C.skinLight} />
        <path d="M165 155c0-12 7-19 17-19 9 0 16 6 18 16-10-5-23-3-35 3Z" fill={C.ink} />
        <path d="M168 160c-3 8-2 16 1 22" fill="none" stroke={C.ink} strokeWidth="5" strokeLinecap="round" />
        <path d="M160 184c4-8 13-12 22-12s18 4 22 12l4 42h-52z" fill={C.sand} stroke={C.ink} strokeWidth="2.6" />
        <path d="M182 180v42m0-30 10 8" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" opacity=".5" />
        <rect x="166" y="226" width="13" height="38" rx="4" fill={C.deep} />
        <rect x="188" y="226" width="13" height="38" rx="4" fill={C.deep} />
        <path d="M204 190l20-4" fill="none" stroke={C.sand} strokeWidth="7" strokeLinecap="round" />
        <g transform="rotate(6 232 186)">
          <rect x="221" y="168" width="22" height="36" rx="4" fill={C.paper} stroke={C.ink} strokeWidth="2.6" />
          <rect x="226" y="174" width="12" height="12" rx="2" fill={C.mid} />
          <rect x="226" y="191" width="12" height="3" rx="1.5" fill={C.soft} />
          <rect x="226" y="196" width="8" height="3" rx="1.5" fill={C.soft} />
        </g>
      </g>

      {/* Pass confirmed bubble */}
      <g>
        <rect x="234" y="118" width="74" height="30" rx="15" fill={C.paper} stroke={C.ink} strokeWidth="2.4" />
        <path d="M258 147l-4 9 12-9" fill={C.paper} stroke={C.ink} strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M248 133l5 5 9-10" fill="none" stroke={C.mid} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <text x="288" y="137" textAnchor="middle" fontFamily={FONT} fontSize="10" fontWeight="700" fill={C.deep}>
          PASS OK
        </text>
      </g>

      {/* Trees and clipped hedges along the lane */}
      <g transform="translate(474 250)">
        <path d="M0 0v-42" stroke={C.ink} strokeWidth="5" strokeLinecap="round" />
        <path d="M-22-44c-2-18 12-30 26-30 16 0 28 12 26 30 2 14-10 24-26 24s-28-10-26-24Z" fill={C.mid} />
        <path d="M-8-64c4-8 12-12 21-10" fill="none" stroke={C.soft} strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform="translate(54 256)">
        <path d="M0 0v-34" stroke={C.ink} strokeWidth="4" strokeLinecap="round" />
        <path d="M-18-36c-2-14 9-24 20-24 13 0 22 10 20 24 2 11-8 19-20 19s-22-8-20-19Z" fill={C.mid} />
      </g>
      <path d="M92 264c10-14 26-16 38-8 8-12 28-12 38 0 10-4 22 0 28 8z" fill={C.mid} opacity=".45" />
      <path d="M232 270c94-8 182-8 244 0" fill="none" stroke={C.sand} strokeWidth="4" strokeLinecap="round" opacity=".8" />
    </svg>
  );
}

/** Audit ledgers: open book with charts, calculator and an "audit ready" stamp. */
export function LedgerIllustration({ className = "" }) {
  return (
    <svg viewBox="0 0 520 320" className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <Backdrop fill={C.pale} />

      {/* Audit ready tag */}
      <g transform="rotate(3 412 82)">
        <rect x="350" y="64" width="124" height="36" rx="9" fill={C.deep} stroke={C.ink} strokeWidth="2.6" />
        <path d="M366 82l5 5 9-10" fill="none" stroke={C.soft} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <text x="424" y="86" textAnchor="middle" fontFamily={FONT} fontSize="10.5" fontWeight="700" fill={C.white} letterSpacing=".8">
          AUDIT READY
        </text>
      </g>

      {/* Open ledger */}
      <path d="M74 134l188-18 190 18-2 112-190-18-190 20z" fill={C.soft} stroke={C.ink} strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M86 130c56-16 116-16 172-4v100c-56-12-114-12-172 4z" fill={C.paper} stroke={C.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M258 126c58-14 118-12 180 4v100c-60-16-122-16-180-4z" fill={C.cream} stroke={C.ink} strokeWidth="3" strokeLinejoin="round" />
      <path d="M258 126v100" stroke={C.ink} strokeWidth="3" />

      {/* Left page: list of settled dues with ticks */}
      {[148, 166, 184, 202].map((y) => (
        <g key={y}>
          <circle cx="108" cy={y - 2} r="5" fill={C.mid} />
          <path d={`M105 ${y - 2}l2 2 4-4`} fill="none" stroke={C.white} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          <path d={`M120 ${y}c30-4 68-5 110-3`} fill="none" stroke={C.soft} strokeWidth="4" strokeLinecap="round" />
        </g>
      ))}
      <path d="M120 218c32-5 74-6 112-4" fill="none" stroke={C.ink} strokeWidth="3" strokeLinecap="round" opacity=".55" />

      {/* Right page: rising collection chart */}
      <path d="M292 198h130" stroke={C.ink} strokeWidth="2.4" strokeLinecap="round" opacity=".5" />
      {[
        { x: 310, h: 40, fill: C.soft },
        { x: 340, h: 62, fill: C.mid },
        { x: 370, h: 82, fill: C.deep },
      ].map((b) => (
        <rect key={b.x} x={b.x} y={194 - b.h} width="18" height={b.h} rx="4" fill={b.fill} />
      ))}
      <path d="M300 168c26-10 58-22 96-36m-18 0 18 0-4 18" fill="none" stroke={C.ink} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="300" y="140" width="64" height="7" rx="3.5" fill={C.soft} />

      {/* Calculator on the left */}
      <g transform="translate(34 178)">
        <rect width="84" height="106" rx="10" fill={C.cream} stroke={C.ink} strokeWidth="3" />
        <rect x="10" y="10" width="64" height="22" rx="4" fill={C.pale} stroke={C.ink} strokeWidth="2" />
        <text x="66" y="26" textAnchor="end" fontFamily={FONT} fontSize="12" fontWeight="700" fill={C.deep}>
          96.4%
        </text>
        {[0, 1, 2].map((r) =>
          [0, 1, 2].map((c) => (
            <rect
              key={`${r}-${c}`}
              x={12 + c * 21}
              y={42 + r * 18}
              width="15"
              height="12"
              rx="3"
              fill={r === 2 && c === 2 ? C.mid : C.white}
              stroke={C.ink}
              strokeWidth="1.6"
            />
          ))
        )}
      </g>

      {/* Coin stack and pen */}
      <g transform="translate(458 230)">
        <ellipse cx="0" cy="22" rx="26" ry="8" fill={C.sand} stroke={C.ink} strokeWidth="2.6" />
        <path d="M-26 22v-12c0-5 12-8 26-8s26 3 26 8v12" fill={C.cream} stroke={C.ink} strokeWidth="2.6" />
        <ellipse cx="0" cy="10" rx="26" ry="8" fill={C.cream} stroke={C.ink} strokeWidth="2.6" />
        <path d="M-26 10v-12c0-5 12-8 26-8s26 3 26 8v12" fill={C.sand} stroke={C.ink} strokeWidth="2.6" />
        <ellipse cx="0" cy="-2" rx="26" ry="8" fill={C.cream} stroke={C.ink} strokeWidth="2.6" />
        <text x="0" y="-0" textAnchor="middle" fontFamily={FONT} fontSize="11" fontWeight="700" fill={C.ink}>
          ₹
        </text>
      </g>
      <g transform="rotate(-20 314 262)">
        <rect x="250" y="256" width="120" height="11" rx="5.5" fill={C.deep} stroke={C.ink} strokeWidth="2.4" />
        <path d="M370 256l16 5.5-16 5.5z" fill={C.sand} stroke={C.ink} strokeWidth="2.4" strokeLinejoin="round" />
      </g>

      <path d="M420 138c10-2 18-8 22-18m-22 32c14-1 26-8 32-20" fill="none" stroke={C.mid} strokeWidth="2.6" strokeLinecap="round" opacity=".6" />
    </svg>
  );
}

/** Community governance: pin board with notices and a ballot box. */
export function NoticesIllustration({ className = "" }) {
  return (
    <svg viewBox="0 0 520 320" className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <Backdrop fill={C.cream} />

      {/* Notice board frame */}
      <rect x="70" y="44" width="294" height="190" rx="12" fill={C.sand} stroke={C.ink} strokeWidth="4" />
      <rect x="86" y="60" width="262" height="158" rx="6" fill="#e9dcc0" />

      {/* Pinned notice 1: circular with lines */}
      <g transform="rotate(-3 168 120)">
        <rect x="102" y="74" width="116" height="106" rx="4" fill={C.paper} stroke={C.ink} strokeWidth="2.4" />
        <rect x="114" y="86" width="58" height="9" rx="4.5" fill={C.mid} />
        {[106, 118, 130, 142, 154].map((y, i) => (
          <rect key={y} x="114" y={y} width={i === 4 ? 56 : 90} height="5" rx="2.5" fill={C.soft} />
        ))}
        <circle cx="160" cy="75" r="6" fill={C.deep} stroke={C.ink} strokeWidth="2" />
      </g>

      {/* Pinned notice 2: small chart */}
      <g transform="rotate(3 282 122)">
        <rect x="226" y="78" width="110" height="88" rx="4" fill={C.cream} stroke={C.ink} strokeWidth="2.4" />
        <rect x="238" y="90" width="48" height="8" rx="4" fill={C.deep} />
        {[246, 256, 266, 276, 286, 296].map((x, i) => (
          <rect key={x} x={x} y={142 - i * 6} width="7" height={22 + i * 6} rx="2" fill={i % 2 ? C.mid : C.soft} />
        ))}
        <path d="M238 152h86" stroke={C.ink} strokeWidth="2" strokeLinecap="round" opacity=".5" />
        <circle cx="282" cy="80" r="6" fill={C.deep} stroke={C.ink} strokeWidth="2" />
      </g>

      {/* Pinned notice 3: meeting reminder */}
      <g transform="rotate(-1 190 190)">
        <rect x="132" y="158" width="116" height="52" rx="4" fill={C.paper} stroke={C.ink} strokeWidth="2.4" />
        <circle cx="150" cy="176" r="8" fill={C.mid} />
        <path d="M147 176l2 2 4-4" fill="none" stroke={C.white} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="166" y="170" width="66" height="7" rx="3.5" fill={C.deep} />
        <rect x="146" y="190" width="86" height="5" rx="2.5" fill={C.soft} />
        <circle cx="190" cy="160" r="6" fill={C.deep} stroke={C.ink} strokeWidth="2" />
      </g>

      {/* Ballot box on a small table */}
      <rect x="356" y="238" width="142" height="10" rx="4" fill={C.cream} stroke={C.ink} strokeWidth="3" />
      <path d="M374 248v28m106-28v28" stroke={C.ink} strokeWidth="3" strokeLinecap="round" />
      <g>
        <rect x="374" y="176" width="108" height="66" rx="8" fill={C.mid} stroke={C.ink} strokeWidth="3" />
        <rect x="392" y="186" width="72" height="9" rx="4.5" fill={C.deep} />
        <g transform="rotate(-10 430 178)">
          <rect x="398" y="142" width="64" height="42" rx="4" fill={C.paper} stroke={C.ink} strokeWidth="2.4" />
          <path d="M398 144l32 20 32-20" fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="446" cy="154" r="7" fill={C.sand} stroke={C.ink} strokeWidth="2" />
          <path d="M443 154l2 2 4-4" fill="none" stroke={C.deep} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <text x="428" y="230" textAnchor="middle" fontFamily={FONT} fontSize="10" fontWeight="700" fill={C.white} letterSpacing="1.2">
          BALLOT
        </text>
      </g>

      {/* Megaphone announcing the notice */}
      <g transform="translate(84 232)">
        <path d="M0 14l48-22v58L0 38z" fill={C.mid} stroke={C.ink} strokeWidth="2.8" strokeLinejoin="round" />
        <rect x="-14" y="14" width="16" height="24" rx="5" fill={C.deep} stroke={C.ink} strokeWidth="2.4" />
        <path d="M20 38l4 20 12-3-4-17" fill={C.sand} stroke={C.ink} strokeWidth="2.4" strokeLinejoin="round" />
        <path d="M64 8l12-6m-12 22 14 0m-14 14 12 6" fill="none" stroke={C.mid} strokeWidth="2.6" strokeLinecap="round" />
      </g>
      <Sprig x={482} y={236} flip={-1} />

      <path d="M42 292c126-10 302-10 424 0" fill="none" stroke={C.mid} strokeWidth="2.5" strokeLinecap="round" opacity=".3" />
    </svg>
  );
}

/** Amenities: clubhouse, swimming pool and a sunny afternoon. */
export function AmenitiesIllustration({ className = "" }) {
  return (
    <svg viewBox="0 0 520 320" className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <Backdrop fill={C.soft} />

      {/* Sun */}
      <g transform="translate(456 66)">
        <circle r="22" fill={C.sand} />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
          <path
            key={a}
            d="M0 -30v-9"
            stroke={C.sand}
            strokeWidth="3.5"
            strokeLinecap="round"
            transform={`rotate(${a})`}
          />
        ))}
      </g>

      {/* Clubhouse building */}
      <g>
        <rect x="56" y="104" width="224" height="164" rx="3" fill={C.paper} stroke={C.ink} strokeWidth="3.2" />
        <rect x="44" y="88" width="248" height="18" rx="4" fill={C.deep} stroke={C.ink} strokeWidth="3" />
        <rect x="106" y="56" width="124" height="32" rx="8" fill={C.deep} stroke={C.ink} strokeWidth="2.8" />
        <text x="168" y="77" textAnchor="middle" fontFamily={FONT} fontSize="11" fontWeight="700" fill={C.white} letterSpacing="1.2">
          CLUBHOUSE
        </text>
        {/* Windows */}
        <rect x="74" y="126" width="82" height="58" rx="4" fill={C.pale} stroke={C.ink} strokeWidth="2.4" />
        <path d="M115 126v58M74 155h82" stroke={C.ink} strokeWidth="2.2" opacity=".55" />
        <path d="M84 174l22-28m18 10 12-15" stroke={C.soft} strokeWidth="4" strokeLinecap="round" />
        <rect x="184" y="126" width="82" height="58" rx="4" fill={C.pale} stroke={C.ink} strokeWidth="2.4" />
        <path d="M225 126v58M184 155h82" stroke={C.ink} strokeWidth="2.2" opacity=".55" />
        <path d="M194 174l22-28m16 10 14-18" stroke={C.soft} strokeWidth="4" strokeLinecap="round" />
        {/* Door */}
        <rect x="136" y="206" width="54" height="62" rx="4" fill={C.mid} stroke={C.ink} strokeWidth="2.6" />
        <rect x="144" y="214" width="38" height="22" rx="3" fill={C.soft} />
        <circle cx="180" cy="240" r="3" fill={C.sand} />
        <path d="M126 206h74" stroke={C.ink} strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* Pool deck and water */}
      <path d="M288 212h176c14 0 24 10 24 24v22c0 14-10 24-24 24H288c-14 0-24-10-24-24v-22c0-14 10-24 24-24Z" fill={C.teal} stroke={C.ink} strokeWidth="3.2" />
      <path d="M276 232h216M268 250h232M278 268h212" fill="none" stroke={C.white} strokeWidth="3" strokeLinecap="round" opacity=".7" />
      {/* Pool ladder */}
      <path d="M450 212v68m22-68v68m-22-22h22m-22-24h22" fill="none" stroke={C.ink} strokeWidth="3.2" strokeLinecap="round" />
      {/* Float ring */}
      <circle cx="336" cy="248" r="17" fill={C.sand} stroke={C.ink} strokeWidth="2.8" />
      <circle cx="336" cy="248" r="7" fill={C.teal} stroke={C.ink} strokeWidth="2.4" />
      <path d="M322 240c8 5 20 5 28 0m-28 16c8-5 20-5 28 0" fill="none" stroke={C.coral} strokeWidth="5" strokeLinecap="round" />

      {/* Small tree and pool chair */}
      <g transform="translate(462 206)">
        <path d="M0 0v-30" stroke={C.ink} strokeWidth="4" strokeLinecap="round" />
        <path d="M-17-30c-2-14 9-24 20-24 12 0 22 10 20 24 2 11-8 19-20 19s-22-8-20-19Z" fill={C.mid} />
      </g>
      <g transform="translate(292 196)">
        <path d="M0 0h56l-8 22H10Z" fill={C.cream} stroke={C.ink} strokeWidth="2.6" strokeLinejoin="round" />
        <path d="M14 22l-4 22m36-22 4 22" stroke={C.ink} strokeWidth="2.8" strokeLinecap="round" />
        <path d="M-2 0l-14-28m16 26 18-24" fill="none" stroke={C.ink} strokeWidth="2.8" strokeLinecap="round" />
        <path d="M-20-30c12-6 28-6 42 2-12 8-28 8-42-2Z" fill={C.coral} stroke={C.ink} strokeWidth="2.6" />
      </g>

      <Sprig x={44} y={246} />
    </svg>
  );
}

/** Contact & support: two people chatting with quick replies overhead. */
export function SupportIllustration({ className = "" }) {
  return (
    <svg viewBox="0 0 520 320" className={className} aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <Backdrop fill={C.pale} />

      {/* Chat bubbles */}
      <g>
        <rect x="268" y="36" width="170" height="62" rx="16" fill={C.paper} stroke={C.ink} strokeWidth="2.8" />
        <path d="M296 97l-6 14 18-14" fill={C.paper} stroke={C.ink} strokeWidth="2.8" strokeLinejoin="round" />
        <rect x="286" y="52" width="122" height="9" rx="4.5" fill={C.deep} />
        <rect x="286" y="68" width="134" height="6" rx="3" fill={C.soft} />
        <rect x="286" y="80" width="92" height="6" rx="3" fill={C.soft} />
      </g>
      <g>
        <rect x="314" y="112" width="116" height="40" rx="14" fill={C.mid} stroke={C.ink} strokeWidth="2.6" />
        <path d="M410 151l8 12 2-15" fill={C.mid} stroke={C.ink} strokeWidth="2.6" strokeLinejoin="round" />
        <rect x="330" y="125" width="84" height="7" rx="3.5" fill={C.white} />
        <rect x="330" y="137" width="54" height="6" rx="3" fill={C.soft} />
      </g>

      {/* Support agent with headset */}
      <g>
        <circle cx="146" cy="124" r="30" fill={C.skin} />
        <path d="M116 124c-2-22 10-38 30-38 20 0 32 14 32 36-10-8-24-12-38-8-9 3-18 6-24 10Z" fill={C.ink} />
        <path d="M116 120c-8 2-12 12-8 22 3 9 10 12 14 8" fill="none" stroke={C.mid} strokeWidth="5" strokeLinecap="round" />
        <path d="M174 112c12-2 20 6 20 16 0 10-7 17-16 17" fill="none" stroke={C.mid} strokeWidth="5" strokeLinecap="round" />
        <circle cx="180" cy="142" r="5" fill={C.mid} />
        <path d="M180 146c0 12-8 18-20 20" fill="none" stroke={C.ink} strokeWidth="2.8" strokeLinecap="round" />
        <circle cx="132" cy="128" r="2.5" fill={C.ink} />
        <circle cx="160" cy="128" r="2.5" fill={C.ink} />
        <path d="M138 142c4 4 12 4 16 0" fill="none" stroke={C.ink} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M104 190c8-18 24-28 42-28 20 0 38 10 46 28l8 54H94z" fill={C.mid} stroke={C.ink} strokeWidth="3" />
        <path d="M146 164v22m0 0-12 10m12-10 12 10" fill="none" stroke={C.ink} strokeWidth="2.4" strokeLinecap="round" opacity=".5" />
      </g>

      {/* Resident with phone */}
      <g>
        <circle cx="404" cy="170" r="25" fill={C.skinLight} />
        <path d="M379 168c0-18 11-30 26-30 16 0 27 11 28 29-8-10-20-14-32-11-9 2-16 7-22 12Z" fill={C.mid} />
        <path d="M380 172c-4 12-2 24 3 34" fill="none" stroke={C.mid} strokeWidth="6" strokeLinecap="round" />
        <circle cx="396" cy="174" r="2.2" fill={C.ink} />
        <circle cx="416" cy="174" r="2.2" fill={C.ink} />
        <path d="M398 186c4 4 12 4 16 0" fill="none" stroke={C.ink} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M370 228c8-14 20-20 34-20 15 0 28 7 35 20l6 26H362z" fill={C.sand} stroke={C.ink} strokeWidth="3" />
        <path d="M404 208v20" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" opacity=".5" />
        <path d="M370 230l-14 8" fill="none" stroke={C.sand} strokeWidth="7" strokeLinecap="round" />
        <rect x="338" y="228" width="20" height="30" rx="4" fill={C.paper} stroke={C.ink} strokeWidth="2.4" transform="rotate(-12 348 243)" />
      </g>

      {/* Desk with laptop and cup */}
      <rect x="58" y="252" width="406" height="16" rx="6" fill={C.cream} stroke={C.ink} strokeWidth="3" />
      <path d="M92 268v28m338-28v28" stroke={C.ink} strokeWidth="3.4" strokeLinecap="round" />
      <g>
        <path d="M220 196h88l20 56H204z" fill={C.pale} stroke={C.ink} strokeWidth="3" strokeLinejoin="round" />
        <path d="M232 206h66l13 36H222z" fill={C.white} />
        <path d="M240 218h34m-34 10h46" stroke={C.mid} strokeWidth="3" strokeLinecap="round" />
        <rect x="192" y="248" width="130" height="10" rx="5" fill={C.ink} />
      </g>
      {/* Coffee cup */}
      <g transform="translate(140 230)">
        <path d="M0 0h28l-4 24H4z" fill={C.paper} stroke={C.ink} strokeWidth="2.4" />
        <path d="M28 6c10 0 12 12 0 12" fill="none" stroke={C.ink} strokeWidth="2.4" />
        <path d="M10-8c-4-6 4-8 0-14m10 14c-4-6 4-8 0-14" fill="none" stroke={C.mid} strokeWidth="2.4" strokeLinecap="round" />
      </g>
      {/* Envelope floating left */}
      <g transform="rotate(-8 84 170)">
        <rect x="56" y="150" width="58" height="40" rx="5" fill={C.paper} stroke={C.ink} strokeWidth="2.6" />
        <path d="M56 152l29 18 29-18" fill="none" stroke={C.ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <path d="M236 62l14-10m-14 26 18-2M72 96l10 8m12-24 10 6" stroke={C.mid} strokeWidth="2.6" strokeLinecap="round" fill="none" opacity=".6" />
    </svg>
  );
}
