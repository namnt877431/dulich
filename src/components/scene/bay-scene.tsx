/**
 * Cảnh nền cố định: bình minh trên vịnh. Là thứ để lớp kính phía trên khúc xạ, nên màu đậm và có hình khối.
 * Mọi chuyển động chỉ là transform / offset-distance (globals.css, nhóm "Cảnh nền"), tắt khi prefers-reduced-motion.
 */

// Sóng tuần hoàn: chu kỳ 800 trên khung 1600, trôi đúng 50% bề rộng là khớp lại, không thấy mối nối.
const wave = (y: number, a: number) =>
  `M0 ${y} C 130 ${y - a} 270 ${y - a} 400 ${y} S 670 ${y + a} 800 ${y} S 1070 ${y - a} 1200 ${y} S 1470 ${y + a} 1600 ${y} V400 H0Z`;

function Wave({ y, a, from, to, seconds, id, className }: { y: number; a: number; from: string; to: string; seconds: number; id: string; className: string }) {
  return (
    <svg
      viewBox="0 0 1600 400"
      preserveAspectRatio="none"
      className={`bay-wave absolute bottom-0 left-0 w-[200%] ${className}`}
      style={{ animationDuration: `${seconds}s` }}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
      </defs>
      <path d={wave(y, a)} fill={`url(#${id})`} />
      <path d={wave(y, a).replace(" V400 H0Z", "")} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

const FLIGHT = "M-60 330 C 260 60 620 40 860 190 S 1380 360 1680 60";

/** `auth`: mặt trời lớn nằm đúng tâm sau ô cửa sổ đăng nhập. */
export function BayScene({ variant = "app" }: { variant?: "app" | "auth" }) {
  return (
    <div aria-hidden="true" className="bay-sky pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className={`bay-sun absolute ${variant === "auth" ? "bay-sun-auth" : ""}`} />

      <svg viewBox="0 0 1600 420" preserveAspectRatio="xMidYMid slice" className="absolute inset-x-0 top-[6%] h-[46%] w-full">
        <path d={FLIGHT} fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2.5" strokeDasharray="1 13" strokeLinecap="round" />
        <g className="bay-plane" style={{ offsetPath: `path("${FLIGHT}")` }}>
          <path d="M22 0 L-14 -14 L-7 0 L-14 14Z" fill="#fff" />
          <path d="M22 0 L-7 0 L-14 14Z" fill="#FFD9BD" />
        </g>
      </svg>

      <Wave id="bay-w1" y={130} a={54} from="#FF9E66" to="#F9C6A4" seconds={64} className="h-[46%] opacity-70" />
      <Wave id="bay-w2" y={150} a={40} from="#3FB8B0" to="#A7E0D8" seconds={46} className="h-[34%] opacity-75" />
      <Wave id="bay-w3" y={150} a={34} from="#0F8C8F" to="#4CC0BA" seconds={32} className="h-[20%] opacity-80" />

      <span className="bay-orb left-[6%] top-[46%] w-[15vmin] [--t:19s] [--dx:5vmin] [--dy:-9vmin]" />
      <span className="bay-orb right-[5%] top-[20%] w-[22vmin] [--t:26s] [--dx:-7vmin] [--dy:8vmin]" />
      <span className="bay-orb left-[44%] top-[12%] w-[8vmin] [--t:15s] [--dx:8vmin] [--dy:5vmin]" />
      <span className="bay-orb bottom-[9%] right-[30%] w-[11vmin] [--t:22s] [--dx:-6vmin] [--dy:-7vmin]" />
    </div>
  );
}
