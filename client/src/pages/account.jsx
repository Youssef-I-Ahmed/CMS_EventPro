import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { CalendarX2, Heart, MapPin, Ticket } from "lucide-react";
import { toast } from "sonner";
import { api, fmtDate, fmtTime, money } from "@/lib/api";
import { useAuth, useFetch } from "@/lib/hooks";
import { CardSkeleton, EventCard, Logo } from "@/components/ui";

export function AuthPage({ mode }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const from = useLocation().state?.from ?? "/";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isLogin = mode === "login";

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const user = isLogin ? await login(form.email, form.password) : await register(form.name, form.email, form.password);
      toast.success(`Welcome${isLogin ? " back" : ""}, ${user.name.split(" ")[0]}!`);
      navigate(user.role === "admin" && from === "/" ? "/admin" : from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-[80vh] place-items-center px-4 py-12">
      <div className="card w-full max-w-md p-8">
        <Logo />
        <h1 className="mt-6 text-2xl font-extrabold">{isLogin ? "Welcome back" : "Create your account"}</h1>
        <p className="mt-1 text-sm text-slate-500">{isLogin ? "Sign in to book tickets and save favourites." : "It takes less than a minute."}</p>
        {isLogin && import.meta.env.DEV && (
          <div className="mt-5 rounded-lg border border-dashed border-brand-200 bg-brand-50 p-3 text-xs">
            <p className="font-semibold text-brand-700">Demo accounts (password demo1234)</p>
            <div className="mt-2 flex gap-2">
              {[["User", "user@demo.test"], ["Admin", "admin@demo.test"]].map(([l, em]) => (
                <button key={em} type="button" className="chip py-1 text-xs" onClick={() => setForm({ ...form, email: em, password: "demo1234" })}>{l}</button>
              ))}
            </div>
          </div>
        )}
        <form onSubmit={submit} className="mt-6 space-y-4">
          {!isLogin && (
            <label className="block text-sm font-medium">Full name<input className="input mt-1.5" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={2} autoComplete="name" /></label>
          )}
          <label className="block text-sm font-medium">Email<input className="input mt-1.5" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoComplete="email" /></label>
          <label className="block text-sm font-medium">Password<input className="input mt-1.5" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} autoComplete={isLogin ? "current-password" : "new-password"} /></label>
          {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? "Please wait…" : isLogin ? "Sign in" : "Create account"}</button>
        </form>
        <p className="mt-6 text-center text-sm text-slate-500">
          {isLogin ? "New to EventPro? " : "Already have an account? "}
          <Link to={isLogin ? "/register" : "/login"} className="font-semibold text-brand-600 hover:underline">{isLogin ? "Create an account" : "Sign in"}</Link>
        </p>
      </div>
    </div>
  );
}

export function MyTickets() {
  const { data, loading, reload } = useFetch("/bookings/mine");
  async function cancel(id) {
    if (!window.confirm("Cancel this ticket? Your seat will be released.")) return;
    try {
      await api(`/bookings/${id}/cancel`, { method: "POST" });
      toast.success("Ticket cancelled");
      reload();
    } catch (e) {
      toast.error(e.message);
    }
  }
  return (
    <div className="container max-w-4xl py-12">
      <h1 className="text-3xl font-extrabold">My tickets</h1>
      <div className="mt-8 space-y-4">
        {loading && !data && <div className="skeleton h-32" />}
        {data?.bookings.length === 0 && (
          <div className="card p-12 text-center"><Ticket className="mx-auto h-8 w-8 text-slate-300" /><h2 className="mt-3 font-bold">No tickets yet</h2><Link to="/events" className="btn-primary mt-4">Find an event</Link></div>
        )}
        {data?.bookings.map((b) => (
          <article key={b._id} className={`card flex flex-col gap-4 p-5 sm:flex-row sm:items-center ${b.status === "cancelled" ? "opacity-60" : ""}`}>
            <img src={b.event.image} alt="" className="h-24 w-full rounded-xl object-cover sm:w-36" />
            <div className="flex-1">
              <Link to={`/events/${b.event.slug}`} className="text-lg font-bold hover:text-brand-600">{b.event.title}</Link>
              <p className="mt-1 text-sm text-slate-500">{fmtDate(b.event.startsAt)} · {fmtTime(b.event.startsAt)}</p>
              <p className="flex items-center gap-1 text-sm text-slate-500"><MapPin className="h-3.5 w-3.5" />{b.event.venue?.name}</p>
            </div>
            <div className="text-right">
              <div className="font-mono text-sm font-bold">{b.code}</div>
              <div className="text-xs text-slate-500">{b.ticketName} · {money(b.price)}</div>
              {b.status === "confirmed" ? (
                <button onClick={() => cancel(b._id)} className="btn-ghost mt-2 px-2 py-1 text-xs text-rose-600"><CalendarX2 className="h-3.5 w-3.5" />Cancel</button>
              ) : (
                <span className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs">Cancelled</span>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

export function Favourites() {
  const { user } = useAuth();
  const { data, loading } = useFetch("/favourites", [user?.favourites?.length]);
  return (
    <div className="container py-12">
      <h1 className="text-3xl font-extrabold">Favourites</h1>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {loading && !data && [1, 2, 3].map((i) => <CardSkeleton key={i} />)}
        {data?.events.map((e) => <EventCard key={e._id} event={e} />)}
      </div>
      {data?.events.length === 0 && (
        <div className="card p-12 text-center"><Heart className="mx-auto h-8 w-8 text-slate-300" /><h2 className="mt-3 font-bold">Nothing saved yet</h2><p className="mt-1 text-sm text-slate-500">Tap the heart on any event to save it here.</p></div>
      )}
    </div>
  );
}
