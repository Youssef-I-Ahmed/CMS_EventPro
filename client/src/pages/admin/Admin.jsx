import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { BarChart3, Building2, Calendar, CheckCircle2, DollarSign, Pencil, Plus, Ticket, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import clsx from "clsx";
import { api, fmtDate, money } from "@/lib/api";
import { useAuth, useFetch } from "@/lib/hooks";

const STATUS = {
  published: "bg-emerald-50 text-emerald-700",
  draft: "bg-rose-50 text-rose-600",
  cancelled: "bg-slate-100 text-slate-500",
  past: "bg-amber-50 text-amber-700",
};

export function AdminLayout() {
  const { user } = useAuth();
  const link = ({ isActive }) => clsx("flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition", isActive ? "bg-brand-600 text-white shadow" : "text-slate-600 hover:bg-white");
  return (
    <div className="min-h-screen bg-[#f4f4fb] lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-r border-slate-200/70 p-5">
        <Link to="/" className="text-xl font-extrabold">Event<span className="text-brand-600">Pro</span></Link>
        <div className="card mt-6 flex items-center gap-3 p-3">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">{user.name.split(" ").map((p) => p[0]).join("").slice(0, 2)}</span>
          <div><div className="text-sm font-semibold">{user.name}</div><div className="text-xs text-slate-500">Manage your events</div></div>
        </div>
        <nav className="mt-6 space-y-1" aria-label="Admin">
          <NavLink to="/admin" end className={link}><BarChart3 className="h-4 w-4" />Overview</NavLink>
          <NavLink to="/admin/bookings" className={link}><Ticket className="h-4 w-4" />Bookings</NavLink>
          <NavLink to="/admin/venues" className={link}><Building2 className="h-4 w-4" />Venues</NavLink>
        </nav>
      </aside>
      <main className="p-5 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}

function Header({ title, sub }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div><h1 className="text-3xl font-extrabold">{title}</h1><p className="mt-1 text-sm text-slate-500">{sub}</p></div>
      <Link to="/events" className="btn border border-slate-200 bg-white hover:bg-slate-50">Switch to User View</Link>
    </div>
  );
}

export function Overview() {
  const { data, reload } = useFetch("/admin/overview");
  const [q, setQ] = useState("");
  const s = data?.stats;
  const tiles = [
    [Calendar, "Total events", s?.events],
    [Users, "Tickets sold", s?.ticketsSold?.toLocaleString()],
    [DollarSign, "Revenue", s && `$${s.revenue.toLocaleString()}`],
    [Building2, "Pending venues", s?.pendingVenues],
  ];

  async function update(id, patch, msg) {
    try {
      await api(`/admin/events/${id}`, { method: "PATCH", body: patch });
      toast.success(msg);
      reload();
    } catch (e) {
      toast.error(e.message);
    }
  }
  async function remove(id) {
    if (!window.confirm("Delete this event permanently?")) return;
    try {
      await api(`/admin/events/${id}`, { method: "DELETE" });
      toast.success("Event deleted");
      reload();
    } catch (e) {
      toast.error(e.message);
    }
  }

  const events = (data?.events ?? []).filter((e) => e.title.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <Header title="Admin Dashboard" sub="Welcome back, manager. Here is what's happening today." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(([I, label, value]) => (
          <div key={label} className="card p-5">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-50 text-brand-600"><I className="h-4 w-4" /></span>
            <div className="mt-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
            <div className="mt-1 text-2xl font-extrabold">{value ?? "—"}</div>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 p-5">
            <div><h2 className="font-bold">Active Events</h2><p className="text-xs text-slate-500">Manage event status, capacity and publishing.</p></div>
            <input className="input w-56" placeholder="Search events..." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-y bg-slate-50 text-left text-xs text-slate-500">
                <tr><th className="px-5 py-2.5 font-medium">Event Name</th><th className="px-3 py-2.5 font-medium">Date</th><th className="px-3 py-2.5 font-medium">Venue</th><th className="px-3 py-2.5 font-medium">Capacity</th><th className="px-3 py-2.5 font-medium">Status</th><th className="px-5 py-2.5 text-right font-medium">Actions</th></tr>
              </thead>
              <tbody>
                {events.map((e) => {
                  const past = new Date(e.startsAt) < new Date();
                  const status = past ? "past" : e.status;
                  return (
                    <tr key={e._id} className="border-b last:border-0">
                      <td className="px-5 py-3"><div className="font-semibold">{e.title}</div><div className="text-xs text-slate-500">{e.category?.name}</div></td>
                      <td className="px-3 py-3 text-slate-600">{fmtDate(e.startsAt, { month: "short", day: "numeric", year: "numeric" })}</td>
                      <td className="px-3 py-3 text-slate-600">{e.venue?.name}</td>
                      <td className="px-3 py-3">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${(e.sold / e.capacity) * 100}%` }} /></div>
                        <div className="mt-1 text-xs text-slate-500">{e.sold}/{e.capacity}</div>
                      </td>
                      <td className="px-3 py-3"><span className={clsx("rounded-full px-2.5 py-1 text-xs font-semibold capitalize", STATUS[status])}>{status === "published" ? "Upcoming" : status}</span></td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          {e.status === "draft" ? (
                            <button className="btn-ghost p-2 text-emerald-600" title="Publish" aria-label="Publish" onClick={() => update(e._id, { status: "published" }, "Event published")}><CheckCircle2 className="h-4 w-4" /></button>
                          ) : (
                            <button className="btn-ghost p-2" title="Move to draft" aria-label="Move to draft" onClick={() => update(e._id, { status: "draft" }, "Moved to drafts")}><Pencil className="h-4 w-4" /></button>
                          )}
                          <button className="btn-ghost p-2 text-rose-600" title="Delete" aria-label="Delete" onClick={() => remove(e._id)}><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
        <AddEvent onCreated={reload} />
      </div>

      <section className="card mt-6 p-5">
        <h2 className="font-bold">Recent Activity</h2>
        <ul className="mt-4 divide-y">
          {data?.activity.map((a) => (
            <li key={a._id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <span className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-brand-50 text-brand-600">{a.kind === "booking" ? <Ticket className="h-4 w-4" /> : a.kind === "venue" ? <Building2 className="h-4 w-4" /> : <Calendar className="h-4 w-4" />}</span>{a.message}</span>
              <span className="shrink-0 text-xs text-slate-400">{fmtDate(a.createdAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function AddEvent({ onCreated }) {
  const cats = useFetch("/categories");
  const venues = useFetch("/venues");
  const empty = { title: "", description: "", category: "", venue: "", startsAt: "", price: "", capacity: "", status: "published" };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/admin/events", {
        method: "POST",
        body: {
          title: f.title,
          description: f.description,
          category: f.category,
          venue: f.venue,
          startsAt: new Date(f.startsAt).toISOString(),
          status: f.status,
          tickets: [{ name: "Standard Ticket", description: "General admission with access to the main event.", price: Number(f.price), quantity: Number(f.capacity) }],
        },
      });
      toast.success(f.status === "draft" ? "Draft saved" : "Event published");
      setF(empty);
      onCreated();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card h-fit space-y-3 p-5">
      <h2 className="flex items-center gap-2 font-bold"><Plus className="h-4 w-4" />Add New Event</h2>
      <label className="block text-xs font-semibold">Event Title<input className="input mt-1" required minLength={3} value={f.title} onChange={set("title")} placeholder="Enter title" /></label>
      <label className="block text-xs font-semibold">Short description<input className="input mt-1" required minLength={10} value={f.description} onChange={set("description")} placeholder="One sentence about the event" /></label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-xs font-semibold">Category
          <select className="input mt-1" required value={f.category} onChange={set("category")}><option value="">Select</option>{cats.data?.categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>
        </label>
        <label className="block text-xs font-semibold">Capacity<input className="input mt-1" type="number" min={1} required value={f.capacity} onChange={set("capacity")} placeholder="500" /></label>
      </div>
      <label className="block text-xs font-semibold">Date & Time<input className="input mt-1" type="datetime-local" required value={f.startsAt} onChange={set("startsAt")} /></label>
      <label className="block text-xs font-semibold">Venue Location
        <select className="input mt-1" required value={f.venue} onChange={set("venue")}><option value="">Select a venue</option>{venues.data?.venues.map((v) => <option key={v._id} value={v._id}>{v.name} ({v.capacity.toLocaleString()})</option>)}</select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block text-xs font-semibold">Ticket Price ($)<input className="input mt-1" type="number" min={0} step="0.01" required value={f.price} onChange={set("price")} placeholder="0.00" /></label>
        <label className="block text-xs font-semibold">Status
          <select className="input mt-1" value={f.status} onChange={set("status")}><option value="published">Publish now</option><option value="draft">Save as draft</option></select>
        </label>
      </div>
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Saving…" : f.status === "draft" ? "Save Draft" : "Publish Event"}</button>
    </form>
  );
}

export function Bookings() {
  const { data } = useFetch("/admin/bookings");
  return (
    <>
      <Header title="Bookings" sub="The latest 100 bookings across all events." />
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b bg-slate-50 text-left text-xs text-slate-500">
            <tr><th className="px-5 py-2.5 font-medium">Code</th><th className="px-3 py-2.5 font-medium">Attendee</th><th className="px-3 py-2.5 font-medium">Event</th><th className="px-3 py-2.5 font-medium">Ticket</th><th className="px-5 py-2.5 font-medium">Status</th></tr>
          </thead>
          <tbody>
            {data?.bookings.map((b) => (
              <tr key={b._id} className="border-b last:border-0">
                <td className="px-5 py-3 font-mono text-xs">{b.code}</td>
                <td className="px-3 py-3"><div className="font-semibold">{b.user?.name}</div><div className="text-xs text-slate-500">{b.user?.email}</div></td>
                <td className="px-3 py-3">{b.event?.title}</td>
                <td className="px-3 py-3">{b.ticketName} · {money(b.price)}</td>
                <td className="px-5 py-3"><span className={clsx("rounded-full px-2.5 py-1 text-xs font-semibold capitalize", b.status === "confirmed" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500")}>{b.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function Venues() {
  const { data, reload } = useFetch("/admin/venues");
  const [f, setF] = useState({ name: "", city: "", address: "", capacity: "" });
  async function add(e) {
    e.preventDefault();
    try {
      await api("/admin/venues", { method: "POST", body: { ...f, capacity: Number(f.capacity) } });
      toast.success("Venue submitted for approval");
      setF({ name: "", city: "", address: "", capacity: "" });
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  }
  async function approve(id) {
    try {
      await api(`/admin/venues/${id}/approve`, { method: "POST" });
      toast.success("Venue approved");
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  }
  return (
    <>
      <Header title="Venues" sub="Approve new venues before events can use them." />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="grid gap-4 sm:grid-cols-2">
          {data?.venues.map((v) => (
            <div key={v._id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="font-bold">{v.name}</h3><p className="text-sm text-slate-500">{v.address}, {v.city}</p></div>
                <span className={clsx("rounded-full px-2.5 py-1 text-xs font-semibold capitalize", v.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>{v.status}</span>
              </div>
              <p className="mt-3 text-xs text-slate-500">Capacity {v.capacity.toLocaleString()}</p>
              {v.status === "pending" && <button onClick={() => approve(v._id)} className="btn-primary mt-4 py-2 text-xs">Approve venue</button>}
            </div>
          ))}
        </div>
        <form onSubmit={add} className="card h-fit space-y-3 p-5">
          <h2 className="font-bold">Add venue</h2>
          {[["name", "Venue name"], ["city", "City"], ["address", "Address"]].map(([k, l]) => (
            <label key={k} className="block text-xs font-semibold">{l}<input className="input mt-1" required value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>
          ))}
          <label className="block text-xs font-semibold">Capacity<input className="input mt-1" type="number" min={1} required value={f.capacity} onChange={(e) => setF({ ...f, capacity: e.target.value })} /></label>
          <button className="btn-primary w-full">Submit venue</button>
        </form>
      </div>
    </>
  );
}
