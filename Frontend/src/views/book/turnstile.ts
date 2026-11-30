// INTEGRATION(cloudflare-turnstile): the bot check on step 5 of /book (docs/turnstile-integracion.md).
// Cloudflare's script is loaded only when the API sends a site key and the visitor reaches that step.
// The API verifies the token (Backend/services/turnstile.js); nothing here is trusted on its own.

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; // allowed in nginx.conf (CSP)
const ACTION = "book"; // same as Backend/services/turnstile.js

type Turnstile = {
  render(host: HTMLElement, options: Record<string, unknown>): string;
  remove(widgetId: string): void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | null = null;

function loadScript(): Promise<Turnstile> {
  loading ??= new Promise<Turnstile>((resolve, reject) => {
    const script = document.createElement("script");
    const fail = () => {
      loading = null; // the next visit to the step tries again
      script.remove();
      reject(new Error("Turnstile did not load"));
    };
    script.src = SCRIPT;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : fail());
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
}

export function createBotCheck(host: HTMLElement, lang: string, on: { onToken: () => void; onError: () => void }) {
  let widget: string | null = null;
  let token: string | null = null;
  let mounting = false;

  return {
    /** Shows the widget; does nothing if it is already there. */
    async mount(siteKey: string) {
      if (widget !== null || mounting) return;
      mounting = true;
      try {
        const turnstile = await loadScript();
        widget = turnstile.render(host, {
          sitekey: siteKey,
          action: ACTION,
          language: lang,
          theme: "light",
          size: "flexible",
          callback: (value: string) => {
            token = value;
            on.onToken();
          },
          // The widget renews an expired token by itself.
          "expired-callback": () => (token = null),
          "error-callback": () => {
            token = null;
            on.onError();
          },
        });
      } catch {
        on.onError();
      } finally {
        mounting = false;
      }
    },
    /** The solved token, or null. */
    token: () => token,
    /** Drops the widget and its token; mount() makes a new one. */
    reset() {
      token = null;
      if (widget !== null) window.turnstile?.remove(widget);
      widget = null;
    },
  };
}
