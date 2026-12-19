import { useEffect, useState } from "react";

export interface LightboxImage {
  id: string;
  label: string;
  url: string;
  alt: string;
}

interface ImageLightboxProps {
  images: LightboxImage[];
  activeId: string;
  subtitle?: string;
  onSelectId?: (id: string) => void;
  onClose: () => void;
}

const MIN_ZOOM = 50;
const MAX_ZOOM = 300;
const ZOOM_STEP = 25;

export function ImageLightbox({
  images,
  activeId,
  subtitle,
  onSelectId,
  onClose,
}: ImageLightboxProps) {
  const [zoom, setZoom] = useState(100);
  const [prevActiveId, setPrevActiveId] = useState(activeId);
  const [fitMode, setFitMode] = useState<"width" | "contain">("width");

  if (prevActiveId !== activeId) {
    setPrevActiveId(activeId);
    setZoom(100);
  }

  const active = images.find((img) => img.id === activeId) ?? images[0];

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP));
      } else if (e.key === "-") {
        e.preventDefault();
        setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP));
      } else if (e.key === "0") {
        e.preventDefault();
        setZoom(100);
      }
    }
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [onClose]);

  if (!active) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${active.label} full screen view`}
      className="fixed inset-0 z-50 flex flex-col bg-black/92 text-white backdrop-blur-[2px]"
      onClick={onClose}
    >
      <header
        className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 bg-[#111318] px-4 py-2.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-3">
          {images.length > 1 && onSelectId ? (
            <div className="inline-flex overflow-hidden rounded-lg border border-white/20 bg-white/5">
              {images.map((img) => {
                const isActive = img.id === active.id;
                return (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => onSelectId(img.id)}
                    className="cursor-pointer border-r border-white/15 px-3 py-1.5 font-body text-xs font-semibold transition-colors last:border-r-0"
                    style={{
                      background: isActive ? "var(--color-cobalt)" : "transparent",
                      color: isActive ? "#ffffff" : "#cbd5e1",
                    }}
                  >
                    {img.label}
                  </button>
                );
              })}
            </div>
          ) : (
            <span className="font-display text-sm font-semibold">{active.label}</span>
          )}
          {subtitle && (
            <span className="text-xs text-white/65 [font-variant-numeric:tabular-nums]">
              {subtitle}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center overflow-hidden rounded-lg border border-white/20 bg-white/5">
            <button
              type="button"
              onClick={() => setFitMode((m) => (m === "width" ? "contain" : "width"))}
              className="cursor-pointer border-r border-white/15 px-2.5 py-1.5 text-xs font-medium text-white/85 hover:bg-white/10"
              title="Toggle between Fit Width (best for tall questions) and Fit Screen"
            >
              {fitMode === "width" ? "Fit screen" : "Fit width"}
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(MIN_ZOOM, z - ZOOM_STEP))}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Zoom out"
              className="cursor-pointer border-r border-white/15 px-2.5 py-1.5 text-sm font-semibold text-white hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => setZoom(100)}
              title="Reset zoom (0)"
              className="min-w-[52px] cursor-pointer border-r border-white/15 px-2 py-1.5 text-center text-xs font-semibold text-white/90 hover:bg-white/10 [font-variant-numeric:tabular-nums]"
            >
              {zoom}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(MAX_ZOOM, z + ZOOM_STEP))}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoom in"
              className="cursor-pointer px-2.5 py-1.5 text-sm font-semibold text-white hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close full screen"
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            <span>Close</span>
            <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-display text-[10px]">Esc</kbd>
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-auto p-4 sm:p-6">
        <div
          className="mx-auto flex min-h-full items-start justify-center"
          onClick={onClose}
        >
          <div
            className="rounded-lg bg-white p-2 shadow-2xl transition-all duration-150 sm:p-4"
            style={
              fitMode === "width"
                ? {
                    width: `${Math.round(1000 * (zoom / 100))}px`,
                    maxWidth: zoom <= 100 ? "100%" : "none",
                  }
                : { height: zoom === 100 ? "calc(100vh - 110px)" : "auto" }
            }
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={active.url}
              alt={active.alt}
              className="block select-none"
              style={
                fitMode === "contain" && zoom === 100
                  ? { maxHeight: "calc(100vh - 142px)", width: "auto", maxWidth: "100%", margin: "0 auto" }
                  : { width: "100%", height: "auto" }
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
