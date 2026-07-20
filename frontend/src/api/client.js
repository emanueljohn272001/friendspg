import axios from "axios";

export const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:8000";

const client = axios.create({ baseURL: API_BASE });

client.interceptors.request.use((config) => {
  const token = localStorage.getItem("pg_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("pg_token");
      localStorage.removeItem("pg_user");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

export default client;

// ---------- auth ----------
export async function login(phone, password) {
  const form = new URLSearchParams();
  form.append("username", phone);
  form.append("password", password);
  const res = await axios.post(`${API_BASE}/auth/login`, form, {
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
  });
  return res.data;
}

export async function signup(name, phone, password, room_id) {
  const res = await axios.post(`${API_BASE}/auth/signup`, { name, phone, password, room_id });
  return res.data;
}

export const changePassword = (new_password) => client.post("/auth/change-password", { new_password });
export const getMe = () => client.get("/auth/me").then((r) => r.data);
export const listBuildingsPublic = () => axios.get(`${API_BASE}/buildings/public`).then((r) => r.data);

// ---------- tenants ----------
export const listTenants = (includeVacated = false) =>
  client.get("/tenants", { params: { include_vacated: includeVacated } }).then((r) => r.data);
export const searchTenants = (name) => client.get("/tenants/search", { params: { name } }).then((r) => r.data);
export const getTenant = (id) => client.get(`/tenants/${id}`).then((r) => r.data);
export const createTenant = (data) => client.post("/tenants", data).then((r) => r.data);
export const updateTenant = (id, data) => client.put(`/tenants/${id}`, data).then((r) => r.data);
export const deleteTenant = (id) => client.delete(`/tenants/${id}`);
export const markPaid = (id, amount) => client.post(`/tenants/${id}/pay`, { amount }).then((r) => r.data);
export const setVacateNotice = (id, params) =>
  client.put(`/tenants/${id}/vacate-notice`, null, { params }).then((r) => r.data);
export const confirmVacate = (id, vacated_date) =>
  client.post(`/tenants/${id}/vacate`, { vacated_date: vacated_date || null }).then((r) => r.data);
export const reactivateTenant = (id) => client.post(`/tenants/${id}/reactivate`).then((r) => r.data);
export const completeProfile = (id, data) => client.put(`/tenants/${id}/complete-profile`, data).then((r) => r.data);
export const verifyProfile = (id) => client.post(`/tenants/${id}/verify`).then((r) => r.data);
export const unlockProfile = (id) => client.post(`/tenants/${id}/unlock`).then((r) => r.data);

export async function exportTenantsExcel(includeVacated = false) {
  const res = await client.get("/tenants/export", {
    params: { include_vacated: includeVacated },
    responseType: "blob",
  });
  const url = URL.createObjectURL(res.data);
  const match = res.headers["content-disposition"]?.match(/filename="(.+)"/);
  const filename = match ? match[1] : "friends-pg-tenants.xlsx";
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ---------- buildings & rooms ----------
export const listBuildings = () => client.get("/buildings").then((r) => r.data);
export const createBuilding = (name) => client.post("/buildings", { name }).then((r) => r.data);
export const deleteBuilding = (id) => client.delete(`/buildings/${id}`);
export const createRoom = (buildingId, room_number, total_beds) =>
  client.post(`/buildings/${buildingId}/rooms`, { room_number, total_beds }).then((r) => r.data);
export const updateRoom = (roomId, data) => client.put(`/buildings/rooms/${roomId}`, data).then((r) => r.data);
export const deleteRoom = (roomId) => client.delete(`/buildings/rooms/${roomId}`);

// ---------- aadhar photo ----------
export const uploadAadharPhoto = (id, file) => {
  const form = new FormData();
  form.append("file", file);
  return client.post(`/tenants/${id}/aadhar-photo`, form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};
export const aadharPhotoUrl = (id) => `${API_BASE}/tenants/${id}/aadhar-photo`;
export const deleteAadharPhoto = (id) => client.delete(`/tenants/${id}/aadhar-photo`);

export async function fetchAadharPhotoBlobUrl(id) {
  const res = await client.get(`/tenants/${id}/aadhar-photo`, { responseType: "blob" });
  return URL.createObjectURL(res.data);
}
