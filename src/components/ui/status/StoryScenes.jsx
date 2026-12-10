import s from './stories.module.css';

function Eyes({ x, y, happy = false }) {
  return <g transform={`translate(${x} ${y})`} fill="#493c53">
    <g className={s.blink}><ellipse cx="-10" rx="3" ry="5" /><ellipse cx="10" rx="3" ry="5" /></g>
    <path d={happy ? 'M-7 12q7 9 14 0' : 'M-6 16q6-5 12 0'} stroke="#493c53" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    <ellipse cx="-21" cy="8" rx="6" ry="3" fill="#e8a79d" /><ellipse cx="21" cy="8" rx="6" ry="3" fill="#e8a79d" />
  </g>;
}

function Plant({ x, y, flip = false, color = '#79a895' }) {
  return <g transform={`translate(${x} ${y}) scale(${flip ? -1 : 1} 1)`}>
    <g className={s.plant}>
      <path d="M0 0q-8-40 0-75" stroke="#698e7d" strokeWidth="3" fill="none" />
      <path d="M-2-20q-35-3-30-29Q-4-49-2-20M-4-41q30-2 29-28Q-4-70-4-41M0-61q-20-5-17-26Q4-87 0-61" fill={color} />
    </g>
    <path d="M-18-5h35l-6 31h-22z" fill="#dbc4a3" stroke="#493c53" strokeWidth="2" /><path d="M-20-5h39v8h-39z" fill="#ecd9b9" stroke="#493c53" strokeWidth="2" />
  </g>;
}

function Cloud({ x, y, small = false }) {
  return <g transform={`translate(${x} ${y}) scale(${small ? .6 : 1})`}><path className={s.cloud} d="M0 20q0-14 16-14Q26-17 46 0q21-2 24 17 22 0 20 18H0q-16-10 0-15" fill="#fffdf7" stroke="#ded7e4" strokeWidth="1.5" /></g>;
}

function Star({ x, y, color = '#dcb86b', size = 9 }) {
  return <g transform={`translate(${x} ${y})`}><path className={s.twinkle} d={`M0-${size}Q0 0 ${size} 0Q0 0 0 ${size}Q0 0-${size} 0Q0 0 0-${size}`} fill={color} /></g>;
}

function Robot({ x, y, scale = 1, happy = true, peach = false }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <g className={s.robot}>
      <path d="M-18 47l-9 13m45-13 9 13" stroke="#493c53" strokeWidth="6" strokeLinecap="round" />
      <path d="M-31 7q-24 7-22 29" stroke="#493c53" strokeWidth="5" strokeLinecap="round" />
      <g className={s.wave}><path d="M31 6q24-6 24-28" stroke="#493c53" strokeWidth="5" strokeLinecap="round" /><circle cx="55" cy="-24" r="7" fill="#edd5a6" stroke="#493c53" strokeWidth="2" /></g>
      <rect x="-33" y="-17" width="66" height="66" rx="24" fill={peach ? '#e8ad96' : '#b6a2cc'} stroke="#493c53" strokeWidth="2.5" />
      <path d="M0-17v-11" stroke="#493c53" strokeWidth="3" /><circle cy="-32" r="5" fill="#e7bd6b" stroke="#493c53" strokeWidth="2" />
      <rect x="-25" y="-8" width="50" height="38" rx="15" fill="#fff9ea" />
      <Eyes x={0} y={4} happy={happy} />
      <path d="M-8 39H8" stroke="#fff9ea" strokeWidth="3" strokeLinecap="round" />
    </g>
  </g>;
}

function Paper({ x, y, happy = false, scale = 1 }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}><g className={s.paper}>
    <path d="M-44-58h59l29 29v78q0 15-15 15h-58q-15 0-15-15z" fill="#fffdf7" stroke="#493c53" strokeWidth="2.5" />
    <path d="M15-58v18q0 11 12 11h17" fill="#c3ddcf" stroke="#493c53" strokeWidth="2.5" />
    <path d="M-29-39h25m-25 9h13" stroke="#b7d5c6" strokeWidth="4" strokeLinecap="round" />
    <Eyes x={0} y={6} happy={happy} /><path d="M-25 45h17m12 0h18" stroke="#b7d5c6" strokeWidth="4" strokeLinecap="round" />
    <path d="M-26 64l-6 13m58-13 6 13" stroke="#493c53" strokeWidth="5" strokeLinecap="round" />
  </g></g>;
}

