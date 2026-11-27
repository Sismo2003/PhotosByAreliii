// Import Dependencies
import { useNProgress } from "@tanem/react-nprogress";
import PropTypes from "prop-types";

// ----------------------------------------------------------------------

// The primary colour is a CSS variable (light/dark handled in styles/index.css), not a theme-context value.
const COLOR = "var(--color-primary-600)";

function NProgress({ isAnimating }) {
  const { animationDuration, isFinished, progress } = useNProgress({
    isAnimating,
  });

  return (
    <div
      className="pointer-events-none fixed left-0 top-0 h-0.5 w-full"
      style={{
        zIndex: 9999,
      }}
    >
      {!isFinished && (
        <div
          className="relative h-full"
          style={{
            backgroundColor: COLOR,
            width: `${progress * 100}%`,
            transition: `width ${animationDuration}ms ease-out`,
          }}
        >
          <div
            className="absolute right-0 h-full opacity-100"
            style={{
              boxShadow: `0 0 10px ${COLOR}, 0 0 5px ${COLOR}`,
              transform: "rotate(3deg) translate(0px, -4px)",
              width: 100,
            }}
          />
        </div>
      )}
    </div>
  );
}

NProgress.displayName = "NProgress";

NProgress.propTypes = {
  isAnimating: PropTypes.bool,
};

export { NProgress };
