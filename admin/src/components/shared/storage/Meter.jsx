// A labelled usage bar whose frame never moves (skill fast-loading): the label and the bar are
// always on screen; while the number is on its way the bar plays a filling animation
// (.meter-loading in styles/index.css) and the line under it says "Calculating…". When the value
// arrives only the fill and that line change.
import clsx from "clsx";
import PropTypes from "prop-types";

export function Meter({ id, label, loading, pct = 0, barClassName, text, textClassName, valueText, className, children }) {
  return (
    <div className={clsx("flex flex-col gap-2", className)}>
      <span className="field-label" id={id}>
        {label}
      </span>
      <div
        role="progressbar"
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={loading ? undefined : Math.round(pct)}
        aria-valuetext={loading ? "Calculating" : valueText}
        aria-busy={loading || undefined}
        className="h-1.5 w-full overflow-hidden bg-line"
      >
        {loading ? (
          <div className="meter-loading h-full bg-ink-muted/60" />
        ) : (
          <div className={clsx("h-full transition-[width] duration-500 ease-out", barClassName)} style={{ width: `${pct}%` }} />
        )}
      </div>
      <span className={clsx("text-small tabular-nums", loading ? "text-ink-muted" : textClassName)}>
        {loading ? "Calculating…" : text}
      </span>
      {!loading && children}
    </div>
  );
}

Meter.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  loading: PropTypes.bool,
  pct: PropTypes.number,
  barClassName: PropTypes.string,
  text: PropTypes.node,
  textClassName: PropTypes.string,
  valueText: PropTypes.string,
  className: PropTypes.string,
  children: PropTypes.node,
};
