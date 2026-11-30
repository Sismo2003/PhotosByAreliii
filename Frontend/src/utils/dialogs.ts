// Behavior of components/site/Dialog.astro. Opening one adds a history entry, so the phone's Back
// button closes the modal instead of leaving the step or the page.

const openDialog = () => document.querySelector<HTMLDialogElement>("dialog[open]");

function open(dialog: HTMLDialogElement) {
  dialog.showModal();
  dialog.querySelector(".overflow-y-auto")?.scrollTo(0, 0);
  history.pushState({ ...history.state, dialog: dialog.id }, "");
  // Close button, Esc or backdrop: drop the entry added above.
  dialog.addEventListener(
    "close",
    () => {
      if (history.state?.dialog === dialog.id) history.back();
    },
    { once: true },
  );
}

document.addEventListener("click", (event) => {
  const target = event.target as HTMLElement;
  const shown = openDialog();
  // The dialog has no padding, so a click on the element itself is a click on the backdrop.
  if (shown && (target === shown || target.closest("[data-dialog-close]"))) return shown.close();

  const trigger = target.closest<HTMLElement>("[data-dialog]");
  if (!trigger || event.metaKey || event.ctrlKey || event.shiftKey) return; // "open in a new tab" still works
  const dialog = document.getElementById(`dialog-${trigger.dataset.dialog}`);
  if (!(dialog instanceof HTMLDialogElement) || typeof dialog.showModal !== "function") return;
  event.preventDefault();
  open(dialog);
});

window.addEventListener("popstate", () => {
  const shown = openDialog();
  if (shown && history.state?.dialog !== shown.id) shown.close();
});
