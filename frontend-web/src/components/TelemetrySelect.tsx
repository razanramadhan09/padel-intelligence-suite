"use client";

import {
  Children,
  Fragment,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { useLanguage } from "@/components/LanguageProvider";

interface TelemetrySelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  surface?: "canvas" | "card";
  children: ReactNode;
}

interface ParsedOption {
  value: string;
  label: string;
  disabled: boolean;
  group?: string;
}

interface PopoverPosition {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxListHeight: number;
}

function nodeToText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(nodeToText).join("");
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return nodeToText(node.props.children);
  }
  return "";
}

function parseOptions(children: ReactNode, groupLabel?: string): ParsedOption[] {
  const result: ParsedOption[] = [];

  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;

    const el = child as ReactElement<{
      children?: ReactNode;
      value?: string | number;
      disabled?: boolean;
      label?: string;
    }>;

    if (el.type === Fragment) {
      result.push(...parseOptions(el.props.children, groupLabel));
      return;
    }

    if (el.type === "optgroup") {
      result.push(...parseOptions(el.props.children, el.props.label));
      return;
    }

    if (el.type === "option") {
      const label = nodeToText(el.props.children).replace(/\s+/g, " ").trim();
      const rawValue = el.props.value !== undefined ? String(el.props.value) : label;
      result.push({
        value: rawValue,
        label,
        disabled: Boolean(el.props.disabled),
        group: groupLabel,
      });
    }
  });

  return result;
}

