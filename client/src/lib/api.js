const TOKEN = "ep_token";
export const token = {
  get: () => localStorage.getItem(TOKEN),
  set: (t) => localStorage.setItem(TOKEN, t),
  clear: () => localStorage.removeItem(TOKEN),
};

export async function api(path, { method = "GET", body } = {}) {
  const headers = {};
  if (token.get()) headers.Authorization = `Bearer ${token.get()}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`/api${path}`, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error ?? `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const qs = (o) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => v !== undefined && v !== "" && v !== null && p.set(k, v));
  const s = p.toString();
  return s ? `?${s}` : "";
};

export const money = (n) => (n === 0 ? "Free" : `$${n}`);
export const fmtDate = (d, o = { month: "long", day: "numeric", year: "numeric" }) => new Date(d).toLocaleDateString("en-US", o);
export const fmtTime = (d) => new Date(d).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
export const minPrice = (e) => Math.min(...e.tickets.map((t) => t.price));
