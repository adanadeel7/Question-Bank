/**
 * Reusable Reviseify brand mark & wordmark placeholder.
 * Replace the inner placeholder element in BrandMark once your custom SVG/image logo is ready.
 */
export function BrandMark({
  size = "md",
  className = "",
}: {
  size?: "sm" | "md";
  className?: string;
}) {
  const dims = size === "sm" ? "h-8 w-8 text-sm" : "h-[34px] w-[34px] text-[15px]";
  return (
    <div
      aria-hidden="true"
      title="Reviseify logo placeholder"
      className={`grid place-items-center rounded-lg border border-dashed border-line bg-ink font-display font-bold text-paper ${dims} ${className}`}
    >
      R
    </div>
  );
}

export function BrandLogo({
  size = "sm",
  showWordmark = true,
}: {
  size?: "sm" | "md";
  showWordmark?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <BrandMark size={size} />
      {showWordmark && (
        <span className="font-display text-[17px] font-semibold tracking-[-0.01em]">
          Reviseify
        </span>
      )}
    </span>
  );
}
