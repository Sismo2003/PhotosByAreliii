// Settings → Studio API (Backend/routes/studio-settings.routes.js). Admin only.
import axios from "utils/axios";

/** { zelleHandle, cashAppHandle, depositDueHours, depositReminderHours, depositPercent } */
export const getStudioSettings = () => axios.get("/admin/settings/studio");
/** { zelleHandle, cashAppHandle, depositDueHours, depositReminderHours } — handles "" = hide them. */
export const saveStudioSettings = (body) => axios.put("/admin/settings/studio", body);
