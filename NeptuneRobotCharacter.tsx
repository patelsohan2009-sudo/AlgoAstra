import { useEffect, useState } from 'react';

export type RobotMood =
  | 'idle'
  | 'name'
  | 'email'
  | 'password'
  | 'peek'
  | 'error'
  | 'verifying'
  | 'success';

interface NeptuneRobotCharacterProps {
  pointer: { x: number; y: number };
  mood: RobotMood;
}

const STATUS_LABELS: Record<RobotMood, string> = {
  idle: 'Cursor Tracking Active · Ready to authenticate',
  name: 'Onboarding Mode · Recording your principal name',
  email: 'Attentive Mode · Reading principal email',
  password: 'Privacy Shield · Eyes covered while you type',
  peek: 'Visibility On · Peeking with one eye',
  error: 'Access Check · Please verify your details',
  verifying: 'Handshake · Securing Neptune Vault session...',
  success: 'Authenticated · Welcome to Neptune',
};

export function NeptuneRobotCharacter({
  pointer,
  mood,
}: NeptuneRobotCharacterProps) {
  const [isBlinking, setIsBlinking] = useState(false);
  const [wavePulse, setWavePulse] = useState(false);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (mood === 'idle' || mood === 'email' || mood === 'name') {
        setIsBlinking(true);
        window.setTimeout(() => setIsBlinking(false), 140);
      }
    }, 3400);
    return () => window.clearInterval(interval);
  }, [mood]);

  const headX =
    mood === 'password'
      ? 0
      : mood === 'email' || mood === 'name'
        ? 0
        : pointer.x * 8;
  const headY =
    mood === 'password'
      ? 3
      : mood === 'email' || mood === 'name'
        ? 5
        : pointer.y * 6;
  const headRotate =
    mood === 'password'
      ? -2
      : mood === 'peek'
        ? 4
        : mood === 'email' || mood === 'name'
          ? 2
          : pointer.x * 7;

  const eyeX =
    mood === 'email' || mood === 'name'
      ? pointer.x * 3
      : mood === 'password'
        ? 0
        : mood === 'peek'
          ? 2
          : pointer.x * 7;
  const eyeY =
    mood === 'email' || mood === 'name'
      ? 5
      : mood === 'password'
        ? 0
        : mood === 'peek'
          ? 2
          : pointer.y * 5;

  const bodyX = pointer.x * 3.5;
  const bodyY = pointer.y * 2.5;

  const visorColor =
    mood === 'error'
      ? '#FB7185'
      : mood === 'success'
        ? '#34D399'
        : mood === 'peek'
          ? '#FBBF24'
          : '#38BDF8';

  const leftArmTransform =
    mood === 'password'
      ? 'translate(18px, -62px) rotate(24deg)'
      : mood === 'peek'
        ? 'translate(16px, -58px) rotate(20deg)'
        : mood === 'success' || wavePulse
          ? 'translate(-6px, -36px) rotate(-28deg)'
          : mood === 'error'
            ? 'translate(-6px, 4px) rotate(-10deg)'
            : `translate(${pointer.x * 3}px, ${pointer.y * 3}px) rotate(${pointer.x * 4}deg)`;

  const rightArmTransform =
    mood === 'password'
      ? 'translate(-18px, -62px) rotate(-24deg)'
      : mood === 'peek'
        ? 'translate(-8px, -16px) rotate(-8deg)'
        : mood === 'success' || wavePulse
          ? 'translate(8px, -44px) rotate(34deg)'
          : mood === 'error'
            ? 'translate(6px, 4px) rotate(10deg)'
            : `translate(${pointer.x * 3}px, ${pointer.y * 3}px) rotate(${pointer.x * 4}deg)`;

  return (
    <div className="flex flex-col items-center justify-between h-full select-none">
      <style>{`
        @keyframes neptuneFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes neptuneShake {
          0%, 100% { transform: translateX(0px); }
          20% { transform: translateX(-8px) rotate(-2deg); }
          40% { transform: translateX(8px) rotate(2deg); }
          60% { transform: translateX(-6px) rotate(-1.5deg); }
          80% { transform: translateX(6px) rotate(1.5deg); }
        }
        @keyframes neptuneScan {
          0% { transform: translateX(-34px); opacity: 0.25; }
          50% { transform: translateX(34px); opacity: 0.95; }
          100% { transform: translateX(-34px); opacity: 0.25; }
        }
      `}</style>

      <div className="w-full flex items-center justify-between text-xs text-slate-400">
        <span className="inline-flex items-center gap-2 font-mono uppercase tracking-wider text-slate-300">
          <span
            className="w-2 h-2 rounded-full transition-colors duration-300"
            style={{ backgroundColor: visorColor }}
          />
          Neptune Sentinel
        </span>
        <span className="font-mono text-[11px] text-slate-500">
          Click robot to greet
        </span>
      </div>

      <button
        type="button"
        onClick={() => {
          setWavePulse(true);
          window.setTimeout(() => setWavePulse(false), 900);
        }}
        aria-label="Interactive Neptune robot character"
        className="my-4 focus:outline-none cursor-pointer group"
      >
        <div
          style={{
            animation:
              mood === 'error'
                ? 'neptuneShake 0.45s ease-in-out'
                : 'neptuneFloat 4s ease-in-out infinite',
          }}
        >
          <svg
            viewBox="0 0 260 250"
            className="w-60 h-60 sm:w-64 sm:h-64 overflow-visible drop-shadow-[0_18px_30px_rgba(15,23,42,0.55)]"
          >
            <defs>
              <linearGradient id="neptuneShell" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#F8FAFC" />
                <stop offset="100%" stopColor="#CBD5E1" />
              </linearGradient>
              <linearGradient id="neptuneDark" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#1E293B" />
                <stop offset="100%" stopColor="#020617" />
              </linearGradient>
              <radialGradient id="neptuneGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={visorColor} stopOpacity="0.35" />
                <stop offset="100%" stopColor={visorColor} stopOpacity="0" />
              </radialGradient>
            </defs>

            <ellipse
              cx="130"
              cy="232"
              rx="56"
              ry="9"
              fill="#020617"
              opacity="0.45"
            />
            <circle cx="130" cy="150" r="68" fill="url(#neptuneGlow)" />

            <g
              style={{
                transform: `translate(${bodyX}px, ${bodyY}px)`,
                transition: 'transform 160ms ease-out',
              }}
            >
              <rect x="116" y="116" width="28" height="16" rx="6" fill="#475569" />
              <rect
                x="78"
                y="128"
                width="104"
                height="80"
                rx="28"
                fill="url(#neptuneShell)"
                stroke="#94A3B8"
                strokeWidth="2"
              />
              <rect
                x="96"
                y="146"
                width="68"
                height="44"
                rx="14"
                fill="url(#neptuneDark)"
              />
              <circle
                cx="130"
                cy="168"
                r="13"
                fill="none"
                stroke={visorColor}
                strokeWidth="2.5"
                opacity="0.9"
              />
              <circle cx="130" cy="168" r="5.5" fill={visorColor} />
              <path
                d="M106 168 H113 M147 168 H154"
                stroke="#475569"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            </g>

            <g
              style={{
                transformOrigin: '130px 90px',
                transform: `translate(${headX}px, ${headY}px) rotate(${headRotate}deg)`,
                transition: 'transform 130ms ease-out',
              }}
            >
              <line
                x1="130"
                y1="20"
                x2="130"
                y2="38"
                stroke="#94A3B8"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <circle
                cx="130"
                cy="16"
                r="7"
                fill={visorColor}
                stroke="#0F172A"
                strokeWidth="2"
              />
              <rect x="52" y="64" width="14" height="36" rx="7" fill="#475569" />
              <rect x="194" y="64" width="14" height="36" rx="7" fill="#475569" />
              <rect
                x="62"
                y="36"
                width="136"
                height="88"
                rx="34"
                fill="url(#neptuneShell)"
                stroke="#94A3B8"
                strokeWidth="2"
              />
              <rect
                x="76"
                y="50"
                width="108"
                height="58"
                rx="22"
                fill="url(#neptuneDark)"
                stroke="#334155"
                strokeWidth="2"
              />

              <g
                style={{
                  transform: `translate(${eyeX}px, ${eyeY}px)`,
                  transition: 'transform 90ms ease-out',
                }}
              >
                {mood === 'verifying' ? (
                  <rect
                    x="124"
                    y="62"
                    width="12"
                    height="32"
                    rx="6"
                    fill={visorColor}
                    style={{ animation: 'neptuneScan 0.9s ease-in-out infinite' }}
                  />
                ) : mood === 'error' ? (
                  <>
                    <path
                      d="M98 72 L112 86 M112 72 L98 86"
                      stroke={visorColor}
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <path
                      d="M148 72 L162 86 M162 72 L148 86"
                      stroke={visorColor}
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </>
                ) : mood === 'success' || wavePulse ? (
                  <>
                    <path
                      d="M95 82 Q105 68 115 82"
                      fill="none"
                      stroke={visorColor}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M145 82 Q155 68 165 82"
                      fill="none"
                      stroke={visorColor}
                      strokeWidth="4.5"
                      strokeLinecap="round"
                    />
                  </>
                ) : isBlinking ? (
                  <>
                    <line
                      x1="96"
                      y1="79"
                      x2="114"
                      y2="79"
                      stroke={visorColor}
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                    <line
                      x1="146"
                      y1="79"
                      x2="164"
                      y2="79"
                      stroke={visorColor}
                      strokeWidth="4"
                      strokeLinecap="round"
                    />
                  </>
                ) : (
                  <>
                    <rect
                      x="96"
                      y="67"
                      width="18"
                      height="24"
                      rx="9"
                      fill={visorColor}
                    />
                    <circle cx="102" cy="74" r="3" fill="#FFFFFF" opacity="0.85" />
                    <rect
                      x="146"
                      y="67"
                      width="18"
                      height="24"
                      rx="9"
                      fill={visorColor}
                    />
                    <circle cx="152" cy="74" r="3" fill="#FFFFFF" opacity="0.85" />
                  </>
                )}
              </g>
            </g>

            <g
              style={{
                transformOrigin: '72px 150px',
                transform: leftArmTransform,
                transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <rect
                x="44"
                y="138"
                width="26"
                height="48"
                rx="13"
                fill="url(#neptuneShell)"
                stroke="#94A3B8"
                strokeWidth="2"
              />
              <circle
                cx="57"
                cy="144"
                r="14"
                fill="#E2E8F0"
                stroke="#64748B"
                strokeWidth="2"
              />
            </g>

            <g
              style={{
                transformOrigin: '188px 150px',
                transform: rightArmTransform,
                transition: 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
              }}
            >
              <rect
                x="190"
                y="138"
                width="26"
                height="48"
                rx="13"
                fill="url(#neptuneShell)"
                stroke="#94A3B8"
                strokeWidth="2"
              />
              <circle
                cx="203"
                cy="144"
                r="14"
                fill="#E2E8F0"
                stroke="#64748B"
                strokeWidth="2"
              />
            </g>
          </svg>
        </div>
      </button>

      <div className="w-full px-3.5 py-2.5 rounded-lg bg-slate-900/90 border border-slate-800 text-center">
        <p className="text-xs font-medium text-slate-200">
          {wavePulse
            ? 'Hello! Neptune Sentinel online and ready.'
            : STATUS_LABELS[mood]}
        </p>
      </div>
    </div>
  );
}