"use client";

import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

type StudentActionsMenuProps = {
  label: string;
  children: ReactNode;
};

type MenuPosition = {
  left: number;
  top: number;
  width: number;
};

const MENU_WIDTH = 256;
const VIEWPORT_GAP = 16;
const MENU_GAP = 8;

export default function StudentActionsMenu({
  label,
  children,
}: StudentActionsMenuProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] =
    useState<MenuPosition | null>(null);

  const updatePosition = useCallback(() => {
    const button = buttonRef.current;

    if (!button) {
      return;
    }

    const buttonRect = button.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const width = Math.min(
      MENU_WIDTH,
      Math.max(0, viewportWidth - VIEWPORT_GAP * 2)
    );
    const maximumLeft = Math.max(
      VIEWPORT_GAP,
      viewportWidth - width - VIEWPORT_GAP
    );
    const left = Math.min(
      Math.max(buttonRect.right - width, VIEWPORT_GAP),
      maximumLeft
    );
    const menuHeight = menuRef.current?.offsetHeight ?? 0;
    const positionAbove =
      buttonRect.top - MENU_GAP - menuHeight;
    const positionBelow = buttonRect.bottom + MENU_GAP;
    const hasRoomBelow =
      positionBelow + menuHeight <=
      viewportHeight - VIEWPORT_GAP;
    const top =
      !hasRoomBelow && positionAbove >= VIEWPORT_GAP
        ? positionAbove
        : Math.min(
            positionBelow,
            Math.max(
              VIEWPORT_GAP,
              viewportHeight - menuHeight - VIEWPORT_GAP
            )
          );

    setPosition({ left, top, width });
  }, []);

  const closeMenu = useCallback((restoreFocus = false) => {
    setIsOpen(false);

    if (restoreFocus) {
      window.requestAnimationFrame(() => {
        buttonRef.current?.focus();
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) {
      return;
    }

    updatePosition();

    const firstInteractiveElement =
      menuRef.current?.querySelector<HTMLElement>(
        'a[href], button:not([disabled])'
      );

    firstInteractiveElement?.focus();
  }, [isOpen, updatePosition]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;

      if (!(target instanceof Node)) {
        return;
      }

      if (
        buttonRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }

      closeMenu();
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMenu(true);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      document.removeEventListener(
        "pointerdown",
        handlePointerDown
      );
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [closeMenu, isOpen, updatePosition]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => {
          if (isOpen) {
            closeMenu();
            return;
          }

          updatePosition();
          setIsOpen(true);
        }}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-700 shadow-sm transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#264253]/10 lg:w-auto"
      >
        <span>{label}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          fill="none"
          className={`h-4 w-4 shrink-0 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        >
          <path
            d="m5 7.5 5 5 5-5"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {isOpen && position &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            aria-label={label}
            style={{
              left: position.left,
              top: position.top,
              width: position.width,
              maxHeight:
                "calc(100dvh - " +
                `${VIEWPORT_GAP * 2}px)`,
            }}
            onClickCapture={(event) => {
              const target = event.target;

              if (
                target instanceof Element &&
                target.closest("a, button")
              ) {
                closeMenu();
              }
            }}
            className="fixed z-[100] overflow-y-auto rounded-2xl border border-slate-300 bg-white p-3 shadow-2xl ring-1 ring-slate-900/10"
          >
            {children}
          </div>,
          document.body
        )}
    </>
  );
}
