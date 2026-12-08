// Import Dependencies
import PropTypes from "prop-types";
import { Link } from "react-router";

// Local Imports
import { SUPPORT_EMAIL } from "constants/app.constant";
import {
  LEVEL_STYLES,
  formatSize,
  storageLevel,
} from "./storageLevel";
import { Meter } from "./Meter";

// ----------------------------------------------------------------------

// Sidebar storage bar — docs/almacenamiento-fotos.md §7.
// Fill = space USED; color = level from the space FREE. Always has text, never color alone.

const mailto = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
  "More storage for Photos By Areliii",
)}`;

export function StorageBar({ status, error, className }) {
  // Frame always on screen (skill fast-loading): the last known status paints at once
  // (useStorageStatus caches it); with nothing yet the bar animates and says "Calculating…".
  if (!status) {
    return (
      <Meter
        id="storage-label"
        label="Storage"
        loading={!error}
        text="Unavailable right now"
        textClassName="text-ink-muted"
        className={className}
      />
    );
  }

  const { totalBytes, freeBytes, reserveBytes } = status;
  const level = status.level ?? storageLevel(freeBytes, totalBytes, reserveBytes);
  const usedPct = totalBytes
    ? Math.min(100, Math.max(0, ((totalBytes - freeBytes) / totalBytes) * 100))
    : 100;
  const styles = LEVEL_STYLES[level];

  return (
    <Meter
      id="storage-label"
      label="Storage"
      pct={usedPct}
      barClassName={styles.bar}
      text={`${formatSize(freeBytes)} free of ${formatSize(totalBytes)}`}
      textClassName={styles.text}
      valueText={`${formatSize(freeBytes)} free of ${formatSize(totalBytes)}`}
      className={className}
    >
      {level === "CRITICAL" && (
        <Link
          to="/galleries?sort=oldest"
          className="text-small text-error underline dark:text-error-lighter"
        >
          Running low — delete old galleries
        </Link>
      )}

      {level === "FULL" && (
        <p className="text-small text-error dark:text-error-lighter">
          Storage full — uploads paused.{" "}
          <Link to="/galleries?sort=oldest" className="underline">
            Delete old galleries
          </Link>{" "}
          or contact Alexis at{" "}
          <a href={mailto} className="underline">
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      )}
    </Meter>
  );
}

StorageBar.propTypes = {
  status: PropTypes.shape({
    totalBytes: PropTypes.number,
    freeBytes: PropTypes.number,
    reserveBytes: PropTypes.number,
    level: PropTypes.oneOf(["OK", "LOW", "CRITICAL", "FULL"]),
  }),
  error: PropTypes.object,
  className: PropTypes.string,
};
