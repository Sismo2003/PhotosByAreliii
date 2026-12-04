// The dialog frame of Settings → Users (same look as email-templates/TestAllDialog): hairline panel,
// big title, close button. `wide` for the activity log.
import { Dialog, DialogPanel, Transition, TransitionChild } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import clsx from "clsx";
import PropTypes from "prop-types";

export function Modal({ show, onClose, locked, title, subtitle, wide, children }) {
  return (
    <Transition appear show={show} as={Dialog} onClose={locked ? () => {} : onClose} className="fixed inset-0 z-100 flex items-center justify-center px-4 py-6">
      <TransitionChild as="div" enter="ease-out duration-200" enterFrom="opacity-0" enterTo="opacity-100" leave="ease-in duration-150" leaveFrom="opacity-100" leaveTo="opacity-0" className="absolute inset-0 bg-black/50" />
      <TransitionChild
        as={DialogPanel}
        enter="ease-out duration-200"
        enterFrom="opacity-0"
        enterTo="opacity-100"
        leave="ease-in duration-150"
        leaveFrom="opacity-100"
        leaveTo="opacity-0"
        className={clsx("relative flex max-h-full w-full flex-col border border-line-strong bg-paper p-6", wide ? "max-w-2xl" : "max-w-md")}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[1.5rem] leading-tight text-ink">{title}</h2>
            {subtitle && <div className="mt-1 text-small text-ink-muted">{subtitle}</div>}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} disabled={locked} className="-mt-2 -mr-2 flex size-11 shrink-0 items-center justify-center text-ink-muted hover:text-ink">
            <XMarkIcon className="size-6" />
          </button>
        </div>
        {children}
      </TransitionChild>
    </Transition>
  );
}

Modal.propTypes = {
  show: PropTypes.bool,
  onClose: PropTypes.func.isRequired,
  locked: PropTypes.bool,
  title: PropTypes.node,
  subtitle: PropTypes.node,
  wide: PropTypes.bool,
  children: PropTypes.node,
};
