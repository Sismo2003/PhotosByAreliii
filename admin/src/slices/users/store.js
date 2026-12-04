// Users Zustand store (Settings → Users) — same pattern as slices/email: state + sync actions here,
// async work in ./thunks.js. `presence` is fed live by utils/presence.js (one stream per tab).
import { create } from "zustand";

const initialTable = { globalFilter: "", columnFilters: [] };

export const useUsersStore = create((set) => ({
  list: { data: null, loading: false, error: null }, // [row from GET /api/admin/users]
  table: initialTable,
  page: 1,
  pageSize: 25,
  busy: false,
  /** userId → { status: online|away|offline, since, lastSeenAt } — newer than the list's. */
  presence: {},

  _setList: (next) => set((s) => ({ list: { ...s.list, ...next } })),
  _upsertUser: (user) =>
    set((s) => {
      const data = s.list.data ?? [];
      const exists = data.some((u) => u.id === user.id);
      return { list: { ...s.list, data: exists ? data.map((u) => (u.id === user.id ? user : u)) : [...data, user] } };
    }),
  setTable: (field, updater) =>
    set((s) => {
      const prev = s.table[field];
      return { table: { ...s.table, [field]: typeof updater === "function" ? updater(prev) : updater }, page: 1 };
    }),
  setPage: (page) => set({ page }),
  setPageSize: (pageSize) => set({ pageSize, page: 1 }),
  _setBusy: (busy) => set({ busy }),
  _setPresence: (list) =>
    set((s) => ({ presence: { ...s.presence, ...Object.fromEntries(list.map((p) => [p.userId, p])) } })),
}));
