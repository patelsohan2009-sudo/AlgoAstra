import { useEffect, useRef } from 'react';
import type { RobotMood } from './NeptuneRobotCharacter';

interface NeptuneLogin3DBackgroundProps {
  pointer: { x: number; y: number };
  mood: RobotMood;
}

interface Node3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
}

interface Projected {
  sx: number;
  sy: number;
  scale: number;
  depth: number;
}

function getMoodRgb(mood: RobotMood): [number, number, number] {
  if (mood === 'error') return [251, 113, 133]; // rose-400
  if (mood === 'success') return [52, 211, 153]; // emerald-400
  if (mood === 'peek') return [251, 191, 36]; // amber-400
  return [56, 189, 248]; // sky-400 (Neptune signature)
}

export function NeptuneLogin3DBackground({
  pointer,
  mood,
}: NeptuneLogin3DBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef(pointer);
  const moodRef = useRef(mood);

  useEffect(() => {
    pointerRef.current = pointer;
  }, [pointer]);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    // 3D floating constellation nodes
    const nodes: Node3D[] = Array.from({ length: 64 }, () => ({
      x: (Math.random() - 0.5) * 900,
      y: (Math.random() - 0.5) * 560,
      z: (Math.random() - 0.5) * 440,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.22,
      vz: (Math.random() - 0.5) * 0.24,
      size: 1.2 + Math.random() * 1.8,
    }));

    const rings = [
      { radius: 270, tiltX: 0.95, tiltZ: 0.25, speed: 0.0022, dash: false },
      { radius: 340, tiltX: -0.75, tiltZ: 0.55, speed: -0.0016, dash: true },
      { radius: 420, tiltX: 0.45, tiltZ: -0.45, speed: 0.0011, dash: false },
    ];

    let smoothYaw = 0;
    let smoothPitch = 0;
    let time = 0;
    let rafId = 0;

    let curR = 56;
    let curG = 189;
    let curB = 248;

    const project = (
      x: number,
      y: number,
      z: number,
      yaw: number,
      pitch: number
    ): Projected | null => {
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosX = Math.cos(pitch);
      const sinX = Math.sin(pitch);

      const x1 = x * cosY - z * sinY;
      const z1 = x * sinY + z * cosY;

      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      const camZ = 560;
      const fov = 500;
      const depth = z2 + camZ;
      if (depth <= 40) return null;

      const scale = fov / depth;
      return {
        sx: width * 0.5 + x1 * scale,
        sy: height * 0.5 + y2 * scale,
        scale,
        depth,
      };
    };

    const drawFrame = () => {
      const targetYaw = pointerRef.current.x * 0.28;
      const targetPitch = pointerRef.current.y * 0.16;
      smoothYaw += (targetYaw - smoothYaw) * 0.06;
      smoothPitch += (targetPitch - smoothPitch) * 0.06;

      const [tr, tg, tb] = getMoodRgb(moodRef.current);
      curR += (tr - curR) * 0.06;
      curG += (tg - curG) * 0.06;
      curB += (tb - curB) * 0.06;
      const r = Math.round(curR);
      const g = Math.round(curG);
      const b = Math.round(curB);

      const speedMul = moodRef.current === 'verifying' ? 2.6 : 1;
      if (!reducedMotion) {
        time += 0.016 * speedMul;
      }

      ctx.clearRect(0, 0, width, height);

      // Soft atmospheric 3D radial core glow
      const glow = ctx.createRadialGradient(
        width * (0.5 + pointerRef.current.x * 0.08),
        height * (0.45 + pointerRef.current.y * 0.06),
        20,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      glow.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.16)`);
      glow.addColorStop(0.45, `rgba(15, 23, 42, 0.35)`);
      glow.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      // 1. 3D Perspective Architectural Floor Grid
      ctx.lineWidth = 1;
      const floorY = 230;
      for (let gx = -640; gx <= 640; gx += 80) {
        const pStart = project(gx, floorY, -320, smoothYaw, smoothPitch);
        const pEnd = project(gx, floorY, 320, smoothYaw, smoothPitch);
        if (pStart && pEnd) {
          const grad = ctx.createLinearGradient(
            pStart.sx,
            pStart.sy,
            pEnd.sx,
            pEnd.sy
          );
          grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.02)`);
          grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.11)`);
          grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0.02)`);
          ctx.strokeStyle = grad;
          ctx.beginPath();
          ctx.moveTo(pStart.sx, pStart.sy);
          ctx.lineTo(pEnd.sx, pEnd.sy);
          ctx.stroke();
        }
      }

      for (let gz = -320; gz <= 320; gz += 64) {
        const pLeft = project(-640, floorY, gz, smoothYaw, smoothPitch);
        const pRight = project(640, floorY, gz, smoothYaw, smoothPitch);
        if (pLeft && pRight) {
          const depthFade = Math.max(0.02, 0.13 - Math.abs(gz) / 3200);
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${depthFade.toFixed(3)})`;
          ctx.beginPath();
          ctx.moveTo(pLeft.sx, pLeft.sy);
          ctx.lineTo(pRight.sx, pRight.sy);
          ctx.stroke();
        }
      }

      // 2. 3D Neptune Orbital Gyroscope Rings
      for (const ring of rings) {
        const segments = 56;
        const spin = time * 60 * ring.speed;
        const cosTX = Math.cos(ring.tiltX);
        const sinTX = Math.sin(ring.tiltX);
        const cosTZ = Math.cos(ring.tiltZ);
        const sinTZ = Math.sin(ring.tiltZ);

        ctx.save();
        if (ring.dash) {
          ctx.setLineDash([6, 8]);
        }
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${ring.dash ? 0.16 : 0.22})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();

        let started = false;
        for (let i = 0; i <= segments; i++) {
          const theta = (i / segments) * Math.PI * 2 + spin;
          const rx = Math.cos(theta) * ring.radius;
          const rz = Math.sin(theta) * ring.radius;
          const ry = 0;

          // Tilt X
          const y1 = ry * cosTX - rz * sinTX;
          const z1 = ry * sinTX + rz * cosTX;
          // Tilt Z
          const x2 = rx * cosTZ - y1 * sinTZ;
          const y2 = rx * sinTZ + y1 * cosTZ;

          const p = project(x2, y2 - 10, z1, smoothYaw, smoothPitch);
          if (!p) {
            started = false;
            continue;
          }
          if (!started) {
            ctx.moveTo(p.sx, p.sy);
            started = true;
          } else {
            ctx.lineTo(p.sx, p.sy);
          }
        }
        ctx.stroke();
        ctx.restore();
      }

      // 3. 3D Floating Constellation Nodes & Connections
      const projectedNodes: Array<{ p: Projected; n: Node3D }> = [];
      for (const n of nodes) {
        if (!reducedMotion) {
          n.x += n.vx * speedMul;
          n.y += n.vy * speedMul;
          n.z += n.vz * speedMul;
          if (n.x > 460 || n.x < -460) n.vx *= -1;
          if (n.y > 290 || n.y < -290) n.vy *= -1;
          if (n.z > 230 || n.z < -230) n.vz *= -1;
        }
        const p = project(n.x, n.y, n.z, smoothYaw, smoothPitch);
        if (p) projectedNodes.push({ p, n });
      }

      ctx.lineWidth = 0.8;
      for (let i = 0; i < projectedNodes.length; i++) {
        const a = projectedNodes[i];
        for (let j = i + 1; j < projectedNodes.length; j++) {
          const bNode = projectedNodes[j];
          const dx = a.n.x - bNode.n.x;
          const dy = a.n.y - bNode.n.y;
          const dz = a.n.z - bNode.n.z;
          const distSq = dx * dx + dy * dy + dz * dz;
          if (distSq < 18500) {
            const alpha = (1 - distSq / 18500) * 0.22;
            ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(a.p.sx, a.p.sy);
            ctx.lineTo(bNode.p.sx, bNode.p.sy);
            ctx.stroke();
          }
        }
      }

      for (const { p, n } of projectedNodes) {
        const alpha = Math.max(0.18, Math.min(0.85, p.scale * 0.72));
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, Math.max(0.8, n.size * p.scale), 0, Math.PI * 2);
        ctx.fill();
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none overflow-hidden bg-slate-950"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
      <div className="absolute inset-0 bg-gradient-to-b from-slate-950/30 via-transparent to-slate-950/85" />
    </div>
  );
}