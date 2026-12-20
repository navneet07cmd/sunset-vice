import { WORLD_DISTRICTS } from '../game/cityLayout';
import type { GamePlayMode, RunSummary } from '../game/types';

interface PauseModalProps {
  playerName: string;
  playMode: GamePlayMode;
  onResume: () => void;
  onRestart: () => void;
  onTitle: () => void;
  onFastTravel?: (districtId: string) => void;
}

export function PauseModal({
  playerName,
  playMode,
  onResume,
  onRestart,
  onTitle,
  onFastTravel,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(16, 10, 24, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Game Paused"
    >
      <div
        className="w-full max-w-[468px] p-6 text-center"
        style={{
          backgroundColor: '#16131f',
          border: '1px solid rgba(255, 210, 142, 0.48)',
          boxShadow: '0 20px 50px rgba(0, 0, 0, 0.65)',
          borderRadius: 6,
        }}
      >
        <h2 className="font-display text-4xl text-[#fff5ea] tracking-widest">PAUSED</h2>
        <div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#2ee5d5] mt-1">
          {playerName} · {playMode === 'freeplay' ? 'FREE PLAY' : 'STORY MODE'}
        </div>
        <div className="w-16 h-0.5 mx-auto mt-2 mb-4 bg-[#ff5e84]" />

        {onFastTravel && (
          <div className="mb-4 text-left">
            <div className="text-[9px] font-black uppercase tracking-[0.2em] text-[#cbbdd8] mb-1.5 text-center">
              Quick Travel
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {WORLD_DISTRICTS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onFastTravel(d.id);
                  }}
                  className="px-1.5 py-1.5 text-[10px] font-extrabold uppercase tracking-wider whitespace-nowrap cursor-pointer transition-colors hover:bg-[#2ee5d5] hover:text-[#150e22]"
                  style={{
                    backgroundColor: '#231d33',
                    color: '#fde68a',
                    border: '1px solid rgba(255, 210, 142, 0.25)',
                    borderRadius: 3,
                  }}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onResume();
            }}
            className="font-display text-xl py-2 tracking-widest cursor-pointer"
            style={{ backgroundColor: '#2ee5d5', color: '#150e22', borderRadius: 3 }}
          >
            RESUME
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="font-display text-xl py-2 tracking-widest cursor-pointer"
            style={{
              backgroundColor: '#2c2140',
              color: '#fff5ea',
              border: '1px solid rgba(255, 210, 142, 0.35)',
              borderRadius: 3,
            }}
          >
            RESTART
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="font-display text-lg py-1.5 tracking-widest cursor-pointer text-[#d5c6e0]"
            style={{
              backgroundColor: 'transparent',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              borderRadius: 3,
            }}
          >
            TITLE SCREEN
          </button>
        </div>

        <div className="mt-4 text-[10px] font-bold uppercase tracking-[0.2em] text-[#9b8dae]">
          Developed by Navneet
        </div>
      </div>
    </div>
  );
}

interface GameOverModalProps {
  summary: RunSummary;
  onRestart: () => void;
  onTitle: () => void;
}

export function GameOverModal({ summary, onRestart, onTitle }: GameOverModalProps) {
  const mins = Math.floor(summary.survivalSeconds / 60);
  const secs = summary.survivalSeconds % 60;
  const timeStr = `${mins}:${secs.toString().padStart(2, '0')}`;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(18, 8, 16, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Game Over"
    >
      <div
        className="w-full max-w-md p-7 text-center"
        style={{
          backgroundColor: '#1d152b',
          border: '2px solid #ff4d6d',
          boxShadow: '6px 6px 0px #0d0814',
          borderRadius: 4,
        }}
      >
        <h2 className="font-display text-6xl text-[#ff4d6d] tracking-widest">
          {summary.reason === 'busted' ? 'BUSTED' : 'WASTED'}
        </h2>
        <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#e4e4e7] mt-1">
          {summary.playerName}
        </div>
        <div className="w-24 h-1 mx-auto mt-2 mb-6 bg-[#ffd28e]" />

        <div className="grid grid-cols-3 gap-2.5 mb-6">
          <div className="p-3" style={{ backgroundColor: '#140e1f' }}>
            <div className="hud-kicker text-[#ffd28e]">SCORE</div>
            <div className="font-display text-3xl text-white tabular-nums mt-0.5">
              ${summary.score.toLocaleString()}
            </div>
            <div className="text-[10px] text-[#cbbdd8] uppercase tracking-wider">
              Best ${summary.bestScore.toLocaleString()}
            </div>
          </div>

          <div className="p-3" style={{ backgroundColor: '#140e1f' }}>
            <div className="hud-kicker text-[#ffbe3b]">PEAK HEAT</div>
            <div className="font-display text-3xl text-[#ffbe3b] tabular-nums mt-0.5">
              {summary.peakWantedStars} / 5 ★
            </div>
            <div className="text-[10px] text-[#cbbdd8] uppercase tracking-wider">
              {summary.takedowns} KO
            </div>
          </div>

          <div className="p-3" style={{ backgroundColor: '#140e1f' }}>
            <div className="hud-kicker text-[#2ee5d5]">SURVIVED</div>
            <div className="font-display text-3xl text-white tabular-nums mt-0.5">
              {timeStr}
            </div>
            <div className="text-[10px] text-[#cbbdd8] uppercase tracking-wider">
              {summary.playMode === 'freeplay' ? 'Free Play' : 'Story Mode'}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="font-display text-3xl py-2.5 tracking-widest cursor-pointer"
            style={{
              backgroundColor: '#ff5e84',
              color: '#fff8f2',
              border: '2px solid #ffd8a8',
              borderRadius: 3,
            }}
          >
            TRY AGAIN
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onTitle();
            }}
            className="font-display text-xl py-2 tracking-widest cursor-pointer text-[#d5c6e0]"
            style={{
              backgroundColor: 'transparent',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              borderRadius: 3,
            }}
          >
            TITLE SCREEN
          </button>
        </div>

        <div className="mt-5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#cbbdd8]">
          Developed by Navneet
        </div>
      </div>
    </div>
  );
}
