import type { CourtSide } from "@/lib/court/cases";

// The dark courtroom, drawn: Dreddi at the bench, two parties, jurors from behind. Ported from
// docs/courtroom-dark.html; what is lit, who talks and where the juror's light is comes from the props.

const SEAT_X = [76, 136, 197, 258, 318];
const ME = 2;
const HAIR = [
  "M-20 596C-22 562 22 562 20 596C21 612 19 624 15 630H-15C-19 624 -21 612 -20 596Z",
  "M-7 570C-12 556 12 556 7 570C20 573 19 596 17 602C15 612 11 618 8 620H-8C-11 618 -15 612 -17 602C-19 596 -20 573 -7 570Z",
  "M-17 594C-19 566 19 566 17 594C17 606 12 616 8 620H-8C-12 616 -17 606 -17 594Z",
  "M-18 604C-26 598 -24 584 -19 582C-19 570 -8 565 0 567C9 564 20 570 19 582C25 586 25 598 18 604C15 614 11 618 8 620H-8C-11 618 -15 614 -18 604Z",
  "M-16 592C-17 566 17 566 16 592C19 594 18 603 15 603C13 612 11 617 8 620H-8C-11 617 -13 612 -15 603C-18 603 -19 594 -16 592Z",
];
const PILLARS = [[64, 16, 0.5], [104, 24, 0.7], [160, 40, 1], [250, 60, 1], [390, 90, 1], [590, 130, 1]];

export type HallLayout = { s: number; judge: number; parties: number; jury: number };
export type GavelState = "" | "up" | "hit";

type Props = {
  at: HallLayout;
  names: Record<CourtSide, string>;
  lit: boolean;
  seated: boolean;
  talking: CourtSide | null;
  voting: boolean;
  choice: CourtSide | null;
  winner: CourtSide | null;
  gavel: GavelState;
  me: string;
  onPick: (side: CourtSide) => void;
};

function Wall({ s, base }: { s: number; base: number }) {
  return (
    <g>
      <rect x="-1500" y="-20" width="3390" height={base + 20} fill="url(#ct-haze)" />
      <rect x="-1500" y={base} width="3390" height={s - base + 240} fill="url(#ct-floor)" />
      {[1, -1].flatMap((dir) =>
        PILLARS.map(([x, width, opacity], i) => {
          const left = 195 + dir * x - (dir < 0 ? width : 0);
          const height = base + i * 22 + 20;
          return (
            <g key={`${dir}${x}`}>
              <rect x={left} y="-20" width={width} height={height} fill="#060b11" opacity={opacity} />
              <rect x={dir > 0 ? left : left + width - 1.5} y="-20" width="1.5" height={height} fill="#4d8f86" opacity={Math.max(0.08, 0.45 - 0.09 * i)} />
            </g>
          );
        })
      )}
    </g>
  );
}