function Server({ x, y, small = false }) {
  return <g transform={`translate(${x} ${y}) scale(${small ? .7 : 1})`}>
    <g className={s.server}>
      <rect x="-61" y="-89" width="122" height="173" rx="29" fill="#fffbf4" stroke="#493c53" strokeWidth="2.5" />
      {[-74, -24, 26].map((y, i) => <g key={y}><rect x="-49" y={y} width="98" height="41" rx="12" fill={i === 1 ? '#edb5a3' : '#e7e0db'} /><circle className={s.led} cx="34" cy={y + 20} r="4" fill={i === 1 ? '#ba6558' : '#80aa93'} style={{ animationDelay: `${i * .6}s` }} />{i !== 1 && <path d={`M-35 ${y + 17}h27m-27 8h17`} stroke="#aa9ba7" strokeWidth="3" strokeLinecap="round" />}</g>)}
      <Eyes x={-9} y={-9} /><path d="M-39 84v9m78-9v9" stroke="#493c53" strokeWidth="7" strokeLinecap="round" />
    </g>
  </g>;
}

function GateGarden() {
  return <>
    <circle cx="270" cy="177" r="133" fill="#f1e4c9" /><Cloud x={79} y={81} /><Cloud x={340} y={40} small />
    <path d="M69 326q194-40 380 0" stroke="#b5c5a9" strokeWidth="3" fill="none" /><ellipse cx="276" cy="327" rx="115" ry="10" fill="#493c5310" />
    <path d="M168 312V137a90 90 0 0 1 180 0v175" fill="#d1c0ab" stroke="#493c53" strokeWidth="2.5" />
    <path d="M182 312V140a76 76 0 0 1 152 0v172" fill="#796583" />
    <g className={s.gateDoor}>
      <path d="M185 312V140a73 73 0 0 1 146 0v172z" fill="#f9edcf" stroke="#493c53" strokeWidth="2.5" />
      <path d="M201 292V141a57 57 0 0 1 114 0v151z" fill="#f0d799" stroke="#c0a66f" strokeWidth="1.5" />
      <circle cx="301" cy="219" r="6" fill="#493c53" />
      <path d="M240 167v-17a18 18 0 0 1 36 0v17" stroke="#493c53" strokeWidth="5" fill="none" />
      <rect x="233" y="163" width="50" height="48" rx="15" fill="#b6a2cb" stroke="#493c53" strokeWidth="2.5" />
      <Eyes x={258} y={180} happy />
      <path d="M224 251h67" stroke="#d5b77c" strokeWidth="3" strokeLinecap="round" />
    </g>
    <path d="M154 315h208l10 15H142z" fill="#ded0b8" stroke="#493c53" strokeWidth="2" />
    <Plant x={116} y={294} /><Plant x={409} y={302} flip color="#9bb992" />
    <g transform="translate(365 173) rotate(9)"><g className={s.pass}>
      <rect x="-30" y="-39" width="63" height="83" rx="12" fill="#fffcf6" stroke="#493c53" strokeWidth="2" />
      <path d="M-9-41v-13h20v13" stroke="#9b89ae" strokeWidth="5" fill="none" /><circle cy="-9" r="10" fill="#dfbd86" /><path d="M-16 15q16-19 32 0" fill="#bba7ce" /><path d="M-15 26h29m-24 8h19" stroke="#d5c8dc" strokeWidth="3" strokeLinecap="round" />
    </g></g>
    <Robot x={166} y={287} scale={.65} /><Star x={139} y={152} /><Star x={372} y={103} size={7} />
    <g className={s.butterfly}><path d="M95 190q-20-27-27-7 1 17 27 12-3-27 17-24 16 11-13 24" fill="#c5b4d6" /><path d="M94 188l5 13" stroke="#493c53" strokeWidth="2" /></g>
  </>;
}

