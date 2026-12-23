import "./CommunityIllustration.css";

/** A hand-drawn elevation of a residential community, created for the homepage. */
function Balcony({ x, y, plant = false }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M0 0h43v38H0z" fill="#315c50" />
      <path d="M3 3h17v30H3zM23 3h17v30H23z" fill="#a8d2c0" />
      <path d="M4 5h15L4 22zM24 5h15L24 19z" fill="#d7ebdf" opacity=".8" />
      <path d="M-5 25h53v4H-5z" fill="#37594b" />
      <path d="M-3 29v10m8-10v10m8-10v10m8-10v10m8-10v10m8-10v10m8-10v10" stroke="#456353" strokeWidth="1.6" />
      <path d="M-7 39h57v5H-7z" fill="#769582" />
      {plant && <g><path d="M32 22h10l-2 7h-6z" fill="#66806b" /><path d="M37 23c-8-2-8-7-8-9 5 0 8 3 8 9m0 0c0-7 4-11 8-12 1 6-2 10-8 12" fill="#28704d" /></g>}
    </g>
  );
}

function Tree({ x, y, scale = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M0 0c-3-22 0-41 3-60m-3 39-14-17m15 9 15-17" fill="none" stroke="#52735a" strokeWidth="4" strokeLinecap="round" />
      <path d="M-4-38c-20 3-30-10-24-25-9-13 2-26 16-26 6-17 26-20 37-8 18-1 27 15 20 29 9 13-1 29-18 30-8 8-21 9-31 0z" fill="#619e78" />
      <path d="M-24-65c1-11 7-17 19-18m11-11c10-5 21 0 26 7m-43 37c8 7 19 7 26 2" fill="none" stroke="#91bc95" strokeWidth="3" strokeLinecap="round" />
      <path d="M2-40c-4-11-8-16-16-22m16 22c3-11 10-19 19-25" fill="none" stroke="#47785b" strokeWidth="2" strokeLinecap="round" />
    </g>
  );
}

