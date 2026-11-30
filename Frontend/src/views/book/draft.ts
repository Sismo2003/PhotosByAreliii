// The /book draft: what the visitor typed and the step they were on, kept in this browser so a reload,
// the FAQ or a closed tab don't lose it. It expires DRAFT_TTL_HOURS after the last change (it is
// personal data, maybe on a shared phone) and is deleted when the request is sent. The privacy policy
// states these numbers: change them together.
import { DateTime } from "luxon";

export const DRAFT_KEY = "pba-book-draft";
export const DRAFT_TTL_HOURS = 2;

type Consents = { policyAccepted: boolean; photoRelease: boolean };
export type Draft<T> = { step: number; state: Partial<T> };

/** `releaseVersion` = the photo release the visitor sees now: a tick given to an older one doesn't count. */
export function createDraft<T extends Consents>(releaseVersion: string, store: () => Storage = () => window.localStorage) {
  const clear = () => {
    try {
      store().removeItem(DRAFT_KEY);
    } catch {
      /* private window / storage blocked: the form still works */
    }
  };
  return {
    clear,
    save(step: number, state: T) {
      try {
        // The booking policy box is ticked again on every visit.
        const kept = { ...state, policyAccepted: false };
        store().setItem(DRAFT_KEY, JSON.stringify({ savedAt: DateTime.utc().toISO(), step, releaseVersion, state: kept }));
      } catch {
        /* same as above */
      }
    },
    load(): Draft<T> | null {
      try {
        const raw = store().getItem(DRAFT_KEY);
        if (!raw) return null;
        const saved = JSON.parse(raw);
        const savedAt = DateTime.fromISO(String(saved?.savedAt ?? ""));
        if (!savedAt.isValid || savedAt.plus({ hours: DRAFT_TTL_HOURS }) <= DateTime.utc() || typeof saved.state !== "object" || !saved.state) {
          clear();
          return null;
        }
        const state: Partial<T> = { ...saved.state, policyAccepted: false };
        if (saved.releaseVersion !== releaseVersion) state.photoRelease = false;
        return { step: Number(saved.step) || 1, state };
      } catch {
        clear();
        return null;
      }
    },
  };
}
