import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Briefcase, Clock, Cpu, Heart, LayoutDashboard, LogOut, MapPin, Menu, Music, Palette, Search, Ticket, Trophy, UserRound, X } from "lucide-react";
import { toast } from "sonner";
import clsx from "clsx";
import { useAuth } from "@/lib/hooks";
import { fmtTime, minPrice, money } from "@/lib/api";

export const ICONS = { Music, Trophy, Palette, Cpu, Briefcase };
export const CategoryIcon = ({ name, className = "h-4 w-4" }) => {
  const I = ICONS[name] ?? Music;
  return <I className={className} />;
};

export function Logo() {
  return (
    <Link to="/" className="text-xl font-extrabold tracking-tight">
      Event<span className="text-brand-600">Pro</span>
    </Link>
  );
}

export function SearchBox({ className, autoFocus }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  return (
    <form
      role="search"
      className={clsx("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        navigate(`/events${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      }}
    >
      <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus={autoFocus} aria-label="Search events" placeholder="Search events, artists, venues..." className="w-full rounded-full border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100" />
    </form>
  );
}

export function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const link = ({ isActive }) => clsx("relative py-5 text-sm font-medium transition hover:text-brand-600", isActive ? "text-brand-600 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:bg-brand-600" : "text-ink");
  return (
    <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/90 backdrop-blur">
      <div className="container flex h-16 items-center gap-8">
        <Logo />
        <nav className="hidden items-center gap-6 md:flex" aria-label="Main">
          <NavLink to="/" end className={link}>Home</NavLink>
          <NavLink to="/categories" className={link}>Category</NavLink>
          <NavLink to="/events" className={link}>Events</NavLink>
          <NavLink to="/explore" className={link}>Explore</NavLink>
        </nav>
        <SearchBox className="ml-auto hidden w-full max-w-sm lg:block" />
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          {user ? (
            <>
              {user.role === "admin" && <Link to="/admin" className="btn-outline hidden py-2 sm:inline-flex"><LayoutDashboard className="h-4 w-4" />Switch to Admin</Link>}
              <Link to="/favourites" className="btn-ghost p-2" aria-label="Favourites"><Heart className="h-5 w-5" /></Link>
              <Link to="/my-tickets" className="btn-ghost p-2" aria-label="My tickets"><Ticket className="h-5 w-5" /></Link>
              <button onClick={() => { logout(); toast("Signed out"); }} className="btn-ghost p-2" aria-label="Sign out"><LogOut className="h-5 w-5" /></button>
            </>
          ) : (
            <Link to="/login" className="btn-outline py-2"><UserRound className="h-4 w-4" />Sign in</Link>
          )}
          <button className="btn-ghost p-2 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu" aria-expanded={open}>{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
      </div>
      {open && (
        <div className="border-t md:hidden">
          <div className="container flex flex-col gap-1 py-3" onClick={() => setOpen(false)}>
            <SearchBox className="mb-2" />
            {[["Home", "/"], ["Category", "/categories"], ["Events", "/events"], ["Explore", "/explore"]].map(([l, to]) => (
              <Link key={to} to={to} className="rounded-lg px-3 py-2 font-medium hover:bg-slate-50">{l}</Link>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  return (
    <footer className="mt-24 border-t border-slate-100 bg-white">
      <div className="container flex flex-col items-center justify-between gap-3 py-8 text-sm text-slate-500 sm:flex-row">
        <Logo />
        <span>Discover. Book. Experience. © {new Date().getFullYear()} EventPro</span>
      </div>
    </footer>
  );
}

export function EventCard({ event }) {
  const { user, isFavourite, toggleFavourite } = useAuth();
  const navigate = useNavigate();
  const d = new Date(event.startsAt);
  const fav = isFavourite(event._id);
  const left = event.capacity - event.sold;
  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-lg">
      <div className="relative h-44 overflow-hidden bg-ink">
        <img src={event.image} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        <div className="absolute left-3 top-3 rounded-lg bg-white px-2.5 py-1 text-center leading-tight shadow">
          <div className="text-[10px] font-bold uppercase text-brand-600">{d.toLocaleString("en", { month: "short" })}</div>
          <div className="text-lg font-extrabold">{d.getDate()}</div>
        </div>
        <button
          onClick={async () => {
            if (!user) return navigate("/login");
            const now = await toggleFavourite(event._id);
            toast.success(now ? "Added to favourites" : "Removed from favourites");
          }}
          aria-label={fav ? "Remove from favourites" : "Add to favourites"}
          aria-pressed={fav}
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 shadow transition hover:scale-110"
        >
          <Heart className={clsx("h-4 w-4", fav ? "fill-rose-500 text-rose-500" : "text-slate-600")} />
        </button>
        {left > 0 && left <= 20 && <span className="absolute bottom-3 left-3 rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-semibold text-white">Only {left} left</span>}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <span className="w-fit rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-600">{event.category?.name}</span>
        <h3 className="mt-2 text-lg font-bold leading-snug">{event.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-slate-500">{event.description}</p>
        <div className="mt-3 space-y-1 text-xs text-slate-500">
          <div className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5 text-brand-600" />{event.venue?.name}</div>
          <div className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-brand-600" />{fmtTime(event.startsAt)}</div>
        </div>
        <div className="mt-3 font-bold">{money(minPrice(event))}</div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Link to={`/events/${event.slug}`} className="btn-outline">View Event</Link>
          <Link to={`/events/${event.slug}#tickets`} className="btn-primary">Book Ticket</Link>
        </div>
      </div>
    </article>
  );
}

export function CardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="skeleton h-44 rounded-none" />
      <div className="space-y-3 p-5"><div className="skeleton h-4 w-16" /><div className="skeleton h-5 w-3/4" /><div className="skeleton h-3 w-full" /><div className="skeleton h-9 w-full" /></div>
    </div>
  );
}

export function useDebounce(value, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