export default function CommunityIllustration() {
  return (
    <div className="community-art" aria-hidden="true">
      <svg viewBox="0 0 620 470" className="community-art__drawing" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="community-sky" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d9eddf" /><stop offset="1" stopColor="#f2f7e9" /></linearGradient>
          <pattern id="community-grain" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="3" r=".65" fill="#376c50" opacity=".14" /><circle cx="7" cy="8" r=".5" fill="#376c50" opacity=".1" /></pattern>
          <clipPath id="community-window"><path d="M24 390V190C24 86 105 25 213 25h192c111 0 190 74 190 180v185z" /></clipPath>
        </defs>
        <g clipPath="url(#community-window)">
          <path d="M20 20h580v385H20z" fill="url(#community-sky)" />
          <circle cx="475" cy="105" r="36" fill="#f6f6d5" />
          <path d="M43 147c18-8 35-7 49-3m-32-12c18-5 38-3 53 3m343 26c22-6 39-5 57 0" fill="none" stroke="#a6cbb1" strokeWidth="2" strokeLinecap="round" />
          <path d="M20 333l35-18 28 5 23-21 29 12 26-16 38 18 31-12 48 21 55-22 41 12 40-18 44 15 46-18 35 17 43-11 48 17v80H20z" fill="#a8c9ab" />
          <Tree x={91} y={342} scale={1.15} />
          <Tree x={528} y={350} scale={1.12} />
          {/* The main tower and its shaded side. */}
          <path d="M154 106l36-19 248 3 39 22-36 14z" fill="#789a82" />
          <path d="M438 113l39-20v241l-39 22z" fill="#70917b" />
          <path d="M154 107h284v247H154z" fill="#e5edda" />
          <path d="M154 107h284v9H154z" fill="#c1d4bb" />
          <path d="M167 96l23-12 234 2 14 8z" fill="#b7cdb2" />
          <path d="M176 97h253v11H176z" fill="#dae7cf" />
          {[130, 184, 238].map((y, row) => (
            <g key={y}>
              <path d={`M154 ${y + 48}h284v3H154z`} fill="#b1c6ad" />
              {[174, 240, 306, 372].map((x, col) => <Balcony key={x} x={x} y={y} plant={(row + col) % 3 === 0} />)}
              <g transform={`translate(446 ${y + 2})`}><path d="M0 0l22-11v30L0 30z" fill="#426d58" /><path d="M3 2l15-8v23L3 25z" fill="#a2c5a9" /></g>
            </g>
          ))}
          {/* Ground-floor entrance and a low garden wall. */}
          <path d="M154 290h284v64H154z" fill="#cfddc3" />
          <path d="M169 304h49v39h-49zM374 304h47v39h-47z" fill="#638b70" />
          <path d="M173 307h41v31h-41zM378 307h39v31h-39z" fill="#a7cbb2" />
          <path d="M232 299h118v55H232z" fill="#345d48" />
          <path d="M239 306h47v43h-47zM294 306h48v43h-48z" fill="#98c3a8" />
          <path d="M290 307v42m-10-22v9m20-9v9" stroke="#456a51" strokeWidth="2" />
          <path d="M220 293h142l12 8H210z" fill="#668b70" />
          <path d="M210 301h164v5H210z" fill="#486e53" />
          <path d="M20 355c78-12 121-8 185-4 102 8 198-6 276-5 55 1 88 6 120 13v45H20z" fill="#acc8a3" />
          <path d="M20 382c87-13 153-15 211-12 46 2 85 4 128-1 77-8 157-4 242 12v30H20z" fill="#d5dfc4" />
          <path d="M227 370l12-16h105l22 17z" fill="#e7e9d4" />
          <path d="M115 344h83v12h-83zM371 344h109v12H371z" fill="#789579" />
          <path d="M112 343c7-13 16-13 24-7 8-14 20-12 27-3 10-12 22-7 31 10zM375 343c7-13 18-12 26-6 9-13 19-13 29-3 14-11 30-4 44 9z" fill="#568b65" />
          <Tree x={71} y={365} scale={.83} />
          <Tree x={550} y={373} scale={.85} />
          {/* Two residents on the walkway. */}
          <g transform="translate(193 358)"><circle cy="-24" r="5" fill="#476d53" /><path d="M-5-18q5-4 10 0l3 14H-8z" fill="#397655" /><path d="M-4-4l-2 15m10-15 3 15" stroke="#385540" strokeWidth="3" strokeLinecap="round" /><path d="M-5-16l-6 11m16-11 6 9" stroke="#397655" strokeWidth="3" strokeLinecap="round" /></g>
          <g transform="translate(210 363) scale(.8)"><circle cy="-24" r="5" fill="#476d53" /><path d="M-5-18q5-4 10 0l4 14H-9z" fill="#7a9b6b" /><path d="M-4-4l-2 15m10-15 3 15" stroke="#385540" strokeWidth="3" strokeLinecap="round" /></g>
          <path d="M35 386c105-6 160-6 211-4m111 0c78-6 151-2 220 4" fill="none" stroke="#9ab593" strokeWidth="1.5" />
          <path d="M20 20h580v390H20z" fill="url(#community-grain)" />
        </g>
        <path d="M24 390V190C24 86 105 25 213 25h192c111 0 190 74 190 180v185z" fill="none" stroke="#b5d1b8" strokeWidth="1.5" />
      </svg>
      <div className="community-art__note community-art__note--payment">
        <span className="community-art__note-icon material-symbols-outlined">receipt_long</span>
        <span><strong>Payment received</strong><small>₹2,500 · UPI receipt ready</small></span>
      </div>
      <div className="community-art__note community-art__note--visitor">
        <span className="community-art__note-icon material-symbols-outlined">how_to_reg</span>
        <span><strong>Visitor approved</strong><small>Gate pass confirmed</small></span>
      </div>
      <span className="community-art__caption">Illustration · A day at your society</span>
    </div>
  );
}
