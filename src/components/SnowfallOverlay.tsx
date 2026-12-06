interface SnowfallOverlayProps {
  enabled: boolean;
}

const FLAKES = [
  { left: '4%', size: 4, duration: 15, delay: -2 },
  { left: '11%', size: 5, duration: 19, delay: -8 },
  { left: '19%', size: 3, duration: 14, delay: -5 },
  { left: '27%', size: 6, duration: 22, delay: -12 },
  { left: '36%', size: 4, duration: 17, delay: -1 },
  { left: '45%', size: 5, duration: 20, delay: -9 },
  { left: '53%', size: 3, duration: 13, delay: -6 },
  { left: '62%', size: 5, duration: 18, delay: -14 },
  { left: '70%', size: 4, duration: 16, delay: -3 },
  { left: '79%', size: 6, duration: 23, delay: -11 },
  { left: '87%', size: 4, duration: 15, delay: -7 },
  { left: '94%', size: 5, duration: 21, delay: -4 },
];

export function SnowfallOverlay({ enabled }: SnowfallOverlayProps) {
  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-20 overflow-hidden"
    >
      {FLAKES.map((flake, idx) => (
        <span
          key={idx}
          className="snowflake-drift absolute top-0 rounded-full"
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            backgroundColor: 'var(--snow-color)',
            animationDuration: `${flake.duration}s`,
            animationDelay: `${flake.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
