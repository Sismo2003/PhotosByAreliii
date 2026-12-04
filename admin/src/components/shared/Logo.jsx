// Third-Party Imports
import clsx from "clsx";

// Local Imports
import { LOGO_SCRIPT } from "../../../../shared/brand.js";

// ----------------------------------------------------------------------

// The brand logo at admin sizes (sidebar h-12, headers h-11, splash h-14). Which files it shows is set
// in shared/brand.js. The full PNG would shrink "PHOTOGRAPHY" to ~4 px, so this is the small-size
// lockup: the script as a pre-scaled image and "PHOTOGRAPHY" as real text, sharp at any density.
// Size it by height (`h-12`); it keeps its proportions. Swaps to the light-ink file in dark mode.

const files = import.meta.glob("../../../../shared/brand/*.png", { eager: true, query: "?url", import: "default" });
const urlOf = (path) => Object.entries(files).find(([key]) => key.endsWith(`/shared/${path}`))?.[1];

export function Logo({ className = "h-8", alt = "Photos by Areliii" }) {
  return (
    <span role="img" aria-label={alt} className={clsx("inline-flex flex-col items-center text-ink", className)}>
      <img src={urlOf(LOGO_SCRIPT.onLight)} alt="" className="min-h-0 w-auto flex-1 dark:hidden" />
      <img src={urlOf(LOGO_SCRIPT.onDark)} alt="" className="hidden min-h-0 w-auto flex-1 dark:block" />
      {/* Same thin grotesque, wide tracking, as the word in the logo. The trailing tracking is
          offset so the word stays centered under the script. */}
      <span
        aria-hidden="true"
        style={{ fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif' }}
        className="mt-[0.25em] pl-[0.35em] text-[8px] leading-none font-normal tracking-[0.35em] whitespace-nowrap"
      >
        PHOTOGRAPHY
      </span>
    </span>
  );
}