function LostIsland() {
  return <>
    <circle cx="258" cy="185" r="132" fill="#e0eae1" /><Cloud x={56} y={76} /><Cloud x={363} y={100} small />
    <path d="M88 296q50-41 104-11t111 0q66-30 123 18-179 71-338-7z" fill="#c5d6b9" stroke="#7e9b83" strokeWidth="2" />
    <path d="M88 296q160 54 338 7l-35 25q-154 45-266-7z" fill="#b1bda3" />
    <path d="M139 304q10-30 61-16t76-26q20-29 61-8" stroke="#f8f0d7" strokeWidth="16" strokeLinecap="round" fill="none" />
    <g transform="translate(236 245)"><Paper x={0} y={0} scale={.76} /></g>
    <g className={s.balloon}>
      <path d="M340 89q-29 30-8 61m25-61q25 31-2 61" stroke="#887a92" strokeWidth="1.5" fill="none" />
      <path d="M311 64a36 36 0 1 1 72 0q-1 20-28 37h-17q-26-16-27-37" fill="#c5b5db" stroke="#493c53" strokeWidth="2" />
      <path d="M347 29q-25 32 0 72m0-72q25 32 0 72" stroke="#9b83b7" strokeWidth="2" fill="none" /><path d="M330 144h28l-5 22h-18z" fill="#d8b983" stroke="#493c53" strokeWidth="2" />
    </g>
    <g transform="translate(153 193) rotate(-9)"><path d="M0 47V-32" stroke="#7c6e85" strokeWidth="5" /><path d="M-24-29h58l12 13-12 13h-58z" fill="#f3d992" stroke="#493c53" strokeWidth="2" /><path d="M-10-16h28" stroke="#9c7b46" strokeWidth="2" strokeLinecap="round" /></g>
    <Plant x={378} y={279} scale={.7} color="#7da593" /><Star x={148} y={134} /><Star x={293} y={67} size={7} />
    <g className={s.plane}><path d="M78 180l70-22-27 52-8-25z" fill="#f9f1d6" stroke="#493c53" strokeWidth="2" /><path d="M113 185l35-27" stroke="#b6a58d" strokeWidth="2" /></g>
    <path d="M72 218q-35 10-9 29t-5 24" stroke="#9fb6aa" strokeDasharray="3 6" strokeWidth="2" fill="none" />
    <path d="M154 356q98 23 210-3" stroke="#b9ccbd" strokeWidth="2" strokeDasharray="4 7" fill="none" />
  </>;
}

function RepairWorkshop() {
  return <>
    <rect x="108" y="61" width="296" height="246" rx="104" fill="#f0dfd4" /><Cloud x={75} y={58} small />
    <path d="M81 307h369" stroke="#cbb3a4" strokeWidth="3" strokeLinecap="round" />
    <rect x="124" y="279" width="253" height="13" rx="5" fill="#caab8d" stroke="#493c53" strokeWidth="2" /><path d="M141 294v40m219-40v40" stroke="#493c53" strokeWidth="7" strokeLinecap="round" />
    <Server x={230} y={188} />
    <g transform="translate(326 244)"><g className={s.toolbox}><path d="M-23-12v-12h30v12" stroke="#493c53" strokeWidth="4" fill="none" /><rect x="-36" y="-12" width="75" height="45" rx="11" fill="#a5bdaf" stroke="#493c53" strokeWidth="2" /><path d="M-36 3h75" stroke="#493c53" strokeWidth="2" /><rect x="-4" y="-2" width="12" height="12" rx="3" fill="#edd69c" stroke="#493c53" strokeWidth="1.5" /></g></g>
    <Robot x={386} y={272} scale={.9} peach />
    <g transform="translate(323 159)"><g className={s.wrench}>
      <path d="M-7-23q-14 0-17 13l12-3 8 9-4 12-12 3q10 13 23 2l31 35q9 6 15-2 4-6-2-12L14-2q9-13-2-25l-3 13-13 2-8-9z" fill="#c0b0d1" stroke="#493c53" strokeWidth="2" />
    </g></g>
    <Plant x={93} y={279} color="#8ba588" />
    <g transform="translate(267 88) rotate(-9)"><rect x="-22" y="-13" width="44" height="26" rx="8" fill="#f7e8bd" stroke="#b8a075" strokeWidth="1.5" /><path d="M-3-5h6v10h-6z" fill="#cdb187" /><circle cx="-13" cy="-3" r="1" fill="#cdb187" /><circle cx="13" cy="3" r="1" fill="#cdb187" /></g>
    <Star x={344} y={74} /><Star x={147} y={130} color="#b38eae" /><Star x={421} y={211} size={6} />
    <path className={s.signal} d="M185 66q45-28 90 0m-78 12q33-20 66 0" stroke="#d0b5a3" strokeWidth="2" strokeLinecap="round" fill="none" />
  </>;
}

