import { useEffect, useRef } from 'react';
import {
  AIRPORT_BOUNDARY_SEGMENTS,
  AIRPORT_GATE_RANGES,
  AIRPORT_PARKING_BAYS,
  AIRPORT_RUNWAY_HALF_W,
  AIRPORT_RUNWAY_MAX_X,
  AIRPORT_RUNWAY_MIN_X,
  AIRPORT_RUNWAY_Z,
  AIRPORT_TAXIWAY_Z,
  BRIDGE_HALF_WIDTH,
  BRIDGE_X_COORDS,
  CITY_BUILDINGS,
  DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z,
  DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z,
  DIGHA_AIIMS_ELEVATED_X,
  DIGHA_AIIMS_ELEVATED_Z_MAX,
  DIGHA_AIIMS_ELEVATED_Z_MIN,
  EXPRESSWAY_HALF_WIDTH,
  EXPRESSWAY_TUNNEL_EAST_END_X,
  EXPRESSWAY_TUNNEL_EAST_PORTAL_X,
  EXPRESSWAY_TUNNEL_NORTH_Z,
  EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X,
  EXPRESSWAY_TUNNEL_SOUTH_Z,
  EXPRESSWAY_TUNNEL_WEST_END_X,
  EXPRESSWAY_TUNNEL_WEST_PORTAL_X,
  EXPRESSWAY_Z,
  GANDHI_MAIDAN_POS,
  JAGDEO_PATH_POS,
  MAP_BOUND_MAX_X,
  MAP_BOUND_MAX_Z,
  MAP_BOUND_MIN_X,
  MAP_BOUND_MIN_Z,
  MARINA_LAKE_CENTER,
  MARINA_LAKE_RX,
  MARINA_LAKE_RZ,
  MARKET_CENTER,
  MARKET_HALF_D,
  MARKET_HALF_W,
  MID_RING_X_COORDS,
  NORTH_RING_Z,
  OCEAN_START_Z,
  OUTER_BYPASS_XS,
  OUTER_ROAD_COORDS,
  RAILWAY_BOUNDARY_SEGMENTS,
  RAILWAY_Z,
  RIVER_END_Z,
  ROAD_COORDS,
  ROUNDABOUT_INNER_R,
  ROUNDABOUT_OUTER_R,
  SOUTH_BANK_ROAD_Z,
  STATION_BOUNDARY_SEGMENTS,
  STATION_PLATFORM_HALF_W,
  STATION_X,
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

const VIEW_RADIUS = 175;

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

    // Clip entire radar drawing to a clean circle
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Background valley meadow tint
    ctx.fillStyle = '#1b2822';
    ctx.fillRect(0, 0, size, size);

    const toMapX = (wx: number) => half + (wx - playerX) * scale;
    const toMapY = (wz: number) => half + (wz - playerZ) * scale;

    ctx.fillStyle = '#2d3644';
    const northMtnY = toMapY(MAP_BOUND_MIN_Z - 4);
    if (northMtnY > 0) ctx.fillRect(0, 0, size, Math.min(size, northMtnY));
    const southHillY = toMapY(MAP_BOUND_MAX_Z + 4);
    if (southHillY < size) ctx.fillRect(0, Math.max(0, southHillY), size, size - Math.max(0, southHillY));
    const westMtnX = toMapX(MAP_BOUND_MIN_X - 4);
    if (westMtnX > 0) ctx.fillRect(0, 0, Math.min(size, westMtnX), size);
    const eastMtnX = toMapX(MAP_BOUND_MAX_X + 4);
    if (eastMtnX < size) ctx.fillRect(Math.max(0, eastMtnX), 0, size - Math.max(0, eastMtnX), size);

    ctx.fillStyle = '#231d30';
    ctx.fillRect(toMapX(-100), toMapY(-100), 200 * scale, (OCEAN_START_Z + 100) * scale);

    ctx.fillStyle = '#7c4a2e';
    ctx.fillRect(toMapX(MARKET_CENTER.x - MARKET_HALF_W), toMapY(MARKET_CENTER.z - MARKET_HALF_D), MARKET_HALF_W * 2 * scale, MARKET_HALF_D * 2 * scale);

    ctx.fillStyle = '#187591';
    ctx.beginPath();
    ctx.ellipse(toMapX(MARINA_LAKE_CENTER.x), toMapY(MARINA_LAKE_CENTER.z), MARINA_LAKE_RX * scale, MARINA_LAKE_RZ * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    const riverTopY = toMapY(OCEAN_START_Z);
    const riverBotY = toMapY(RIVER_END_Z);
    if (riverBotY > 0 && riverTopY < size) {
      ctx.fillStyle = '#16667f';
      ctx.fillRect(0, Math.max(0, riverTopY), size, Math.min(size, riverBotY) - Math.max(0, riverTopY));
    }

    ctx.fillStyle = '#474356';
    const roadW = 14 * scale;
    const northRingY = toMapY(NORTH_RING_Z);
    const expTopY = toMapY(EXPRESSWAY_Z);
    for (const rx of ROAD_COORDS) {
      const mx = toMapX(rx) - roadW / 2;
      const topY = rx === -24 ? expTopY : northRingY - roadW / 2;
      ctx.fillRect(mx, Math.max(0, topY), roadW, Math.min(size, riverTopY) - Math.max(0, topY));
    }
    for (const rz of ROAD_COORDS) {
      const my = toMapY(rz) - roadW / 2;
      const maxX = rz === -72 || rz === 72 ? 298 : 240;
      ctx.fillRect(Math.max(0, toMapX(-maxX) - roadW / 2), my, Math.min(size, toMapX(maxX) + roadW / 2) - Math.max(0, toMapX(-maxX) - roadW / 2), roadW);
    }
    for (const mx of [...MID_RING_X_COORDS, ...OUTER_ROAD_COORDS]) {
      ctx.fillRect(toMapX(mx) - roadW / 2, northRingY - roadW / 2, roadW, riverTopY - northRingY + roadW / 2);
    }
    // Danapur-Khagaul & Zero Mile Outer Bypasses (±298)
    for (const bx of OUTER_BYPASS_XS) {
      const topY = toMapY(EXPRESSWAY_Z - EXPRESSWAY_HALF_WIDTH);
      const botY = toMapY(72) + roadW / 2;
      ctx.fillRect(toMapX(bx) - roadW / 2, topY, roadW, botY - topY);
    }
    // Gandhi Maidan (144, -72) & Jagdeo Path (-240, -72) Roundabouts centered on real 4-way intersections
    for (const center of [GANDHI_MAIDAN_POS, JAGDEO_PATH_POS]) {
      const rx = toMapX(center.x);
      const ry = toMapY(center.z);
      ctx.fillStyle = '#525264';
      ctx.beginPath();
      ctx.arc(rx, ry, ROUNDABOUT_OUTER_R * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.arc(rx, ry, ROUNDABOUT_INNER_R * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.78)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
    // Digha-AIIMS Elevated Flyover highlight along x=-144 (full ramp-to-ramp span z=-122..+64)
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.9)';
    ctx.lineWidth = Math.max(1.9, 7 * scale);
    ctx.beginPath();
    ctx.moveTo(toMapX(DIGHA_AIIMS_ELEVATED_X), toMapY(DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z));
    ctx.lineTo(toMapX(DIGHA_AIIMS_ELEVATED_X), toMapY(DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z));
    ctx.stroke();
    // Subtle ramp endpoint ticks connecting into NH-31 (-122) & JP Ganga Path (+64)
    ctx.fillStyle = '#5eead4';
    ctx.fillRect(toMapX(DIGHA_AIIMS_ELEVATED_X) - 2.6, toMapY(DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z) - 1, 5.2, 2);
    ctx.fillRect(toMapX(DIGHA_AIIMS_ELEVATED_X) - 2.6, toMapY(DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z) - 1, 5.2, 2);
    // Brighter flat viaduct deck core (-90..+32)
    ctx.strokeStyle = '#99f6e4';
    ctx.lineWidth = Math.max(1.1, 3.2 * scale);
    ctx.beginPath();
    ctx.moveTo(toMapX(DIGHA_AIIMS_ELEVATED_X), toMapY(DIGHA_AIIMS_ELEVATED_Z_MIN));
    ctx.lineTo(toMapX(DIGHA_AIIMS_ELEVATED_X), toMapY(DIGHA_AIIMS_ELEVATED_Z_MAX));
    ctx.stroke();
    ctx.fillStyle = '#525264';
    ctx.fillRect(toMapX(-240) - roadW / 2, northRingY - roadW / 2, 480 * scale + roadW, roadW);

    const expW = EXPRESSWAY_HALF_WIDTH * 2 * scale;
    const expY = toMapY(EXPRESSWAY_Z);
    const northTunY = toMapY(EXPRESSWAY_TUNNEL_NORTH_Z);
    const westTunX = toMapX(EXPRESSWAY_TUNNEL_WEST_END_X);
    const eastTunX = toMapX(EXPRESSWAY_TUNNEL_EAST_END_X);

    ctx.fillStyle = '#525264';
    ctx.fillRect(toMapX(EXPRESSWAY_TUNNEL_WEST_PORTAL_X), expY - expW / 2, (EXPRESSWAY_TUNNEL_EAST_PORTAL_X - EXPRESSWAY_TUNNEL_WEST_PORTAL_X) * scale, expW);

    const southTunY = toMapY(EXPRESSWAY_TUNNEL_SOUTH_Z);
    const southPortalX = toMapX(EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X);

    // Connected underground trans-mountain & sub-river tunnel loop (West -> North -> East -> Under-River -> South Bank Road outside Airport)
    ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
    ctx.fillRect(westTunX - expW / 2, expY - expW / 2, (toMapX(EXPRESSWAY_TUNNEL_WEST_PORTAL_X) - (westTunX - expW / 2)), expW);
    ctx.fillRect(toMapX(EXPRESSWAY_TUNNEL_EAST_PORTAL_X), expY - expW / 2, (eastTunX + expW / 2 - toMapX(EXPRESSWAY_TUNNEL_EAST_PORTAL_X)), expW);
    ctx.fillRect(westTunX - expW / 2, northTunY - expW / 2, expW, expY - northTunY + expW);
    ctx.fillRect(eastTunX - expW / 2, northTunY - expW / 2, expW, southTunY - northTunY + expW);
    ctx.fillRect(westTunX - expW / 2, northTunY - expW / 2, eastTunX - westTunX + expW, expW);
    ctx.fillRect(southPortalX, southTunY - expW / 2, eastTunX + expW / 2 - southPortalX, expW);

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([3, 2]);
    ctx.beginPath();
    ctx.moveTo(toMapX(EXPRESSWAY_TUNNEL_WEST_PORTAL_X), expY);
    ctx.lineTo(westTunX, expY);
    ctx.lineTo(westTunX, northTunY);
    ctx.lineTo(eastTunX, northTunY);
    ctx.lineTo(eastTunX, expY);
    ctx.lineTo(toMapX(EXPRESSWAY_TUNNEL_EAST_PORTAL_X), expY);
    // Sub-river leg from East NH-31 T-junction to South Bank Airport Road Portal (z=196)
    ctx.moveTo(eastTunX, expY);
    ctx.lineTo(eastTunX, southTunY);
    ctx.lineTo(southPortalX, southTunY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(toMapX(EXPRESSWAY_TUNNEL_WEST_PORTAL_X), expY);
    ctx.lineTo(toMapX(EXPRESSWAY_TUNNEL_EAST_PORTAL_X), expY);
    ctx.stroke();

    // North bank bridge approach connectors (z=72 to OCEAN_START_Z) for all 4 bridges
    ctx.fillStyle = '#525264';
    const bConnTopY = toMapY(72);
    for (const bx of BRIDGE_X_COORDS) {
      ctx.fillRect(toMapX(bx) - expW * 0.42, bConnTopY, expW * 0.84, Math.max(2, riverTopY - bConnTopY + 1));
    }

    const railY = toMapY(RAILWAY_Z);
    ctx.save();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = Math.max(1.5, 4 * scale);
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(toMapX(-320), railY);
    ctx.lineTo(toMapX(320), railY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(toMapX(STATION_X - STATION_PLATFORM_HALF_W), railY - 7 * scale, STATION_PLATFORM_HALF_W * 2 * scale, 5 * scale);

    ctx.fillStyle = '#6c7280';
    for (const bx of BRIDGE_X_COORDS) {
      ctx.fillRect(toMapX(bx - BRIDGE_HALF_WIDTH), riverTopY, BRIDGE_HALF_WIDTH * 2 * scale, riverBotY - riverTopY);
    }
    ctx.fillStyle = '#474356';
    ctx.fillRect(toMapX(-298), toMapY(SOUTH_BANK_ROAD_Z) - roadW / 2, 596 * scale, roadW);
    for (const bx of BRIDGE_X_COORDS) {
      ctx.fillRect(toMapX(bx) - roadW / 2, riverBotY, roadW, toMapY(SOUTH_BANK_ROAD_Z) - riverBotY + roadW / 2);
    }
    for (const [gMin, gMax] of AIRPORT_GATE_RANGES) {
      const gx = (gMin + gMax) * 0.5;
      ctx.fillRect(toMapX(gx) - roadW / 2, toMapY(SOUTH_BANK_ROAD_Z), roadW, 38 * scale);
    }

    ctx.fillStyle = '#2d313c';
    ctx.fillRect(toMapX(AIRPORT_RUNWAY_MIN_X), toMapY(AIRPORT_RUNWAY_Z - AIRPORT_RUNWAY_HALF_W), (AIRPORT_RUNWAY_MAX_X - AIRPORT_RUNWAY_MIN_X) * scale, AIRPORT_RUNWAY_HALF_W * 2 * scale);
    ctx.fillStyle = '#3b404c';
    // Expanded Main Apron (x=-260..260, z=245..334)
    ctx.fillRect(toMapX(-260), toMapY(245), 520 * scale, 89 * scale);
    // 3 Connector Taxiways linking parallel taxiway (z=322) to Runway 07/25 (z=368)
    for (const cx of [-214, 20, 214]) {
      ctx.fillRect(toMapX(cx - 12), toMapY(334), 24 * scale, Math.max(2, (AIRPORT_RUNWAY_Z - AIRPORT_RUNWAY_HALF_W - 334) * scale));
    }
    // Parallel Taxiway yellow line
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(toMapX(-214), toMapY(AIRPORT_TAXIWAY_Z));
    ctx.lineTo(toMapX(214), toMapY(AIRPORT_TAXIWAY_Z));
    ctx.stroke();
    // 4 Aircraft Parking Bays (G1..G4)
    for (const bay of AIRPORT_PARKING_BAYS) {
      ctx.fillStyle = '#262c36';
      ctx.fillRect(toMapX(bay.x - 15), toMapY(bay.z - 18), 30 * scale, 36 * scale);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(toMapX(bay.x - 15), toMapY(bay.z - 18), 30 * scale, 36 * scale);
    }
    ctx.save();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.6)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(toMapX(AIRPORT_RUNWAY_MIN_X + 10), toMapY(AIRPORT_RUNWAY_Z));
    ctx.lineTo(toMapX(AIRPORT_RUNWAY_MAX_X - 10), toMapY(AIRPORT_RUNWAY_Z));
    ctx.stroke();
    ctx.restore();

    // Crisp boundary lines for Airport, Railway corridor, and Station compound
    ctx.save();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#fb923c';
    ctx.beginPath();
    for (const s of AIRPORT_BOUNDARY_SEGMENTS) {
      ctx.moveTo(toMapX(s.x1), toMapY(s.z1));
      ctx.lineTo(toMapX(s.x2), toMapY(s.z2));
    }
    ctx.stroke();

    ctx.lineWidth = 1.25;
    ctx.strokeStyle = '#facc15';
    ctx.beginPath();
    for (const s of RAILWAY_BOUNDARY_SEGMENTS) {
      ctx.moveTo(toMapX(s.x1), toMapY(s.z1));
      ctx.lineTo(toMapX(s.x2), toMapY(s.z2));
    }
    ctx.stroke();

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    for (const s of STATION_BOUNDARY_SEGMENTS) {
      ctx.moveTo(toMapX(s.x1), toMapY(s.z1));
      ctx.lineTo(toMapX(s.x2), toMapY(s.z2));
    }
    ctx.stroke();
    ctx.restore();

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

    // Subtle concentric radar range ring & cardinal crosshair lines
    ctx.strokeStyle = 'rgba(255, 224, 178, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(half, half, half * 0.52, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 224, 178, 0.09)';
    ctx.beginPath();
    ctx.moveTo(half, 14);
    ctx.lineTo(half, size - 14);
    ctx.moveTo(14, half);
    ctx.lineTo(size - 14, half);
    ctx.stroke();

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
    ctx.font = 'bold 7.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (bMinY > 18 && bMinY < size - 18) ctx.fillText('NO ENTRY', half, bMinY - 7);
    if (bMaxY > 18 && bMaxY < size - 18) ctx.fillText('NO ENTRY', half, bMaxY + 7);
    ctx.restore();

    // Live Vehicle, Police & Story Mission Blips
    for (const blip of blips) {
      let bx = toMapX(blip.x);
      let by = toMapY(blip.z);
      const dx = bx - half;
      const dy = by - half;
      const dist = Math.hypot(dx, dy);

      if (blip.kind === 'mission_waypoint' || blip.kind === 'mission_target') {
        // Clamp mission blips radially onto circular radar rim so player always sees exact GPS bearing
        const maxOff = half - 10;
        if (dist > maxOff && dist > 1e-4) {
          bx = half + (dx / dist) * maxOff;
          by = half + (dy / dist) * maxOff;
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

      if (dist > half - 7) continue;

      if (blip.kind === 'train') {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(bx - 6.5, by - 2, 13, 4);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(bx - 6.5, by - 2, 13, 4);
      } else if (blip.kind === 'aircraft') {
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(blip.yaw ?? 0);
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.moveTo(4.6, 0);
        ctx.lineTo(-3.2, 3.2);
        ctx.lineTo(-1.8, 0);
        ctx.lineTo(-3.2, -3.2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (blip.kind === 'boat') {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(bx, by, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (blip.kind === 'landmark' && blip.label) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.font = 'bold 6.5px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(blip.label, bx, by);
      } else if (blip.kind === 'police') {
        ctx.fillStyle = blip.alert ? '#ff385c' : '#3b82f6';
        ctx.beginPath();
        ctx.arc(bx, by, 3.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (blip.kind === 'hero_car') {
        ctx.fillStyle = '#f5b841';
        ctx.fillRect(bx - 3, by - 3, 6, 6);
        ctx.strokeStyle = '#181224';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 3, by - 3, 6, 6);
      } else if (blip.kind === 'vehicle') {
        ctx.fillStyle = '#38d9c0';
        ctx.fillRect(bx - 2, by - 2, 4, 4);
      }
    }

    // Soft circular edge vignette inside radar glass
    const vig = ctx.createRadialGradient(half, half, half * 0.62, half, half, half);
    vig.addColorStop(0, 'rgba(12, 8, 20, 0)');
    vig.addColorStop(1, 'rgba(10, 8, 18, 0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, size, size);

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

    ctx.restore(); // end circle clip

    // Crisp circular outer radar bezel tint
    ctx.strokeStyle = wantedStars > 0 ? '#ff4d6d' : 'rgba(255, 198, 138, 0.68)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(half, half, half - 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }, [playerX, playerZ, playerYaw, blips, wantedStars, size]);

  return (
    <div
      data-testid="round-minimap"
      className="relative rounded-full overflow-hidden shadow-2xl"
      style={{
        width: size,
        height: size,
        backgroundColor: '#14101e',
        boxShadow:
          wantedStars > 0
            ? '0 0 0 2px rgba(255, 77, 109, 0.45), 0 10px 26px rgba(0, 0, 0, 0.6)'
            : '0 0 0 1px rgba(255, 200, 130, 0.25), 0 10px 26px rgba(0, 0, 0, 0.58)',
      }}
    >
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        aria-label="Round City Radar Minimap"
        className="block rounded-full"
      />
      <span
        className="absolute top-1 left-1/2 -translate-x-1/2 text-[9px] font-black tracking-widest leading-none"
        style={{ color: '#ffd89b', textShadow: '0 1px 2px #090611' }}
      >
        N
      </span>
      <span
        className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[8px] font-bold tracking-widest leading-none opacity-75"
        style={{ color: '#e2d9ee', textShadow: '0 1px 2px #090611' }}
      >
        S
      </span>
      <span
        className="absolute left-1.5 top-1/2 -translate-y-1/2 text-[8px] font-bold leading-none opacity-75"
        style={{ color: '#e2d9ee', textShadow: '0 1px 2px #090611' }}
      >
        W
      </span>
      <span
        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-[8px] font-bold leading-none opacity-75"
        style={{ color: '#e2d9ee', textShadow: '0 1px 2px #090611' }}
      >
        E
      </span>
    </div>
  );
}
