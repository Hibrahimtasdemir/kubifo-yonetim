const squares = [
  "left-[6%] top-[18%] h-5 w-5 [animation-delay:0ms]",
  "left-[16%] top-[62%] h-7 w-7 [animation-delay:700ms]",
  "left-[27%] top-[30%] h-4 w-4 [animation-delay:1400ms]",
  "left-[39%] top-[72%] h-5 w-5 [animation-delay:350ms]",
  "left-[51%] top-[16%] h-6 w-6 [animation-delay:1050ms]",
  "left-[63%] top-[58%] h-4 w-4 [animation-delay:1750ms]",
  "left-[75%] top-[26%] h-7 w-7 [animation-delay:500ms]",
  "left-[87%] top-[66%] h-5 w-5 [animation-delay:1250ms]",
  "left-[93%] top-[12%] h-4 w-4 [animation-delay:2000ms]",
];

export default function BlinkingSquaresBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        className="absolute inset-0 opacity-50"
        style={{
          backgroundImage:
            "linear-gradient(rgba(148, 163, 184, 0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, 0.12) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
          maskImage:
            "linear-gradient(to right, transparent, black 18%, black 82%, transparent)",
          WebkitMaskImage:
            "linear-gradient(to right, transparent, black 18%, black 82%, transparent)",
        }}
      />

      {squares.map((className) => (
        <span
          key={className}
          className={`absolute rounded-md border border-violet-300/35 bg-violet-200/25 animate-pulse motion-reduce:animate-none ${className}`}
        />
      ))}

      <div className="absolute inset-0 bg-gradient-to-b from-slate-50/20 via-slate-50/70 to-slate-50" />
    </div>
  );
}