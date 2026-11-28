import bcrypt from "bcryptjs";
import { Activity, Booking, Category, Event, User, Venue } from "./models/index.js";
import { slugify } from "./lib/http.js";

/** Demo accounts — local test data only (documented in the README). */
export const DEMO_PASSWORD = "demo1234";

const day = (n, h = 20, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(h, m, 0, 0);
  return d;
};

export async function seed() {
  if (await User.exists({})) return;
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const [admin, user] = await User.create([
    { name: "Event Admin", email: "admin@demo.test", password: hash, role: "admin" },
    { name: "Sara Hassan", email: "user@demo.test", password: hash },
  ]);

  const cats = await Category.create([
    { name: "Music", slug: "music", icon: "Music", description: "Concerts, jazz nights and live sets." },
    { name: "Sport", slug: "sport", icon: "Trophy", description: "Matches, races and fan experiences." },
    { name: "Art", slug: "art", icon: "Palette", description: "Exhibitions, fairs and workshops." },
    { name: "Tech", slug: "tech", icon: "Cpu", description: "Summits, meetups and hackathons." },
    { name: "Business", slug: "business", icon: "Briefcase", description: "Networking and founder events." },
  ]);
  const c = Object.fromEntries(cats.map((x) => [x.slug, x._id]));

  const venues = await Venue.create([
    { name: "Cairo Opera House", city: "Cairo", address: "Gezira, Zamalek", capacity: 1200, status: "active" },
    { name: "The Velvet Lounge", city: "Cairo", address: "26th of July St, Zamalek", capacity: 300, status: "active" },
    { name: "City Museum of Art", city: "Alexandria", address: "Fouad St, Alexandria", capacity: 600, status: "active" },
    { name: "Grand Plaza Convention Center", city: "Cairo", address: "New Cairo, 5th Settlement", capacity: 2500, status: "active" },
    { name: "Tech Park Auditorium", city: "Giza", address: "Smart Village, Giza", capacity: 900, status: "active" },
    { name: "National Stadium", city: "Cairo", address: "Nasr City", capacity: 60000, status: "active" },
    { name: "Innovation Hub", city: "Alexandria", address: "Corniche Rd, Alexandria", capacity: 250, status: "pending" },
  ]);
  const v = Object.fromEntries(venues.map((x) => [x.name, x._id]));

  const std = (price, qty, sold = 0) => ({ name: "Standard Ticket", description: "General admission with access to the main event.", price, quantity: qty, sold });
  const vip = (price, qty, sold = 0) => ({ name: "VIP Ticket", description: "Premium seating, exclusive lounge access and perks.", price, quantity: qty, sold });

  const events = [
    ["Soul & Jazz Night", "music", "Cairo Opera House", day(4), "An unforgettable evening of soulful melodies and smooth jazz performances.", "top", [std(20, 240, 182), vip(65, 60, 48)]],
    ["Midnight Jazz Collective", "music", "The Velvet Lounge", day(9, 20), "An intimate night of smooth jazz and improvisation.", "normal", [std(45, 250, 120), vip(90, 40, 31)]],
    ["Modern Expressions Art Fair", "art", "City Museum of Art", day(2, 10), "Showcasing contemporary works from emerging regional artists.", "normal", [std(0, 400, 160)]],
    ["Global Tech Innovators Summit", "tech", "Grand Plaza Convention Center", day(12, 9), "Connect with industry leaders and explore the latest in AI and technology.", "top", [std(99, 1500, 640), vip(249, 200, 120)]],
    ["Cybersecurity World Summit", "tech", "Tech Park Auditorium", day(21, 10), "Deep dive into the future of digital defense, cloud, and security.", "normal", [std(89, 700, 210)]],
    ["Champions League Final 2026 Screening", "sport", "National Stadium", day(16, 19, 30), "A thrilling sports experience with fans, energy, and live entertainment.", "top", [std(120, 20000, 9400), vip(300, 500, 340)]],
    ["Street Art Weekend", "art", "City Museum of Art", day(6, 12), "Live murals, workshops and talks with street artists.", "normal", [std(15, 300, 90)]],
    ["Cairo Night Run", "sport", "National Stadium", day(27, 21), "A 10K night run through the city with live DJs at the finish line.", "normal", [std(25, 3000, 1200)]],
    ["Indie Rock Live", "music", "The Velvet Lounge", day(1, 21), "Three local indie bands, one loud night.", "normal", [std(30, 280, 279)]],
    ["Founder Meetup", "business", "Grand Plaza Convention Center", day(33, 18), "Pitch practice, investor office hours and networking.", "normal", [std(0, 200)]],
    ["Product Design Day", "tech", "Tech Park Auditorium", day(40, 10), "Talks and workshops on product design, research and UX writing.", "normal", [std(60, 500, 80)]],
    ["Classical Strings Evening", "music", "Cairo Opera House", day(45, 19), "A chamber orchestra performs Vivaldi, Bach and Elgar.", "normal", [std(35, 800, 120), vip(80, 100, 22)]],
  ];

  const created = await Event.create(
    events.map(([title, cat, venue, startsAt, description, priority, tickets]) => ({
      title,
      slug: slugify(title),
      category: c[cat],
      venue: v[venue],
      startsAt,
      description,
      priority,
      tickets,
      about: `${title} brings together guests for a one-of-a-kind experience in a premium venue. Enjoy great atmosphere, curated organization, and unforgettable moments.`,
    })),
  );
  await Event.create({
    title: "Winter Gala (draft)",
    slug: "winter-gala-draft",
    category: c.music,
    venue: v["Cairo Opera House"],
    startsAt: day(60),
    description: "Draft event that isn't visible to users yet.",
    status: "draft",
    tickets: [std(50, 300)],
  });

  await Booking.create({ user: user._id, event: created[0]._id, ticketId: created[0].tickets[0]._id, ticketName: "Standard Ticket", price: 20, code: "EP-DEMO0001" });
  await User.updateOne({ _id: user._id }, { $set: { favourites: [created[3]._id, created[5]._id] } });
  await Activity.create([
    { kind: "venue", message: "Innovation Hub was submitted for approval" },
    { kind: "event", message: "Midnight Jazz Collective schedule was updated" },
    { kind: "booking", message: `${user.name} booked a Standard Ticket for ${created[0].title}` },
  ]);
  return { admin, user };
}