function WelcomeDesk() {
  return <>
    <path d="M106 309V142a150 125 0 0 1 300 0v167" fill="#eae1f1" />
    <path d="M147 265V141a109 91 0 0 1 218 0v124" fill="#f9f3dc" stroke="#c6b5d3" strokeWidth="2" />
    <path d="M160 125h193m-97-70v72" stroke="#e4d8be" strokeWidth="3" />
    <g transform="translate(191 201)"><Robot x={0} y={0} scale={1.15} /></g>
    <rect x="99" y="258" width="316" height="65" rx="19" fill="#c0abd0" stroke="#493c53" strokeWidth="2.5" />
    <path d="M116 258h280" stroke="#e3d7ee" strokeWidth="5" strokeLinecap="round" />
    <rect x="123" y="279" width="71" height="25" rx="9" fill="#f9f3e4" /><path d="M136 291h44" stroke="#b5a0c6" strokeWidth="3" strokeLinecap="round" />
    <g transform="translate(315 213)">
      <rect x="-34" y="-30" width="68" height="65" rx="15" fill="#faf7f0" stroke="#493c53" strokeWidth="2" /><rect x="-25" y="-21" width="50" height="40" rx="9" fill="#d8e5d9" />
      <path d="M-9-2l6 6 14-14" stroke="#5e8d78" strokeWidth="4" strokeLinecap="round" fill="none" />
      <path className={s.scan} d="M-20-13h40" stroke="#8faf8a" strokeWidth="3" strokeLinecap="round" />
      <circle cy="27" r="3" fill="#bca8cd" />
    </g>
    <g transform="translate(371 177) rotate(15)"><g className={s.pass}><rect x="-20" y="-32" width="44" height="61" rx="8" fill="#fffdf8" stroke="#493c53" strokeWidth="2" /><circle cy="-10" r="7" fill="#d9b681" /><path d="M-11 8q11-14 22 0" fill="#b8a2cf" /><path d="M-9 18h18" stroke="#b8a2cf" strokeWidth="3" strokeLinecap="round" /></g></g>
    <Plant x={84} y={281} color="#99b59c" /><Plant x={432} y={287} flip color="#adc3aa" />
    <Star x={120} y={111} /><Star x={395} y={89} color="#b09ac5" size={12} /><Star x={424} y={194} size={6} />
    <g className={s.welcome}><circle cx="113" cy="196" r="22" fill="#fffaf0" stroke="#d2bba0" strokeWidth="1.5" /><path d="M102 196l8 8 13-17" stroke="#93ad8d" strokeWidth="3" strokeLinecap="round" fill="none" /></g>
    <ellipse cx="256" cy="338" rx="146" ry="7" fill="#493c530c" />
  </>;
}