export function CourtScene({ at, names, lit, seated, talking, voting, choice, winner, gavel, me, onPick }: Props) {
  const s = at.s;
  const person = (side: CourtSide) => `person ${talking === side ? "talk" : ""} ${choice === side ? "picked" : ""} ${winner ? (winner === side ? "win" : "lose") : ""}`;
  const light = choice ? [choice === "A" ? 80 : 310, at.parties + 422] : [SEAT_X[ME], at.jury + 552];
  // The panel under the scene says the same in words and has the same buttons, so the drawing is hidden from readers.
  return (
    <svg
      className={`scene ${lit ? "lit" : ""} ${talking ? "hearing" : ""} ${voting ? "voting" : ""}`}
      width="390"
      height={s}
      viewBox={`0 0 390 ${s}`}
      aria-hidden
    >
      <defs>
      <linearGradient id="ct-mg" x1="8" y1="6" x2="54" y2="58" gradientUnits="userSpaceOnUse"><stop stopColor="#5df0b5"/><stop offset=".55" stopColor="#4b93ff"/><stop offset="1" stopColor="#0b1526"/></linearGradient>
      <radialGradient id="ct-haze" gradientUnits="userSpaceOnUse" cx="195" cy="200" r="330"><stop stopColor="#1d5a55"/><stop offset=".5" stopColor="#0b2229"/><stop offset="1" stopColor="#04070b"/></radialGradient>
      <radialGradient id="ct-floor" gradientUnits="userSpaceOnUse" cx="195" cy="400" r="420" gradientTransform="matrix(1 0 0 .55 0 180)"><stop stopColor="#12333a"/><stop offset="1" stopColor="#04070b"/></radialGradient>
      <linearGradient id="ct-bench" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#17363a"/><stop offset="1" stopColor="#050a0f"/></linearGradient>
      <linearGradient id="ct-fade" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#04070b" stopOpacity="0"/><stop offset="1" stopColor="#04070b"/></linearGradient>
      <radialGradient id="ct-glM"><stop stopColor="#5fe0ae" stopOpacity=".9"/><stop offset=".35" stopColor="#5fe0ae" stopOpacity=".35"/><stop offset="1" stopColor="#5fe0ae" stopOpacity="0"/></radialGradient>
      <radialGradient id="ct-glB"><stop stopColor="#7cb5ff" stopOpacity=".9"/><stop offset=".35" stopColor="#7cb5ff" stopOpacity=".35"/><stop offset="1" stopColor="#7cb5ff" stopOpacity="0"/></radialGradient>
      <radialGradient id="ct-glY"><stop stopColor="#f6c65b" stopOpacity=".9"/><stop offset=".35" stopColor="#f6c65b" stopOpacity=".35"/><stop offset="1" stopColor="#f6c65b" stopOpacity="0"/></radialGradient>
      <radialGradient id="ct-glW"><stop stopColor="#eafff6" stopOpacity=".9"/><stop offset=".35" stopColor="#cdeee2" stopOpacity=".3"/><stop offset="1" stopColor="#cdeee2" stopOpacity="0"/></radialGradient>
      <linearGradient id="ct-skinM" x1="0" y1="0" x2="1" y2=".5"><stop stopColor="#2f7a63"/><stop offset=".5" stopColor="#12302c"/><stop offset="1" stopColor="#081416"/></linearGradient>
      <linearGradient id="ct-skinB" x1="1" y1="0" x2="0" y2=".5"><stop stopColor="#3d6796"/><stop offset=".5" stopColor="#152a40"/><stop offset="1" stopColor="#08121b"/></linearGradient>
      <linearGradient id="ct-bodyM" x1="0" y1="0" x2=".6" y2="1"><stop stopColor="#174138"/><stop offset=".6" stopColor="#071214"/></linearGradient>
      <linearGradient id="ct-bodyB" x1="1" y1="0" x2=".4" y2="1"><stop stopColor="#1d3a59"/><stop offset=".6" stopColor="#070f16"/></linearGradient>
      <filter id="ct-blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="16"/></filter>
      <filter id="ct-soft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="4"/></filter>
    </defs>
    <Wall s={s} base={at.judge + 392} />
    <g className="judge" transform={`translate(0 ${at.judge})`}>
      <path className="main" d="M168 -160h54l84 560H84z" fill="#bff5e2" opacity=".5" filter="url(#ct-blur)" style={{ fillOpacity: .2 }}/>
      <g className="main"><circle cx="195" cy="192" r="104" fill="url(#ct-glM)" style={{ fillOpacity: .55 }}/></g>
      <path d="M112 306C116 238 152 224 195 224S274 238 278 306Z" fill="#8ff0cd" opacity=".5" filter="url(#ct-soft)"/>
      <path d="M112 306C116 238 152 224 195 224S274 238 278 306Z" fill="#04080c"/>
      <path d="M176 226l19 34 19-34M195 260v40M150 240q-12 26-14 60M240 240q12 26 14 60" fill="none" stroke="#5fe0ae" strokeOpacity=".28" strokeWidth="1.2"/>
      <g transform="translate(153 149) scale(1.3125)"><rect x="2" y="2" width="60" height="60" rx="16" fill="url(#ct-mg)"/><rect x="5.5" y="5.5" width="53" height="53" rx="13" fill="#04070c"/><path d="M20 18H33.5C43 18 50 25 50 32C50 39 43 46 33.5 46H20" fill="none" stroke="#dcf8ec" strokeWidth="6" strokeLinecap="round"/><path d="M20 24 28 32 20 40" fill="none" stroke="#36d399" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/></g>
      <path d="M76 296H314L326 420H64Z" fill="url(#ct-bench)"/><path d="M121 312L115 420M269 312L275 420M156 312L154 420M234 312L236 420" stroke="#0a181d" strokeWidth="1.5"/><path d="M72 296H318" stroke="#a9f3d8" strokeWidth="2.4"/>
      <g transform="translate(-22 0)"><ellipse className="flash" cx="252" cy="292" rx="70" ry="34" fill="url(#ct-glW)"/>
      <path d="M236 291h34v4h-34z" fill="#0b181c" stroke="#8ff0cd" strokeOpacity=".5"/>
      <g className={`gavel ${gavel}`} fill="#1f5149" stroke="#a9f3d8" strokeOpacity=".8" strokeWidth="1.2"><path d="M262 279h40v4h-40z"/><rect x="243" y="270" width="20" height="21" rx="2.5"/></g></g>
    </g>
    <g className="parties" transform={`translate(0 ${at.parties})`}>
      <g className={person("A")} onClick={() => onPick("A")}>
        <g className="spot"><path d="M58 -40H88L158 548H2Z" fill="#5fe0ae" opacity=".26" filter="url(#ct-soft)"/><ellipse cx="80" cy="530" rx="96" ry="26" fill="url(#ct-glM)"/></g>
        <circle className="gold" cx="80" cy="345" r="86" fill="url(#ct-glY)" />
        <g className="fig" transform="translate(80 426)">
          <path d="M-50 0C-50 -24 -40 -33 -14 -40L0 -34 14 -40C40 -33 50 -24 50 0Z" fill="url(#ct-bodyM)" stroke="#5fe0ae" strokeOpacity=".6"/>
          <path d="M-14 -40L-3 -8 14 -40" fill="#0c2320" stroke="#5fe0ae" strokeOpacity=".3"/>
          <g className="head"><path d="M-27 -42C-37 -62 -31 -112 2 -114C35 -113 37 -66 29 -42C20 -36 -18 -36 -27 -42Z" fill="#050b0d" stroke="#5fe0ae" strokeOpacity=".9" strokeWidth="1.3"/>
            <path d="M-9 -58V-38Q0 -29 10 -38V-58Z" fill="#0c211f"/><path d="M-19 -80C-12 -84 4 -90 10 -99C13 -91 18 -86 20 -80C20 -62 11 -50 1 -50S-19 -62 -19 -80Z" fill="url(#ct-skinM)"/>
            <path d="M-27 -48C-33 -72 -27 -103 -4 -110" fill="none" stroke="#a9f3d8" strokeWidth="2" strokeLinecap="round" opacity=".7"/></g>
        </g>
        <path className="front" d="M18 422H142L132 528H28Z" fill="url(#ct-bench)"/><path d="M14 422H146" stroke="#5fe0ae" strokeWidth="2.4"/>
        <g className="target"><rect x="36" y="434" width="88" height="82" rx="12" fill="#5fe0ae" fillOpacity=".07" stroke="#5fe0ae" strokeDasharray="4 5"/></g>
        <text className="name" x="80" y="486" textAnchor="middle" fontSize="18" fontWeight="600" fill="#fff">{names.A}</text>
      </g>
      <g className={person("B")} onClick={() => onPick("B")}>
        <g className="spot"><path d="M302 -40H332L388 548H232Z" fill="#7cb5ff" opacity=".24" filter="url(#ct-soft)"/><ellipse cx="310" cy="530" rx="96" ry="26" fill="url(#ct-glB)"/></g>
        <circle className="gold" cx="310" cy="345" r="86" fill="url(#ct-glY)" />
        <g className="fig" transform="translate(310 426)">
          <path d="M-58 0C-58 -30 -46 -39 -15 -48L0 -36 15 -48C46 -39 58 -30 58 0Z" fill="url(#ct-bodyB)" stroke="#7cb5ff" strokeOpacity=".6"/>
          <path d="M-15 -48L-4 0M15 -48L4 0M-15 -48L-24 -30 -14 -24M15 -48L24 -30 14 -24" fill="none" stroke="#7cb5ff" strokeOpacity=".32"/>
          <g className="head"><path d="M-11 -66V-46Q0 -34 11 -46V-66Z" fill="#0a1a28"/><path d="M-20 -88c-5-2-6 11 0 13M21 -88c5-2 6 11 0 13" fill="#10243a" stroke="#7cb5ff" strokeOpacity=".5"/>
            <path d="M-20 -90C-20 -106 20 -106 21 -90C22 -66 13 -47 0 -47S-22 -66 -20 -90Z" fill="url(#ct-skinB)"/>
            <path d="M-21 -82C-29 -108 -12 -120 4 -118C22 -118 30 -104 22 -82C21 -90 19 -96 15 -100C5 -95 -9 -96 -15 -101C-19 -96 -20 -90 -21 -82Z" fill="#050a10" stroke="#7cb5ff" strokeOpacity=".7"/>
            <path d="M25 -92C27 -106 20 -114 9 -117M21 -74C19 -60 13 -51 5 -48" fill="none" stroke="#cfe3ff" strokeWidth="2" strokeLinecap="round" opacity=".6"/></g>
        </g>
        <path className="front" d="M248 422H372L362 528H258Z" fill="url(#ct-bench)"/><path d="M244 422H376" stroke="#7cb5ff" strokeWidth="2.4"/>
        <g className="target"><rect x="266" y="434" width="88" height="82" rx="12" fill="#7cb5ff" fillOpacity=".07" stroke="#7cb5ff" strokeDasharray="4 5"/></g>
        <text className="name" x="310" y="486" textAnchor="middle" fontSize="18" fontWeight="600" fill="#fff">{names.B}</text>
      </g>
          </g>
      <g transform={`translate(0 ${at.jury})`}>
        <rect x="-1500" y="575" width="3390" height="90" fill="url(#ct-fade)" />
        {SEAT_X.map((x, i) => {
          const mine = i === ME;
          const stroke = mine ? "#5fe0ae" : "#4d8f86";
          const strokeOpacity = mine ? 1 : 0.55;
          return (
            <g key={x} transform={`translate(${x} 0)`}>
              <g className={`juror ${mine && !seated ? "away" : ""}`}>
                {mine && <circle cy="620" r="62" fill="url(#ct-glM)" opacity=".35" />}
                <path d="M-46 664C-45 641 -31 633 -11 627L-10 612H10L11 627C31 633 45 641 46 664Z" fill="#03060a" stroke={stroke} strokeOpacity={strokeOpacity} />
                <path d={HAIR[i]} fill="#020406" stroke={stroke} strokeOpacity={strokeOpacity} strokeWidth={mine ? 1.8 : 1} />
                {mine && (
                  <text y="654" textAnchor="middle" fontSize="14" fontWeight="600" fill="#fff">
                    {me}
                  </text>
                )}
              </g>
            </g>
          );
        })}
      </g>
      {voting && (
        <g className="token" style={{ transform: `translate(${light[0]}px, ${light[1]}px) scale(1.5)` }}>
          <circle className="halo" r="20" fill={`url(#ct-${choice === "A" ? "glM" : choice === "B" ? "glB" : "glW"})`} />
          <circle r="4.5" fill={choice === "A" ? "#5fe0ae" : choice === "B" ? "#7cb5ff" : "#f4fffa"} />
        </g>
      )}
    </svg>
  );
}
