"use client";

import { useTranslations } from "next-intl";

import createGlobe from "cobe";
import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

type CobeGlobeInstance = ReturnType<typeof createGlobe>;

export function KubifoGlobe() {
  const tAudit4 = useTranslations("FinalI18nAudit4");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const pointerStartRef = useRef<number | null>(null);
  const pointerMovementRef = useRef(0);
  const dragStartMovementRef = useRef(0);

  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const containerElement = containerRef.current;
    const canvasElement = canvasRef.current;

    if (!containerElement || !canvasElement) {
      return;
    }

    let globe: CobeGlobeInstance | null = null;
    let isCancelled = false;
    let isFirstFrame = true;

    let globeWidth = Math.max(
      containerElement.getBoundingClientRect().width,
      1
    );

    const devicePixelRatio = Math.min(
      window.devicePixelRatio || 1,
      2
    );

    const reducedMotionMediaQuery = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const resizeObserver = new ResizeObserver((entries) => {
      const firstEntry = entries[0];

      if (!firstEntry) {
        return;
      }

      globeWidth = Math.max(firstEntry.contentRect.width, 1);
    });

    resizeObserver.observe(containerElement);

    try {
      let phi = 2.7;

      globe = createGlobe(canvasElement, {
        devicePixelRatio,
        width: globeWidth * devicePixelRatio,
        height: globeWidth * devicePixelRatio,

        phi,
        theta: 0.18,
        dark: 1,
        diffuse: 1.15,
        scale: 1,

        mapSamples: 16000,
        mapBrightness: 6,

        baseColor: [0.14, 0.22, 0.34],
        markerColor: [0.85, 0.41, 0.36],
        glowColor: [0.27, 0.18, 0.49],

        offset: [0, 0],

        markers: [
          {
            // Siegburg
            location: [50.8, 7.21],
            size: 0.08,
          },
        ],

        onRender: (state) => {
          if (
            !reducedMotionMediaQuery.matches &&
            pointerStartRef.current === null
          ) {
            phi += 0.0025;
          }

          state.phi = phi + pointerMovementRef.current;
          state.width = globeWidth * devicePixelRatio;
          state.height = globeWidth * devicePixelRatio;

          if (isFirstFrame) {
            isFirstFrame = false;

            window.requestAnimationFrame(() => {
              if (!isCancelled) {
                setIsReady(true);
              }
            });
          }
        },
      });
   } catch (error) {
  console.error("[Kubifo Globe oluşturulamadı]", error);

  window.requestAnimationFrame(() => {
    if (!isCancelled) {
      setHasError(true);
    }
  });
}

    return () => {
      isCancelled = true;
      resizeObserver.disconnect();
      globe?.destroy();
    };
  }, []);

  function handlePointerDown(
    event: ReactPointerEvent<HTMLCanvasElement>
  ) {
    pointerStartRef.current = event.clientX;
    dragStartMovementRef.current = pointerMovementRef.current;

    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePointerMove(
    event: ReactPointerEvent<HTMLCanvasElement>
  ) {
    if (pointerStartRef.current === null) {
      return;
    }

    const movement = event.clientX - pointerStartRef.current;

    pointerMovementRef.current =
      dragStartMovementRef.current + movement / 160;
  }

  function handlePointerEnd(
    event: ReactPointerEvent<HTMLCanvasElement>
  ) {
    pointerStartRef.current = null;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  return (
    <div className="relative mx-auto w-full max-w-[430px]">
      <div
        ref={containerRef}
        className="relative aspect-square w-full"
      >
        <div
          aria-hidden="true"
          className="absolute inset-[12%] rounded-full bg-violet-500/20 blur-3xl"
        />

        {hasError ? (
          <div className="absolute inset-[12%] grid place-items-center rounded-full border border-white/15 bg-white/5">
            <div className="text-center">
              <p className="text-6xl" aria-hidden="true">
                🌍
              </p>

              <p className="mt-3 text-sm font-bold text-white/60">
                KUBIFO · SIEGBURG
              </p>
            </div>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            aria-label={tAudit4("globe.ariaLabel")}
            role="img"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            className="relative z-10 h-full w-full cursor-grab touch-none transition-opacity duration-700 active:cursor-grabbing"
            style={{
              opacity: isReady ? 1 : 0,
              contain: "layout paint size",
            }}
          />
        )}

        {!isReady && !hasError && (
          <div className="absolute inset-0 grid place-items-center">
            <div className="h-10 w-10 animate-spin rounded-full border-2 border-white/20 border-t-white/70 motion-reduce:animate-none" />
          </div>
        )}
      </div>

      <div className="absolute bottom-5 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-slate-950/45 px-4 py-2 text-xs font-black tracking-[0.14em] text-white/70 backdrop-blur">
        KUBIFO · SIEGBURG
      </div>

      <p className="mt-1 text-center text-xs text-white/40">
        {tAudit4("globe.dragHint")}
      </p>
    </div>
  );
}