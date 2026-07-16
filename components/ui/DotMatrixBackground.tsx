export default function DotMatrixBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        className="absolute inset-0 opacity-60"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(148, 163, 184, 0.32) 1.2px, transparent 1.2px)",
          backgroundSize: "26px 26px",
          WebkitMaskImage:
            "linear-gradient(to bottom, black 20%, rgba(0, 0, 0, 0.65) 60%, transparent 100%)",
          maskImage:
            "linear-gradient(to bottom, black 20%, rgba(0, 0, 0, 0.65) 60%, transparent 100%)",
        }}
      />

      <div className="absolute -left-24 top-1/4 h-80 w-80 animate-pulse rounded-full bg-violet-500/20 blur-3xl motion-reduce:animate-none" />

      <div className="absolute -right-24 top-10 h-96 w-96 animate-pulse rounded-full bg-[#D9695D]/20 blur-3xl [animation-delay:1.5s] motion-reduce:animate-none" />

      <div className="absolute bottom-[-10rem] left-1/3 h-96 w-96 animate-pulse rounded-full bg-sky-500/15 blur-3xl [animation-delay:3s] motion-reduce:animate-none" />

      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-slate-950/10 to-slate-950/50" />
    </div>
  );
}