function SearchTeam() {
  return <>
    <circle cx="264" cy="187" r="137" fill="#e2eae4" /><Cloud x={78} y={81} small /><Cloud x={354} y={63} />
    <path d="M85 315q176-39 350 0" fill="#d0ddcb" stroke="#a8bca2" strokeWidth="2" />
    <path d="M111 316q24-26 49-9t60-9" stroke="#f9f1d7" strokeWidth="10" strokeLinecap="round" fill="none" />
    <g transform="translate(245 201) rotate(-6)"><Paper x={0} y={0} happy scale={1.25} /></g>
    <path d="M202 274l-18 28m92-26 17 25" stroke="#493c53" strokeWidth="7" strokeLinecap="round" />
    <g transform="translate(316 163)"><g className={s.magnify}>
      <path d="M29 33l32 36" stroke="#493c53" strokeWidth="15" strokeLinecap="round" /><path d="M29 33l32 36" stroke="#dbb87d" strokeWidth="9" strokeLinecap="round" />
      <circle r="44" fill="#d8e8ed" fillOpacity=".82" stroke="#493c53" strokeWidth="3" /><path d="M-29-10q7-19 26-21" stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none" />
      <text y="15" textAnchor="middle" fill="#6b6b7e" fontSize="46" fontWeight="700">?</text>
    </g></g>
    <Robot x={127} y={274} scale={.7} />
    <path d="M156 296q21-49 51-27" stroke="#aa98b5" strokeWidth="2" strokeDasharray="3 5" fill="none" />
    <g className={s.footprints} fill="#c8b693"><ellipse cx="331" cy="303" rx="4" ry="7" transform="rotate(-20 331 303)" /><ellipse cx="348" cy="312" rx="4" ry="7" transform="rotate(-20 348 312)" /><ellipse cx="369" cy="306" rx="4" ry="7" transform="rotate(10 369 306)" /><ellipse cx="389" cy="317" rx="4" ry="7" transform="rotate(10 389 317)" /></g>
    <Plant x={419} y={282} flip /><Star x={149} y={145} /><Star x={383} y={227} color="#b19ac0" /><Star x={270} y={64} size={7} />
    <g className={s.butterfly}><path d="M116 175q-20-27-27-7 1 17 27 12-3-27 17-24 16 11-13 24" fill="#e2bd7c" /><path d="M115 173l5 13" stroke="#493c53" strokeWidth="2" /></g>
  </>;
}

function TeaBreak() {
  return <>
    <rect x="111" y="57" width="298" height="254" rx="117" fill="#f3e2d6" />
    <path d="M123 297h272" stroke="#d1b797" strokeWidth="12" strokeLinecap="round" /><path d="M143 303v28m235-28v28" stroke="#b7a086" strokeWidth="8" strokeLinecap="round" />
    <g transform="translate(223 192) rotate(-5)"><Server x={0} y={0} /></g>
    <g transform="translate(309 248)"><g className={s.mug}>
      <path d="M9-16h17q19 1 16 15T24 11" stroke="#493c53" strokeWidth="4" fill="none" /><path d="M-31-20h58v37q-3 20-28 20t-30-20z" fill="#b7c9b1" stroke="#493c53" strokeWidth="2.5" />
      <ellipse cx="-2" cy="-20" rx="29" ry="7" fill="#eee1bd" stroke="#493c53" strokeWidth="2" /><path d="M-11-23q10-4 20 0" stroke="#ae8360" strokeWidth="3" fill="none" />
      <path d="M-31-4l-11 11v21" stroke="#ae8f64" strokeWidth="1.5" fill="none" /><rect x="-49" y="22" width="16" height="19" rx="3" fill="#ecd39a" stroke="#ae8f64" strokeWidth="1.5" />
    </g></g>
    <g transform="translate(306 205)"><g className={s.steam} stroke="#b49d8d" strokeWidth="2.5" strokeLinecap="round" fill="none"><path d="M-13 0q-11-13 0-24t0-21" /><path d="M5-6q-10-12 0-21t0-17" /><path d="M19 0q-9-13 0-25" /></g></g>
    <Robot x={396} y={278} scale={.72} peach />
    <g transform="translate(131 222) rotate(-12)"><path d="M-20 0h41v40h-41z" fill="#e7cb91" stroke="#493c53" strokeWidth="2" /><path d="M-12 9h24m-24 8h17m-17 8h21" stroke="#a98e62" strokeWidth="2" strokeLinecap="round" /></g>
    <Plant x={88} y={286} color="#9fb99e" /><Star x={347} y={101} /><Star x={145} y={108} color="#bd9eb9" size={7} />
    <g className={s.rest}><path d="M289 94h19l-19 20h19m13-38h13l-13 14h13" stroke="#9f88af" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" /></g>
    <ellipse cx="258" cy="344" rx="141" ry="8" fill="#493c530c" />
  </>;
}

const ART = { world: { 403: GateGarden, 404: LostIsland, 500: RepairWorkshop }, friends: { 403: WelcomeDesk, 404: SearchTeam, 500: TeaBreak } };

export default function StoryScenes({ code, variant }) {
  const Scene = ART[variant][code];
  return <svg className={s.scene} viewBox="0 0 520 390" fill="none" aria-hidden="true"><Scene /></svg>;
}
