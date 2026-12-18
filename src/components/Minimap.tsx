import { useEffect, useRef } from 'react';
import {
  BRIDGE_HALF_WIDTH,
  BRIDGE_X_COORDS,
  CITY_BUILDINGS,
  MAP_BOUND_MAX_X,
  MAP_BOUND_MAX_Z,
  MAP_BOUND_MIN_X,
  MAP_BOUND_MIN_Z,
  OCEAN_START_Z,
  OUTER_ROAD_COORDS,
  RIVER_END_Z,
  ROAD_COORDS,
  SOUTH_BANK_ROAD_Z,
} from '../game/cityLayout';
import type { MinimapBlip } from '../game/types';

interface MinimapProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  blips: MinimapBlip[];
  wantedStars: number;
  size?: number;
}

const VIEW_RADIUS = 110; // meters visible from center to edge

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

    // Background valley meadow tint
    ctx.fillStyle = '#203028';
    ctx.fillRect(0, 0, size, size);

    const toMapX = (wx: number) => half + (wx - playerX) * scale;
    const toMapY = (wz: number) => half + (wz - playerZ) * scale;

    // Distant mountain foothills ring around perimeter
    ctx.fillStyle = '#333b48';
    const northMtnY = toMapY(-180);
    if (northMtnY > 0) ctx.fillRect(0, 0, size, Math.min(size, northMtnY));
    const southHillY = toMapY(220);
    if (southHillY < size) ctx.fillRect(0, Math.max(0, southHillY), size, size - Math.max(0, southHillY));
    const westMtnX = toMapX(-198);
    if (westMtnX > 0) ctx.fillRect(0, 0, Math.min(size, westMtnX), size);
    const eastMtnX = toMapX(198);
    if (eastMtnX < size) ctx.fillRect(Math.max(0, eastMtnX), 0, size - Math.max(0, eastMtnX), size);

    // Core downtown concrete district
    ctx.fillStyle = '#241e31';
    ctx.fillRect(toMapX(-100), toMapY(-100), 200 * scale, (OCEAN_START_Z + 100) * scale);

    // Ganga River channel spanning east-west
    const riverTopY = toMapY(OCEAN_START_Z);
    const riverBotY = toMapY(RIVER_END_Z);
    if (riverBotY > 0 && riverTopY < size) {
      ctx.fillStyle = '#186a82';
      ctx.fillRect(0, Math.max(0, riverTopY), size, Math.min(size, riverBotY) - Math.max(0, riverTopY));
    }

    // Core & extended road grid avenues
    ctx.fillStyle = '#474356';
    const roadW = 14 * scale;
    for (const rx of ROAD_COORDS) {
      const mx = toMapX(rx) - roadW / 2;
      ctx.fillRect(mx, Math.max(0, toMapY(-144) - roadW / 2), roadW, Math.min(size, riverTopY) - Math.max(0, toMapY(-144) - roadW / 2));
    }
    for (const rz of ROAD_COORDS) {
      const my = toMapY(rz) - roadW / 2;
      ctx.fillRect(Math.max(0, toMapX(-144) - roadW / 2), my, Math.min(size, toMapX(144) + roadW / 2) - Math.max(0, toMapX(-144) - roadW / 2), roadW);
    }

    // Outer mountain/valley ring highways
    const outerLeft = toMapX(OUTER_ROAD_COORDS[0]);
    const outerRight = toMapX(OUTER_ROAD_COORDS[1]);
    const outerTop = toMapY(OUTER_ROAD_COORDS[0]);
    const outerSpanX = outerRight - outerLeft + roadW;
    ctx.fillRect(outerLeft - roadW / 2, outerTop - roadW / 2, outerSpanX, roadW);
    ctx.fillRect(outerLeft - roadW / 2, outerTop - roadW / 2, roadW, toMapY(72) - outerTop + roadW);
    ctx.fillRect(outerRight - roadW / 2, outerTop - roadW / 2, roadW, toMapY(72) - outerTop + roadW);

    // Two Ganga River Bridges & South Riverbank Scenic Road
    ctx.fillStyle = '#6c7280';
    for (const bx of BRIDGE_X_COORDS) {
      ctx.fillRect(toMapX(bx - BRIDGE_HALF_WIDTH), riverTopY, BRIDGE_HALF_WIDTH * 2 * scale, riverBotY - riverTopY);
    }
    ctx.fillStyle = '#474356';
    ctx.fillRect(toMapX(-165), toMapY(SOUTH_BANK_ROAD_Z) - roadW / 2, 330 * scale, roadW);
    for (const bx of BRIDGE_X_COORDS) {
      ctx.fillRect(toMapX(bx) - roadW / 2, riverBotY, roadW, toMapY(SOUTH_BANK_ROAD_Z) - riverBotY + roadW / 2);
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

    // Dashed red map boundary line ("NO ENTRY" perimeter)
    const bMinX = toMapX(MAP_BOUND_MIN_X);
    const bMaxX = toMapX(MAP_BOUND_MAX_X);
    const bMinY = toMapY(MAP_BOUND_MIN_Z);
    const bMaxY = toMapY(MAP_BOUND_MAX_Z);
    ctx.save();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(bMinX, bMinY, bMaxX - bMinX, bMaxY - bMinY);
    ctx.setLineDash([]);
    ctx.fillStyle = '#fecaca';
    ctx.font = 'bold 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (bMinY > 6 && bMinY < size - 6) ctx.fillText('NO ENTRY', half, bMinY - 6);
    if (bMaxY > 6 && bMaxY < size - 6) ctx.fillText('NO ENTRY', half, bMaxY + 6);
    ctx.restore();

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
