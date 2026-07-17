"use client";

import Link from "next/link";
import {
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";

type HoverDirection = "top" | "right" | "bottom" | "left";

type DirectionHoverLinkProps = {
  href: string;
  children: ReactNode;
  className?: string;
};

function getPointerDirection(
  event: MouseEvent<HTMLAnchorElement>
): HoverDirection {
  const rect = event.currentTarget.getBoundingClientRect();

  const pointerX = event.clientX - rect.left;
  const pointerY = event.clientY - rect.top;

  const distances: Array<{
    direction: HoverDirection;
    distance: number;
  }> = [
    {
      direction: "top",
      distance: pointerY,
    },
    {
      direction: "right",
      distance: rect.width - pointerX,
    },
    {
      direction: "bottom",
      distance: rect.height - pointerY,
    },
    {
      direction: "left",
      distance: pointerX,
    },
  ];

  distances.sort((first, second) => first.distance - second.distance);

  return distances[0]?.direction ?? "left";
}

function getHiddenTransform(direction: HoverDirection) {
  switch (direction) {
    case "top":
      return "translate-x-0 -translate-y-full";

    case "right":
      return "translate-x-full translate-y-0";

    case "bottom":
      return "translate-x-0 translate-y-full";

    case "left":
    default:
      return "-translate-x-full translate-y-0";
  }
}

export default function DirectionHoverLink({
  href,
  children,
  className = "",
}: DirectionHoverLinkProps) {
  const [direction, setDirection] =
    useState<HoverDirection>("left");

  const [isActive, setIsActive] = useState(false);

  function handleMouseEnter(
    event: MouseEvent<HTMLAnchorElement>
  ) {
    setDirection(getPointerDirection(event));
    setIsActive(true);
  }

  function handleMouseLeave(
    event: MouseEvent<HTMLAnchorElement>
  ) {
    setDirection(getPointerDirection(event));
    setIsActive(false);
  }

  const overlayTransform = isActive
    ? "translate-x-0 translate-y-0"
    : getHiddenTransform(direction);

  return (
    <Link
      href={href}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={() => {
        setDirection("left");
        setIsActive(true);
      }}
      onBlur={() => {
        setIsActive(false);
      }}
      className={`relative mt-7 inline-flex overflow-hidden rounded-xl border border-white/80 bg-white/90 px-4 py-3 text-sm font-black shadow-sm outline-none transition hover:shadow-md focus-visible:ring-2 focus-visible:ring-slate-900/40 focus-visible:ring-offset-2 motion-reduce:transform-none ${className}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-0 bg-slate-900 transition-transform duration-300 ease-out motion-reduce:transition-none ${overlayTransform}`}
      />

      <span
        className={`relative z-10 flex items-center gap-2 transition-colors duration-300 motion-reduce:transition-none ${
          isActive ? "text-white" : "text-slate-800"
        }`}
      >
        <span>{children}</span>

        <span
          aria-hidden="true"
          className={`inline-block transition-transform duration-300 motion-reduce:transition-none ${
            isActive ? "translate-x-1" : "translate-x-0"
          }`}
        >
          →
        </span>
      </span>
    </Link>
  );
}