function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function TelemetrySelect({
  surface = "canvas",
  className = "",
  disabled = false,
  id,
  name,
  value,
  defaultValue,
  onChange,
  children,
  "aria-label": ariaLabel,
  "aria-labelledby": ariaLabelledBy,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: TelemetrySelectProps) {
  const { t } = useLanguage();
  const generatedId = useId();
  const controlId = id ?? `telemetry-select-${generatedId}`;
  const listboxId = `${controlId}-listbox`;

  const options = useMemo(() => parseOptions(children), [children]);
  const [uncontrolledValue, setUncontrolledValue] = useState<string>(() =>
    defaultValue !== undefined ? String(defaultValue) : options[0]?.value ?? "",
  );

  const selectedValue = value !== undefined ? String(value) : uncontrolledValue;
  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === selectedValue) ?? options[0] ?? null,
    [options, selectedValue],
  );

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [position, setPosition] = useState<PopoverPosition | null>(null);

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const showSearch = options.length >= 8;

  const filteredOptions = useMemo(() => {
    const q = normalizeSearchText(query);
    if (!q) return options;
    return options.filter((opt) => normalizeSearchText(opt.label).includes(q));
  }, [options, query]);

  const computePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const vv = window.visualViewport;
    const viewportW = vv?.width ?? window.innerWidth;
    const viewportH = vv?.height ?? window.innerHeight;
    const vvOffsetTop = vv?.offsetTop ?? 0;
    const vvOffsetLeft = vv?.offsetLeft ?? 0;
    const margin = 8;
    const gap = 6;
    const searchChrome = showSearch ? (viewportW < 640 ? 56 : 48) : 0;

    const visibleTop = vvOffsetTop + margin;
    const visibleBottom = vvOffsetTop + viewportH - margin;
    const visibleLeft = vvOffsetLeft + margin;
    const visibleRight = vvOffsetLeft + viewportW - margin;

    const width = Math.min(Math.max(rect.width, 220), viewportW - margin * 2);
    const left = Math.max(visibleLeft, Math.min(rect.left, visibleRight - width));

    const spaceBelow = Math.max(0, visibleBottom - rect.bottom - gap);
    const spaceAbove = Math.max(0, rect.top - visibleTop - gap);
    const openUpward = spaceBelow < 216 && spaceAbove > spaceBelow;

    let nextPosition: PopoverPosition;
    if (openUpward) {
      const anchorBottomY = Math.min(rect.top - gap, visibleBottom);
      const maxListHeight = Math.min(
        240,
        Math.max(120, anchorBottomY - visibleTop - searchChrome),
      );
      nextPosition = {
        left,
        width,
        bottom: Math.max(margin, window.innerHeight - anchorBottomY),
        maxListHeight,
      };
    } else {
      const top = Math.max(visibleTop, rect.bottom + gap);
      const maxListHeight = Math.min(
        240,
        Math.max(120, visibleBottom - top - searchChrome),
      );
      nextPosition = {
        left,
        width,
        top,
        maxListHeight,
      };
    }

    setPosition((prev) => {
      if (
        prev &&
        prev.left === nextPosition.left &&
        prev.width === nextPosition.width &&
        prev.top === nextPosition.top &&
        prev.bottom === nextPosition.bottom &&
        prev.maxListHeight === nextPosition.maxListHeight
      ) {
        return prev;
      }
      return nextPosition;
    });
  }, [showSearch]);

  const closePopover = useCallback((restoreFocus: boolean) => {
    setOpen(false);
    setQuery("");
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  const openPopover = useCallback(() => {
    if (disabled || options.length === 0) return;
    computePosition();
    setQuery("");
    const currentIdx = options.findIndex(
      (opt) => opt.value === selectedValue && !opt.disabled,
    );
    const firstEnabled = options.findIndex((opt) => !opt.disabled);
    setActiveIndex(currentIdx >= 0 ? currentIdx : firstEnabled);
    setOpen(true);
  }, [disabled, options, computePosition, selectedValue]);

  const selectOption = useCallback(
    (opt: ParsedOption) => {
      if (opt.disabled) return;
      if (value === undefined) {
        setUncontrolledValue(opt.value);
      }
      if (onChange) {
        const syntheticEvent = {
          target: { value: opt.value, name: name ?? "" },
          currentTarget: { value: opt.value, name: name ?? "" },
        } as ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      closePopover(true);
    },
    [value, onChange, name, closePopover],
  );

  useLayoutEffect(() => {
    if (!open) return;
    computePosition();
  }, [open, computePosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (
        triggerRef.current?.contains(target) ||
        popoverRef.current?.contains(target)
      ) {
        return;
      }
      closePopover(false);
    };

    let rafId: number | null = null;
    const handleViewportUpdate = (event?: Event) => {
      if (
        event?.target instanceof Node &&
        popoverRef.current?.contains(event.target)
      ) {
        return;
      }
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        computePosition();
      });
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePopover(true);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    window.addEventListener("resize", handleViewportUpdate, { passive: true });
    window.addEventListener("scroll", handleViewportUpdate, {
      capture: true,
      passive: true,
    });
    window.visualViewport?.addEventListener("resize", handleViewportUpdate);
    window.visualViewport?.addEventListener("scroll", handleViewportUpdate);
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      window.removeEventListener("resize", handleViewportUpdate);
      window.removeEventListener("scroll", handleViewportUpdate, true);
      window.visualViewport?.removeEventListener("resize", handleViewportUpdate);
      window.visualViewport?.removeEventListener("scroll", handleViewportUpdate);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, closePopover, computePosition]);

  useEffect(() => {
    if (!open) return;
    if (showSearch) {
      const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
      if (!isCoarsePointer) {
        searchInputRef.current?.focus();
      }
    }
  }, [open, showSearch]);

  useEffect(() => {
    if (!open) return;
    setActiveIndex((prev) => {
      if (prev >= 0 && prev < filteredOptions.length && !filteredOptions[prev].disabled) {
        return prev;
      }
      return filteredOptions.findIndex((opt) => !opt.disabled);
    });
  }, [open, filteredOptions]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    const node = listRef.current?.querySelector<HTMLElement>(
      `[data-opt-index="${activeIndex}"]`,
    );
    node?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  const moveActive = (direction: 1 | -1) => {
    if (filteredOptions.length === 0) return;
    let next = activeIndex;
    for (let step = 0; step < filteredOptions.length; step++) {
      next = (next + direction + filteredOptions.length) % filteredOptions.length;
      if (!filteredOptions[next].disabled) {
        setActiveIndex(next);
        return;
      }
    }
  };

  const handleNavigationKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      return;
    }

    if (!open) {
      if (
        event.key === "ArrowDown" ||
        event.key === "ArrowUp" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        openPopover();
      }
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      const first = filteredOptions.findIndex((o) => !o.disabled);
      if (first >= 0) setActiveIndex(first);
    } else if (event.key === "End") {
      event.preventDefault();
      for (let i = filteredOptions.length - 1; i >= 0; i--) {
        if (!filteredOptions[i].disabled) {
          setActiveIndex(i);
          break;
        }
      }
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = filteredOptions[activeIndex];
      if (target && !target.disabled) {
        selectOption(target);
      }
    } else if (event.key === "Tab") {
      closePopover(false);
    }
  };

  const bgClass = surface === "card" ? "bg-surface" : "bg-canvas";

  return (
    <div className="group relative w-full min-w-0">
      <button
        ref={triggerRef}
        id={controlId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        disabled={disabled}
        onClick={() => (open ? closePopover(false) : openPopover())}
        onKeyDown={handleNavigationKeyDown}
        className={`flex min-h-[44px] w-full min-w-0 items-center rounded-md border ${bgClass} py-2 pl-3.5 pr-10 text-left text-sm leading-snug text-ink transition-colors duration-150 enabled:active:bg-surface-elevated disabled:cursor-not-allowed disabled:opacity-50 ${
          ariaInvalid
            ? "border-error"
            : open
              ? "border-court"
              : "border-control enabled:hover:border-ink"
        } ${className}`}
      >
        <span className="min-w-0 flex-1 truncate">
          {selectedOption?.label ?? ""}
        </span>
      </button>

      <ChevronDown
        aria-hidden="true"
        className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 transition-transform duration-150 ${
          open ? "rotate-180 text-court-bright" : ""
        } ${
          disabled
            ? "text-ink-muted/50"
            : open
              ? ""
              : "text-ink-muted group-hover:text-ink"
        }`}
      />

      {open &&
        position &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={popoverRef}
            data-lenis-prevent
            style={{
              position: "fixed",
              left: `${position.left}px`,
              width: `${position.width}px`,
              top: position.top !== undefined ? `${position.top}px` : undefined,
              bottom:
                position.bottom !== undefined ? `${position.bottom}px` : undefined,
            }}
            className="z-50 overflow-hidden rounded-md border border-control bg-surface"
          >
            {showSearch && (
              <div className="group/search flex items-center gap-2 border-b border-hairline bg-canvas px-3 py-1 transition-colors duration-150 focus-within:border-b-ink focus-within:bg-surface-elevated/35">
                <Search
                  className="h-3.5 w-3.5 shrink-0 text-ink-muted transition-colors duration-150 group-focus-within/search:text-ink"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="text"
                  inputMode="search"
                  enterKeyHint="search"
                  autoCapitalize="none"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setActiveIndex(-1);
                  }}
                  onKeyDown={handleNavigationKeyDown}
                  placeholder={t.common.searchPlaceholder}
                  aria-label={t.common.searchPlaceholder}
                  autoComplete="off"
                  spellCheck={false}
                  className="min-h-[44px] min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-muted outline-none focus:outline-none focus-visible:outline-none sm:min-h-[36px] sm:text-xs"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setActiveIndex(-1);
                      searchInputRef.current?.focus();
                    }}
                    aria-label={t.common.clearSearch}
                    className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-sm text-ink-muted transition-colors duration-150 hover:bg-surface-elevated hover:text-ink active:bg-hairline sm:min-h-[36px] sm:min-w-[36px]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            <div
              ref={listRef}
              id={listboxId}
              role="listbox"
              aria-labelledby={controlId}
              style={{ maxHeight: `${position.maxListHeight}px` }}
              className="overflow-y-auto overscroll-contain py-1"
            >
              {filteredOptions.length === 0 ? (
                <p className="px-3.5 py-3 text-xs text-ink-muted">
                  {t.common.noOptionsFound}
                </p>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === selectedValue;
                  const isActive = idx === activeIndex;
                  const prevGroup = idx > 0 ? filteredOptions[idx - 1].group : undefined;
                  const showGroupHeader = Boolean(opt.group && opt.group !== prevGroup);

                  return (
                    <Fragment key={`${opt.group ?? "default"}-${opt.value}-${idx}`}>
                      {showGroupHeader && (
                        <div
                          role="presentation"
                          className="border-t border-hairline bg-canvas/50 px-3.5 py-1.5 font-mono text-[0.6875rem] font-medium uppercase tracking-wider text-ink-muted first:border-t-0"
                        >
                          {opt.group}
                        </div>
                      )}
                      <button
                        type="button"
                        role="option"
                        data-opt-index={idx}
                        aria-selected={isSelected}
                        aria-disabled={opt.disabled || undefined}
                        disabled={opt.disabled}
                        onMouseEnter={() => {
                          if (!opt.disabled) setActiveIndex(idx);
                        }}
                        onClick={() => selectOption(opt)}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 px-3.5 py-2 text-left text-xs leading-snug transition-colors duration-150 enabled:active:bg-surface-elevated sm:min-h-[36px] ${
                          opt.disabled
                            ? "cursor-not-allowed text-ink-muted opacity-75"
                            : isSelected
                              ? "bg-surface-elevated font-semibold text-ink"
                              : isActive
                                ? "bg-surface-elevated/70 text-ink"
                                : "text-ink hover:bg-surface-elevated/70"
                        }`}
                      >
                        <span className="min-w-0 flex-1 break-words">
                          {opt.label}
                        </span>
                        {isSelected && (
                          <Check
                            className="h-3.5 w-3.5 shrink-0 text-court-bright"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    </Fragment>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
