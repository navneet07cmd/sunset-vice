interface TitleScreenProps {
  bestScore: number;
  touchControlsEnabled: boolean;
  onStartStory: () => void;
  onStartFreePlay: () => void;
}

export function TitleScreen({
  bestScore,
  touchControlsEnabled,
  onStartStory,
  onStartFreePlay,
}: TitleScreenProps) {
  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-12 pointer-events-none"
      style={{
        background:
          'linear-gradient(90deg, rgba(22,14,32,0.72) 0%, rgba(22,14,32,0.34) 40%, rgba(22,14,32,0.0) 70%)',
      }}
    >
      {/* Top-Left Bespoke Inline SVG Art Deco Title Lockup over negative space */}
      <div className="mt-2 sm:mt-10 max-w-lg pointer-events-auto">
        <svg
          viewBox="0 0 420 190"
          className="w-full max-w-[270px] sm:max-w-[390px] h-auto overflow-visible"
          role="img"
          aria-label="Sunset Vice"
        >
          {/* Art Deco Sunset Disc & Horizon Stripes */}
          <g transform="translate(52, 46)">
            <circle cx="0" cy="0" r="36" fill="#ff9f59" />
            <rect x="-38" y="8" width="76" height="4" fill="#1e152c" />
            <rect x="-38" y="16" width="76" height="5" fill="#1e152c" />
            <rect x="-38" y="25" width="76" height="6" fill="#1e152c" />
            {/* Stylized Palm Silhouette */}
            <path
              d="M2,34 Q-2,12 -6,-6 L-2,-7 Q4,12 8,34 Z"
              fill="#1e152c"
            />
            <path
              d="M-5,-6 Q-22,-14 -30,-3 Q-18,-7 -5,-3 Z M-5,-6 Q-18,-25 -2,-26 Q-10,-16 -3,-6 Z M-4,-6 Q12,-24 26,-12 Q12,-14 -2,-4 Z M-3,-5 Q16,-8 26,6 Q12,0 -2,-3 Z"
              fill="#1e152c"
            />
          </g>

          {/* Geometric Art Deco Framing Line */}
          <line x1="100" y1="22" x2="395" y2="22" stroke="#ffd28e" strokeWidth="2.5" />
          <line x1="100" y1="28" x2="290" y2="28" stroke="#ff5e84" strokeWidth="1.5" />

          {/* SUNSET Wordmark */}
          <text
            x="100"
            y="84"
            fill="#fff6ec"
            stroke="#1a1126"
            strokeWidth="6"
            paintOrder="stroke fill"
            style={{
              fontFamily: '"Bebas Neue", Impact, sans-serif',
              fontSize: '74px',
              letterSpacing: '0.07em',
            }}
          >
            SUNSET
          </text>

          {/* VICE Wordmark */}
          <text
            x="102"
            y="156"
            fill="#ff5e84"
            stroke="#1a1126"
            strokeWidth="7"
            paintOrder="stroke fill"
            style={{
              fontFamily: '"Bebas Neue", Impact, sans-serif',
              fontSize: '84px',
              letterSpacing: '0.12em',
            }}
          >
            VICE
          </text>

          {/* Crisp underline accent */}
          <rect x="102" y="166" width="166" height="5" fill="#2ee5d5" />
        </svg>

        {/* Location & Developer Credit */}
        <div
          className="mt-2 ml-1 flex flex-col gap-0.5"
          style={{ textShadow: '0 2px 6px rgba(10, 8, 16, 0.95)' }}
        >
          <div className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.22em] text-[#7dd3fc]">
            JP GANGA PATH · PATNA
          </div>
          <div className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.26em] text-[#ffe2bc]">
            DEVELOPED BY NAVNEET
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-stretch gap-3">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartStory();
            }}
            className="flex flex-col items-start px-6 py-2.5 cursor-pointer transition-transform duration-150 active:scale-95 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[#2ee5d5]"
            style={{
              backgroundColor: '#d9384e',
              color: '#fff8f2',
              border: '2px solid #ffe0b5',
              boxShadow: '4px 4px 0px #14101d',
              borderRadius: 3,
            }}
          >
            <span className="font-display text-2xl sm:text-3xl leading-none tracking-widest">
              STORY MODE
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#ffe6c7] mt-1">
              6 Patna Missions
            </span>
          </button>

          <button
            type="button"
            data-freeplay="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartFreePlay();
            }}
            className="flex flex-col items-start px-6 py-2.5 cursor-pointer transition-transform duration-150 active:scale-95 hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-[#2ee5d5]"
            style={{
              backgroundColor: 'rgba(20, 27, 45, 0.92)',
              color: '#fff8f2',
              border: '2px solid #2ee5d5',
              boxShadow: '4px 4px 0px #14101d',
              borderRadius: 3,
            }}
          >
            <span className="font-display text-2xl sm:text-3xl leading-none tracking-widest text-[#2ee5d5]">
              FREE PLAY
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#cbd5e1] mt-1">
              Open Sandbox · No Missions
            </span>
          </button>

          {bestScore > 0 && (
            <div
              className="px-4 py-2 flex flex-col justify-center"
              style={{
                backgroundColor: 'rgba(18, 15, 24, 0.84)',
                borderLeft: '3px solid #ffd28e',
              }}
            >
              <div className="hud-kicker text-[#ffd28e]">BEST SCORE</div>
              <div className="font-display text-2xl hud-num leading-none text-white">
                {bestScore.toLocaleString()}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Single Flat Borderless Control-Hint Line in Bottom Safe Margin */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-sm font-semibold tracking-wide text-[#f8f4ee]"
        style={{ textShadow: '0 2px 5px rgba(10, 8, 16, 0.95)' }}
      >
        <span>
          {touchControlsEnabled
            ? 'Joystick Move / Sprint · Drag Screen Look · Tap Fire, Aim, Jump & Enter Car · Pedals Drive & Drift'
            : 'WASD Move / Drive · Mouse Look · RMB Aim · LMB Shoot · F Enter / Exit Car · Space Jump / Drift · 1-3 Weapons · R Reload · Esc Pause'}
        </span>
        <span className="uppercase tracking-[0.2em] text-xs font-extrabold text-[#ffd8a8]">
          Developed by Navneet
        </span>
      </div>
    </div>
  );
}
