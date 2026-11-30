// Notifications API — docs/notificaciones.md.
import axios from "utils/axios";

const BASE = "/admin/push";

export const getPushKey = () => axios.get(`${BASE}/key`);

export const savePushSubscription = ({ endpoint, keys }) => axios.put(`${BASE}/subscription`, { endpoint, keys });

export const removePushSubscription = (endpoint) => axios.delete(`${BASE}/subscription`, { data: { endpoint } });

export const sendPushTest = (endpoint) => axios.post(`${BASE}/test`, { endpoint });
