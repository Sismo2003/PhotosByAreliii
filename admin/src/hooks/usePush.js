// Notification status of this device, shared by the question (PushPrompt) and Settings.
import { useState } from "react";
import { toast } from "sonner";
import { create } from "zustand";

import { disablePush, enablePush, permissionStatus, syncPush, testPush } from "utils/push";

export const usePush = create((set) => {
  const run = async (action) => {
    set({ busy: true });
    try {
      const status = await action();
      set({ status });
      return status;
    } finally {
      set({ busy: false });
    }
  };
  return {
    status: "checking",
    busy: false,
    sync: async () => {
      const status = await syncPush();
      set({ status });
      return status;
    },
    enable: () => run(enablePush),
    disable: () => run(disablePush),
    /** Cheap look for a change made in the browser's own settings. */
    permissionChanged: (status) => {
      const now = permissionStatus();
      const granted = ["on", "off", "service", "error"].includes(status);
      return granted ? now !== "granted" : status !== "checking" && now !== status;
    },
  };
});

/** The "Send a test" button. */
export function usePushTest() {
  const [testing, setTesting] = useState(false);
  const test = async () => {
    setTesting(true);
    try {
      await testPush();
      toast.success("Test sent — it should appear in a few seconds");
    } catch (e) {
      toast.error(e.message ?? "Couldn’t send the test");
    } finally {
      setTesting(false);
    }
  };
  return { testing, test };
}
