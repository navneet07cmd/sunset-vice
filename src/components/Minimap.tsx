import { useEffect, useRef } from 'react';
import { CITY_BUILDINGS, OCEAN_START_Z, ROAD_COORDS } from '../game/cityLayout';
import type { MinimapBlip } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  blips: MinimapBlip[];
  wantedStars: number;
  size?: number;
}

const VIEW_RADIUS = 72; // meters visible from center to edge

export function Minimap({
  playerX,
  playerZ,
  playerYaw,
  blips,
  wantedStars,
  size = 152,
}: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const half = size / 2;
    const scale = half / VIEW_RADIUS;

    ctx.clearRect(0, 0, size, size);

    // Background coastal concrete tint
    ctx.fillStyle = '#241e31';
    ctx.fillRect(0, 0, size, size);

    const toMapX = (wx: number) => half + (wx - playerX) * scale;
    const toMapY = (wz: number) => half + (wz - playerZ) * scale;

    // Ocean band along south
    const oceanY = toMapY(OCEAN_START_Z);
    if (oceanY < size) {
      ctx.fillStyle = '#186a82';
      ctx.fillRect(0, Math.max(0, oceanY), size, size - Math.max(0, oceanY));
    }

    // Road grid avenues & streets
    ctx.fillStyle = '#474356';
    const roadW = 14 * scale;
    for (const rx of ROAD_COORDS) {
      const mx = toMapX(rx) - roadW / 2;
      ctx.fillRect(mx, 0, roadW, Math.min(size, oceanY));
    }
    for (const rz of ROAD_COORDS) {
      const my = toMapY(rz) - roadW / 2;
      ctx.fillRect(0, my, size, roadW);
    }

    // Building footprints
    ctx.fillStyle = '#362e46';
    ctx.strokeStyle = 'rgba(255, 198, 148, 0.28)';
    ctx.lineWidth = 1;
    for (const b of CITY_BUILDINGS) {
      const bx = toMapX(b.x - b.width / 2);
      const by = toMapY(b.z - b.depth / 2);
      const bw = b.width * scale;
      const bh = b.depth * scale;
      ctx.fillRect(bx, by, bw, bh);
      ctx.strokeRect(bx, by, bw, bh);
    }

    // Live Vehicle, Police & Story Mission Blips
    for (const blip of blips) {
      let bx = toMapX(blip.x);
      let by = toMapY(blip.z);

      if (blip.kind === 'mission_waypoint' || blip.kind === 'mission_target') {
        // Clamp mission blips to minimap perimeter so player always sees exact GPS bearing
        const pad = 7;
        const dx = bx - half;
        const dy = by - half;
        const maxOff = half - pad;
        const maxComp = Math.max(Math.abs(dx), Math.abs(dy));
        if (maxComp > maxOff) {
          const clampScale = maxOff / maxComp;
          bx = half + dx * clampScale;
          by = half + dy * clampScale;
        }

        if (blip.kind === 'mission_waypoint') {
          ctx.save();
          ctx.translate(bx, by);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#ffc83d';
          ctx.strokeStyle = '#140e1e';
          ctx.lineWidth = 1.6;
          ctx.fillRect(-4.2, -4.2, 8.4, 8.4);
          ctx.strokeRect(-4.2, -4.2, 8.4, 8.4);
          ctx.restore();
        } else {
          ctx.fillStyle = blip.alert ? '#ffbe0b' : '#ff385c';
          ctx.beginPath();
          ctx.arc(bx, by, blip.alert ? 4.5 : 3.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#140e1e';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
        continue;
      }

      if (bx < 4 || bx > size - 4 || by < 4 || by > size - 4) continue;

      if (blip.kind === 'police') {
        ctx.fillStyle = blip.alert ? '#ff385c' : '#3b82f6';
        ctx.beginPath();
        ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (blip.kind === 'hero_car') {
        ctx.fillStyle = '#ff6b8b';
        ctx.fillRect(bx - 3, by - 3, 6, 6);
        ctx.strokeStyle = '#fff5eb';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 3, by - 3, 6, 6);
      } else if (blip.kind === 'vehicle') {
        ctx.fillStyle = '#38d9c0';
        ctx.fillRect(bx - 2, by - 2, 4, 4);
      }
    }

    // Player directional chevron at center
    ctx.save();
    ctx.translate(half, half);
    // yaw=0 faces North (-Z -> -Y on minimap), positive yaw turns CCW (-X)
    ctx.rotate(-playerYaw);
    ctx.fillStyle = '#ffdf73';
    ctx.strokeStyle = '#181224';
    ctx.lineWidth = 1.5;
    const arrowScale = size / 152;
    ctx.beginPath();
    ctx.moveTo(0, -7 * arrowScale);
    ctx.lineTo(5.2 * arrowScale, 5.5 * arrowScale);
    ctx.lineTo(0, 2.8 * arrowScale);
    ctx.lineTo(-5.2 * arrowScale, 5.5 * arrowScale);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Subtle wanted perimeter frame tint
    ctx.strokeStyle = wantedStars > 0 ? '#ff4d6d' : 'rgba(255, 198, 138, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(1.25, 1.25, size - 2.5, size - 2.5);
  }, [playerX, playerZ, playerYaw, blips, wantedStars, size]);

  return (
    <div
      className="relative overflow-hidden shadow-lg"
      style={{
        width: size,
        height: size,
        backgroundColor: '#1d1729',
        border: '2px solid rgba(255, 188, 128, 0.5)',
        borderRadius: 4,
      }}
    >
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        aria-label="City Radar Minimap"
        className="block"
      />
      <span
        className="absolute top-1 left-1/2 -translate-x-1/2 text-[10px] font-extrabold tracking-widest"
        style={{
          color: '#ffd89b',
          textShadow: '0 1px 2px #0f0a18',
        }}
      >
        N
      </span>
    </div>
  );
}
