import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Calendar, CheckCircle2, ChevronRight, Clock, Heart, MapPin, Search, Share2, Star, Ticket, Users } from "lucide-react";
import { toast } from "sonner";
import clsx from "clsx";
import { api, fmtDate, fmtTime, money, qs } from "@/lib/api";
import { useAuth, useFetch } from "@/lib/hooks";
import { CardSkeleton, CategoryIcon, EventCard } from "@/components/ui";

// ---- Home ---------------------------------------------------------------------------
export function Home() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const cats = useFetch("/categories");
  const venues = useFetch("/venues");
  const top = useFetch("/events?limit=3&sort=date");
  const cities = [...new Set(venues.data?.venues.map((v) => v.city) ?? [])];
  const floating = [["Live Music", "Music", "left-6 -top-4"], ["Sport", "Trophy", "-right-4 top-10"], ["Art", "Palette", "-left-4 bottom-6"], ["Tech", "Cpu", "right-6 -bottom-4"]];

  return (
    <>
      <section className="relative overflow-hidden">
        <div aria-hidden className="absolute right-0 top-0 h-[520px] w-[520px] rounded-full bg-brand-100/60 blur-3xl" />
        <div className="container relative grid items-center gap-14 py-20 lg:grid-cols-2">
          <div>
            <span className="rounded-full bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-600">Discover. Book. Experience.</span>
            <h1 className="mt-6 text-5xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">
              Find Events That <span className="text-brand-600">Inspire You</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-slate-500">Explore trending events, discover amazing experiences, and book your ticket in just a few clicks.</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                navigate(`/events${qs({ q, city })}`);
              }}
              className="card mt-8 flex flex-col gap-2 p-2 sm:flex-row sm:items-center"
            >
              <label className="relative flex-1">
                <span className="sr-only">Search</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events, artists, venues" className="w-full rounded-lg py-2.5 pl-9 pr-3 text-sm focus:outline-none" />
              </label>
              <label className="relative flex items-center sm:border-l sm:pl-2">
                <MapPin className="pointer-events-none absolute left-3 h-4 w-4 text-slate-500 sm:left-5" />
                <span className="sr-only">Location</span>
                <select value={city} onChange={(e) => setCity(e.target.value)} className="appearance-none rounded-lg bg-transparent py-2.5 pl-9 pr-4 text-sm focus:outline-none sm:pl-10">
                  <option value="">All Locations</option>
                  {cities.map((c) => <option key={c}>{c}</option>)}
                </select>
              </label>
              <button className="btn-primary px-6">Explore Events</button>
            </form>
            <p className="mt-8 text-sm font-semibold">Popular Categories</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {cats.data?.categories.slice(0, 4).map((c) => (
                <Link key={c._id} to={`/events?category=${c.slug}`} className="chip"><CategoryIcon name={c.icon} />{c.name}</Link>
              ))}
            </div>
          </div>
          <div className="relative mx-auto w-full max-w-lg">
            <img src="/stage.png" alt="Concert stage with purple lights" className="aspect-[4/3] w-full rounded-3xl object-cover shadow-2xl" />
            {floating.map(([label, icon, pos]) => (
              <span key={label} className={`absolute ${pos} flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold shadow-lg`}><CategoryIcon name={icon} />{label}</span>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-12">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-3xl font-extrabold">Happening soon</h2>
            <p className="mt-1 text-slate-500">Don't miss what's coming up this month.</p>
          </div>
          <Link to="/events" className="hidden items-center gap-1 text-sm font-semibold text-brand-600 hover:underline sm:flex">See all events <ChevronRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {top.loading ? [1, 2, 3].map((i) => <CardSkeleton key={i} />) : top.data?.events.map((e) => <EventCard key={e._id} event={e} />)}
        </div>
      </section>

      <section className="container py-12">
        <h2 className="text-3xl font-extrabold">Browse by category</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {cats.data?.categories.map((c) => (
            <Link key={c._id} to={`/events?category=${c.slug}`} className="card group p-5 transition hover:border-brand-200 hover:shadow-lg">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white"><CategoryIcon name={c.icon} className="h-5 w-5" /></span>
              <h3 className="mt-4 font-bold">{c.name}</h3>
              <p className="mt-1 text-xs text-slate-500">{c.events} upcoming events</p>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

// ---- Events list ------------------------------------------------------------------------
const WHEN = [["today", "Today"], ["week", "This Week"], ["month", "This Month"]];

export function Events() {
  const [params, setParams] = useSearchParams();
  const cats = useFetch("/categories");
  const [events, setEvents] = useState([]);
  const page = Number(params.get("page") ?? 1);
  const filters = Object.fromEntries(["q", "category", "city", "price", "when", "sort"].map((k) => [k, params.get(k) ?? ""]));
  const query = `/events${qs({ ...filters, page, limit: 6 })}`;
  const { data, loading, error } = useFetch(query);

  useEffect(() => {
    if (data) setEvents((prev) => (data.page === 1 ? data.events : [...prev, ...data.events]));
  }, [data]);

  const set = (k, v) => {
    const next = new URLSearchParams(params);
    if (!v || next.get(k) === v) next.delete(k);
    else next.set(k, v);
    next.delete("page");
    setParams(next);
  };
  const Toggle = ({ k, v, children }) => (
    <button onClick={() => set(k, v)} aria-pressed={filters[k] === v} className={clsx("chip text-xs", filters[k] === v && "border-brand-600 bg-brand-600 text-white hover:text-white")}>{children}</button>
  );

  return (
    <div className="container grid gap-8 py-10 lg:grid-cols-[220px_1fr]">
      <aside className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Filters</h2>
          <button onClick={() => setParams({})} className="text-xs font-semibold text-brand-600 hover:underline">Clear all</button>
        </div>
        <div>
          <p className="text-sm text-slate-500">Price</p>
          <div className="mt-2 space-y-2 text-sm">
            {[["free", "Free Events"], ["paid", "Paid Tickets"]].map(([v, l]) => (
              <label key={v} className="flex items-center gap-2"><input type="checkbox" className="accent-brand-600" checked={filters.price === v} onChange={() => set("price", v)} />{l}</label>
            ))}
          </div>
        </div>
        <div>
          <p className="text-sm text-slate-500">Date</p>
          <div className="mt-2 flex flex-wrap gap-2 lg:flex-col lg:items-start">{WHEN.map(([v, l]) => <Toggle key={v} k="when" v={v}>{l}</Toggle>)}</div>
        </div>
        <div>
          <p className="text-sm text-slate-500">Event Type</p>
          <div className="mt-2 flex flex-wrap gap-2 lg:flex-col lg:items-start">
            {cats.data?.categories.map((c) => <Toggle key={c._id} k="category" v={c.slug}><CategoryIcon name={c.icon} className="h-3.5 w-3.5" />{c.name}</Toggle>)}
          </div>
        </div>
      </aside>

      <section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold">{filters.q ? `Results for “${filters.q}”` : "All Events"}</h1>
            <p className="mt-1 text-sm text-slate-500">{data ? `${data.total} events found` : "Loading…"}</p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <span className="text-slate-500">Sort by:</span>
            <select value={filters.sort || "date"} onChange={(e) => set("sort", e.target.value)} className="input w-40 py-2">
              <option value="date">Soonest First</option>
              <option value="newest">Newest First</option>
              <option value="price">Price</option>
            </select>
          </label>
        </div>
        {error && <p className="mt-6 rounded-lg bg-rose-50 p-4 text-sm text-rose-700">{error}</p>}
        <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {events.map((e) => <EventCard key={e._id} event={e} />)}
          {loading && page === 1 && [1, 2, 3].map((i) => <CardSkeleton key={i} />)}
        </div>
        {data && data.total === 0 && (
          <div className="card mt-6 p-12 text-center">
            <Search className="mx-auto h-8 w-8 text-slate-300" />
            <h3 className="mt-3 font-bold">No events match your filters</h3>
            <button onClick={() => setParams({})} className="btn-outline mt-4">Clear filters</button>
          </div>
        )}
        {data && page < data.pages && (
          <div className="mt-10 text-center">
            <button className="btn-outline" disabled={loading} onClick={() => { const n = new URLSearchParams(params); n.set("page", page + 1); setParams(n, { replace: true }); }}>Load More Events</button>
          </div>
        )}
      </section>
    </div>
  );
}

// ---- Event detail -------------------------------------------------------------------------
export function EventDetail() {
  const { slug } = useParams();
  const { user, isFavourite, toggleFavourite } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { data, error, loading, reload } = useFetch(`/events/${slug}`, [slug, user?.id]);
  const [selected, setSelected] = useState(null);
  const [booking, setBooking] = useState(false);

  useEffect(() => {
    if (location.hash === "#tickets" && data) document.getElementById("tickets")?.scrollIntoView({ behavior: "smooth" });
  }, [location.hash, data]);

  if (loading && !data) return <div className="container py-10"><div className="skeleton h-[420px] rounded-3xl" /></div>;
  if (error) return <div className="container py-20 text-center"><h1 className="text-2xl font-bold">{error}</h1><Link to="/events" className="btn-primary mt-6">Back to events</Link></div>;

  const { event, myBooking } = data;
  const fav = isFavourite(event._id);
  const ticket = event.tickets.find((t) => t._id === selected) ?? event.tickets.find((t) => t.sold < t.quantity);

  async function book() {
    if (!user) return navigate("/login", { state: { from: location.pathname } });
    if (!ticket) return;
    setBooking(true);
    try {
      const { booking: b } = await api(`/events/${slug}/book`, { method: "POST", body: { ticketId: ticket._id } });
      toast.success(`Booked! Your code is ${b.code}`);
      reload();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBooking(false);
    }
  }

  return (
    <div className="container py-8">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-sm text-slate-500">
        <Link to="/" className="font-medium text-brand-600">Home</Link><span>&gt;</span>
        <Link to="/events" className="font-medium text-brand-600">Events</Link><span>&gt;</span>
        <span>{event.title}</span>
      </nav>
      <div className="card grid overflow-hidden lg:grid-cols-[1.15fr_1fr]">
        <div className="relative min-h-[320px] bg-ink">
          <img src={event.image} alt="" className="h-full w-full object-cover" />
          {event.priority === "top" && <span className="absolute right-4 top-4 flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-brand-600 shadow"><Star className="h-3.5 w-3.5 fill-brand-600" />Top Event</span>}
        </div>
        <div className="p-8">
          <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-600">{event.category.name}</span>
          <h1 className="mt-3 text-4xl font-extrabold tracking-tight">{event.title}</h1>
          <p className="mt-3 text-slate-500">{event.description}</p>
          <dl className="mt-6 grid grid-cols-2 gap-5 text-sm">
            {[[Calendar, "Date", fmtDate(event.startsAt)], [Clock, "Time", fmtTime(event.startsAt)], [MapPin, "Location", `${event.venue.name}, ${event.venue.city}`], [Users, "Capacity", `${event.capacity} attendees`]].map(([I, k, v]) => (
              <div key={k} className="flex gap-3"><I className="mt-0.5 h-4 w-4 text-brand-600" /><div><dt className="text-slate-500">{k}</dt><dd className="font-semibold">{v}</dd></div></div>
            ))}
          </dl>
          <div className="mt-8 grid grid-cols-2 gap-3">
            {myBooking ? (
              <Link to="/my-tickets" className="btn col-span-1 bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-4 w-4" />You're going</Link>
            ) : (
              <a href="#tickets" className="btn-primary"><Ticket className="h-4 w-4" />Book Ticket</a>
            )}
            <button
              className="btn border border-slate-200 hover:bg-slate-50"
              onClick={async () => {
                if (!user) return navigate("/login");
                toast.success((await toggleFavourite(event._id)) ? "Added to favourites" : "Removed from favourites");
              }}
            >
              <Heart className={clsx("h-4 w-4", fav && "fill-rose-500 text-rose-500")} />{fav ? "Favourited" : "Add to Favourite"}
            </button>
          </div>
          <button
            className="mt-4 flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline"
            onClick={async () => {
              const url = window.location.href.split("#")[0];
              if (navigator.share) await navigator.share({ title: event.title, url }).catch(() => {});
              else { await navigator.clipboard?.writeText(url); toast.success("Link copied"); }
            }}
          >
            <Share2 className="h-4 w-4" />Share Event
          </button>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <section className="card p-8">
          <h2 className="text-xl font-bold">About Event</h2>
          <p className="mt-3 leading-relaxed text-slate-600">{event.about}</p>
          <p className="mt-4 rounded-lg bg-brand-50 p-3 text-sm text-brand-700">Book your ticket early because one user can book only one ticket for the same event.</p>
        </section>
        <section id="tickets" className="card scroll-mt-24 p-6">
          <h2 className="text-xl font-bold">Tickets</h2>
          <div className="mt-4 space-y-3">
            {event.tickets.map((t) => {
              const left = t.quantity - t.sold;
              const active = ticket?._id === t._id;
              return (
                <button key={t._id} disabled={left <= 0 || !!myBooking} onClick={() => setSelected(t._id)} className={clsx("w-full rounded-xl border p-4 text-left transition disabled:opacity-50", active && !myBooking ? "border-brand-600 bg-brand-50 ring-2 ring-brand-100" : "hover:border-brand-200")}>
                  <div className="flex justify-between font-semibold"><span>{t.name}</span><span>{money(t.price)}</span></div>
                  <p className="mt-1 text-xs text-slate-500">{t.description}</p>
                  <p className={clsx("mt-2 text-xs font-semibold", left <= 0 ? "text-rose-600" : left <= 20 ? "text-amber-600" : "text-emerald-600")}>{left <= 0 ? "Sold out" : `${left} left`}</p>
                </button>
              );
            })}
          </div>
          {myBooking ? (
            <p className="mt-5 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">You have a {myBooking.ticketName} — code <b>{myBooking.code}</b></p>
          ) : (
            <button onClick={book} disabled={!ticket || booking} className="btn-primary mt-5 w-full">{booking ? "Booking…" : ticket ? `Book ${ticket.name} · ${money(ticket.price)}` : "Sold out"}</button>
          )}
        </section>
      </div>
    </div>
  );
}

// ---- Categories & Explore ------------------------------------------------------------------
export function Categories() {
  const { data } = useFetch("/categories");
  return (
    <div className="container py-12">
      <h1 className="text-4xl font-extrabold">Categories</h1>
      <p className="mt-2 text-slate-500">Pick what you're in the mood for.</p>
      <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data?.categories.map((c) => (
          <Link key={c._id} to={`/events?category=${c.slug}`} className="card group flex items-start gap-4 p-6 transition hover:border-brand-200 hover:shadow-lg">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:bg-brand-600 group-hover:text-white"><CategoryIcon name={c.icon} className="h-6 w-6" /></span>
            <div>
              <h2 className="text-lg font-bold">{c.name}</h2>
              <p className="mt-1 text-sm text-slate-500">{c.description}</p>
              <p className="mt-3 text-xs font-semibold text-brand-600">{c.events} upcoming →</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function Explore() {
  const { data } = useFetch("/venues");
  const byCity = (data?.venues ?? []).reduce((m, v) => ({ ...m, [v.city]: [...(m[v.city] ?? []), v] }), {});
  return (
    <div className="container py-12">
      <h1 className="text-4xl font-extrabold">Explore venues</h1>
      <p className="mt-2 text-slate-500">Find events near you, city by city.</p>
      <div className="mt-10 space-y-10">
        {Object.entries(byCity).map(([city, venues]) => (
          <section key={city}>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">{city}</h2>
              <Link to={`/events?city=${encodeURIComponent(city)}`} className="text-sm font-semibold text-brand-600 hover:underline">Events in {city} →</Link>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {venues.map((v) => (
                <div key={v._id} className="card p-5">
                  <h3 className="font-bold">{v.name}</h3>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500"><MapPin className="h-3.5 w-3.5" />{v.address}</p>
                  <p className="mt-2 text-xs text-slate-500">Capacity {v.capacity.toLocaleString()}</p>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
