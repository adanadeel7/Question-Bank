import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";

interface AuthLayoutProps {
  stepLabel?: string;
  heading: string;
  subheading: string;
  children: ReactNode;
  footNote: string;
  asideHeading: string;
  asideBlurb: string;
  asideContent?: ReactNode;
}

export function AuthLayout({
  stepLabel,
  heading,
  subheading,
  children,
  footNote,
  asideHeading,
  asideBlurb,
  asideContent,
}: AuthLayoutProps) {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen bg-paper font-body text-ink">
      <div className="grid min-h-screen grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] max-[940px]:grid-cols-1">
        <div className="flex min-h-screen flex-col bg-surface px-12 pb-10 pt-8 max-[600px]:px-5 max-[600px]:pb-8 max-[600px]:pt-6">
          <div className="mb-auto flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Link to="/" className="flex items-center gap-2.5 text-ink hover:no-underline">
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-ink font-display text-sm font-bold text-paper">
                  Q
                </div>
                <span className="font-display text-[17px] font-semibold tracking-[-0.01em]">
                  Questionbank
                </span>
              </Link>
              {stepLabel && (
                <span className="rounded-md border border-line bg-paper px-2 py-0.5 text-xs font-medium text-graphite">
                  {stepLabel}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                title={resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
                className="cursor-pointer rounded-lg border border-line bg-transparent px-2.5 py-1.5 text-xs font-medium text-graphite transition-colors hover:border-graphite hover:text-ink"
              >
                {resolvedTheme === "dark" ? "Light" : "Dark"}
              </button>
              <Link
                to="/"
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-graphite transition-colors hover:bg-tint hover:text-ink hover:no-underline"
              >
                Home
              </Link>
            </div>
          </div>

          <div className="mx-auto w-full max-w-[440px] py-10">
            <h1 className="mb-2 font-display text-[32px] font-semibold leading-[1.14] tracking-[-0.02em] max-[600px]:text-[26px]">
              {heading}
            </h1>
            <p className="mb-7 text-[15px] leading-[1.55] text-graphite">{subheading}</p>

            {children}
          </div>

          <p className="mx-auto mt-auto w-full max-w-[440px] text-xs leading-[1.55] text-graphite">
            {footNote}
          </p>
        </div>

        <aside className="flex flex-col justify-between gap-8 border-l border-line bg-paper px-12 pb-10 pt-10 max-[940px]:border-l-0 max-[940px]:border-t max-[600px]:px-5">
          <div className="mx-auto w-full max-w-[420px] pt-6 max-[940px]:pt-0">
            <div className="mb-6">
              <h2 className="mb-1.5 font-display text-lg font-semibold tracking-[-0.01em]">
                {asideHeading}
              </h2>
              <p className="text-sm leading-[1.55] text-graphite">{asideBlurb}</p>
            </div>

            {asideContent}
          </div>

          <p className="mx-auto w-full max-w-[420px] border-t border-line pt-5 text-xs leading-[1.55] text-graphite">
            Past-paper questions and marking schemes are the copyright of Cambridge Assessment
            International Education. Questionbank is an independent platform and is not affiliated
            with or endorsed by Cambridge.
          </p>
        </aside>
      </div>
    </div>
  );
}
