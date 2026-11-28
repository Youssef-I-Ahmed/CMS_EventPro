import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { Activity, Booking, Category, Event, User, Venue } from "../models/index.js";
import { HttpError, handle, objectId, optionalAuth, requireAdmin, requireAuth, signToken, slugify } from "../lib/http.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, favourites: u.favourites });
const log = (kind, message) => Activity.create({ kind, message });

export function apiRouter() {
  const r = Router();

  // ---- Auth -------------------------------------------------------------------
  const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: true, legacyHeaders: false });
  const credentials = z.object({
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters"),
  });

  r.post("/auth/register", authLimiter, handle(async (req, res) => {
    const body = credentials.extend({ name: z.string().trim().min(2, "Name is required").max(80) }).parse(req.body);
    if (await User.exists({ email: body.email })) throw new HttpError(409, "An account with this email already exists");
    const user = await User.create({ ...body, password: await bcrypt.hash(body.password, 10) });
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  }));

  r.post("/auth/login", authLimiter, handle(async (req, res) => {
    const body = credentials.parse(req.body);
    const user = await User.findOne({ email: body.email }).select("+password");
    if (!user || !(await bcrypt.compare(body.password, user.password))) throw new HttpError(401, "Invalid email or password");
    res.json({ token: signToken(user), user: publicUser(user) });
  }));

  r.get("/auth/me", requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

  // ---- Catalogue ---------------------------------------------------------------------
  r.get("/categories", handle(async (_req, res) => {
    const [categories, counts] = await Promise.all([
      Category.find().sort("name").lean(),
      Event.aggregate([{ $match: { status: "published", startsAt: { $gte: new Date() } } }, { $group: { _id: "$category", n: { $sum: 1 } } }]),
    ]);
    const byId = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
    res.json({ categories: categories.map((c) => ({ ...c, events: byId[String(c._id)] ?? 0 })) });
  }));

  r.get("/venues", handle(async (_req, res) => {
    res.json({ venues: await Venue.find({ status: "active" }).sort("city name").lean() });
  }));

  const listQuery = z.object({
    q: z.string().trim().max(60).optional(),
    category: z.string().optional(),
    city: z.string().optional(),
    price: z.enum(["free", "paid"]).optional(),
    when: z.enum(["today", "week", "month"]).optional(),
    sort: z.enum(["newest", "date", "price"]).default("date"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(24).default(6),
  });

  r.get("/events", handle(async (req, res) => {
    const f = listQuery.parse(req.query);
    const match = { status: "published", startsAt: { $gte: new Date() } };
    if (f.q) match.$or = [{ title: new RegExp(escapeRegex(f.q), "i") }, { description: new RegExp(escapeRegex(f.q), "i") }];
    if (f.category) {
      const cat = await Category.findOne({ slug: f.category }).lean();
      match.category = cat?._id ?? null;
    }
    if (f.city) match.venue = { $in: (await Venue.find({ city: f.city }).select("_id").lean()).map((v) => v._id) };
    if (f.price === "free") match["tickets.price"] = 0;
    if (f.price === "paid") match["tickets.price"] = { $gt: 0 };
    if (f.when) {
      const end = new Date();
      if (f.when === "today") end.setHours(23, 59, 59, 999);
      if (f.when === "week") end.setDate(end.getDate() + 7);
      if (f.when === "month") end.setMonth(end.getMonth() + 1);
      match.startsAt.$lte = end;
    }

    const pipeline = [
      { $match: match },
      { $addFields: { minPrice: { $min: "$tickets.price" } } },
      { $sort: f.sort === "price" ? { minPrice: 1, startsAt: 1 } : f.sort === "newest" ? { createdAt: -1 } : { startsAt: 1 } },
    ];
    const [total, ids] = await Promise.all([
      Event.countDocuments(match),
      Event.aggregate([...pipeline, { $skip: (f.page - 1) * f.limit }, { $limit: f.limit }, { $project: { _id: 1 } }]),
    ]);
    const docs = await Event.find({ _id: { $in: ids.map((d) => d._id) } }).populate("category venue");
    const order = new Map(ids.map((d, i) => [String(d._id), i]));
    docs.sort((a, b) => order.get(String(a._id)) - order.get(String(b._id)));
    res.json({ events: docs, total, page: f.page, pages: Math.ceil(total / f.limit) });
  }));

  r.get("/events/:slug", optionalAuth, handle(async (req, res) => {
    const event = await Event.findOne({ slug: req.params.slug, status: { $ne: "draft" } }).populate("category venue");
    if (!event) throw new HttpError(404, "Event not found");
    const myBooking = req.user ? await Booking.findOne({ user: req.user._id, event: event._id, status: "confirmed" }).lean() : null;
    res.json({ event, myBooking });
  }));

  // ---- Bookings ----------------------------------------------------------------------
  r.post("/events/:slug/book", requireAuth, handle(async (req, res) => {
    const { ticketId } = z.object({ ticketId: z.string() }).parse(req.body);
    objectId(ticketId, "Ticket");
    const event = await Event.findOne({ slug: req.params.slug, status: "published" });
    if (!event) throw new HttpError(404, "Event not found");
    if (event.startsAt < new Date()) throw new HttpError(400, "This event has already started");
    if (await Booking.exists({ user: req.user._id, event: event._id, status: "confirmed" })) {
      throw new HttpError(409, "You already have a ticket for this event");
    }

    // Compare-and-swap on the ticket's `sold` counter so two buyers can't take the last seat.
    let ticket;
    for (let attempt = 0; attempt < 5; attempt++) {
      const fresh = await Event.findById(event._id).lean();
      ticket = fresh.tickets.find((t) => String(t._id) === ticketId);
      if (!ticket) throw new HttpError(404, "Ticket type not found");
      if (ticket.sold >= ticket.quantity) throw new HttpError(409, `${ticket.name} tickets are sold out`);
      const { modifiedCount } = await Event.updateOne(
        { _id: event._id, tickets: { $elemMatch: { _id: ticket._id, sold: ticket.sold } } },
        { $inc: { "tickets.$.sold": 1 } },
      );
      if (modifiedCount === 1) break;
      if (attempt === 4) throw new HttpError(409, "High demand — please try again");
    }

    try {
      const booking = await Booking.create({
        user: req.user._id,
        event: event._id,
        ticketId: ticket._id,
        ticketName: ticket.name,
        price: ticket.price,
        code: `EP-${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
      });
      await log("booking", `${req.user.name} booked a ${ticket.name} ticket for ${event.title}`);
      res.status(201).json({ booking });
    } catch (err) {
      // The unique index rejected a duplicate booking that raced past the check: give the seat back.
      await Event.updateOne({ _id: event._id, tickets: { $elemMatch: { _id: ticket._id, sold: { $gt: 0 } } } }, { $inc: { "tickets.$.sold": -1 } });
      if (err?.code === 11000) throw new HttpError(409, "You already have a ticket for this event");
      throw err;
    }
  }));

  r.get("/bookings/mine", requireAuth, handle(async (req, res) => {
    const bookings = await Booking.find({ user: req.user._id })
      .sort("-createdAt")
      .populate({ path: "event", populate: ["venue", "category"] });
    res.json({ bookings });
  }));

  r.post("/bookings/:id/cancel", requireAuth, handle(async (req, res) => {
    // Atomic transition: only the request that flips confirmed → cancelled releases the seat.
    const booking = await Booking.findOneAndUpdate(
      { _id: objectId(req.params.id, "Booking"), user: req.user._id, status: "confirmed" },
      { status: "cancelled" },
      { new: true },
    );
    if (!booking) throw new HttpError(404, "Booking not found");
    await Event.updateOne(
      { _id: booking.event, tickets: { $elemMatch: { _id: booking.ticketId, sold: { $gt: 0 } } } },
      { $inc: { "tickets.$.sold": -1 } },
    );
    res.json({ booking });
  }));

  // ---- Favourites ----------------------------------------------------------------------
  r.post("/favourites/:eventId", requireAuth, handle(async (req, res) => {
    const id = objectId(req.params.eventId, "Event");
    const has = req.user.favourites.some((f) => String(f) === id);
    // Only visible events can be favourited (removing an old favourite is always allowed).
    if (!has && !(await Event.exists({ _id: id, status: "published" }))) throw new HttpError(404, "Event not found");
    await User.updateOne({ _id: req.user._id }, has ? { $pull: { favourites: id } } : { $addToSet: { favourites: id } });
    res.json({ favourite: !has });
  }));

  r.get("/favourites", requireAuth, handle(async (req, res) => {
    const events = await Event.find({ _id: { $in: req.user.favourites }, status: { $ne: "draft" } }).populate("category venue");
    res.json({ events });
  }));

  // ---- Admin --------------------------------------------------------------------------
  const admin = Router();
  admin.use(requireAuth, requireAdmin);

  admin.get("/overview", handle(async (_req, res) => {
    // Sold seats live on each ticket type, so totals include sales made before the app tracked bookings.
    const [events, [sales], pendingVenues, recent, activity] = await Promise.all([
      Event.countDocuments(),
      Event.aggregate([
        { $unwind: "$tickets" },
        { $group: { _id: null, sold: { $sum: "$tickets.sold" }, revenue: { $sum: { $multiply: ["$tickets.sold", "$tickets.price"] } } } },
      ]),
      Venue.countDocuments({ status: "pending" }),
      Event.find().sort("-createdAt").limit(8).populate("category venue"),
      Activity.find().sort("-createdAt").limit(6).lean(),
    ]);
    res.json({ stats: { events, ticketsSold: sales?.sold ?? 0, revenue: sales?.revenue ?? 0, pendingVenues }, events: recent, activity });
  }));

  const eventInput = z.object({
    title: z.string().trim().min(3).max(120),
    description: z.string().trim().min(10).max(300),
    about: z.string().trim().max(2000).optional(),
    category: z.string(),
    venue: z.string(),
    startsAt: z.coerce.date().refine((d) => d > new Date(), "Event date must be in the future"),
    image: z.string().trim().url().or(z.literal("")).optional(),
    priority: z.enum(["top", "normal"]).default("normal"),
    status: z.enum(["draft", "published"]).default("published"),
    tickets: z
      .array(z.object({ name: z.string().trim().min(2), description: z.string().optional(), price: z.number().min(0), quantity: z.number().int().min(1) }))
      .min(1, "Add at least one ticket type"),
  });

  admin.post("/events", handle(async (req, res) => {
    const body = eventInput.parse(req.body);
    const venue = await Venue.findById(objectId(body.venue, "Venue"));
    if (!venue || venue.status !== "active") throw new HttpError(400, "Choose an active venue");
    const capacity = body.tickets.reduce((s, t) => s + t.quantity, 0);
    if (capacity > venue.capacity) throw new HttpError(400, `Tickets (${capacity}) exceed ${venue.name}'s capacity of ${venue.capacity}`);
    let slug = slugify(body.title);
    if (await Event.exists({ slug })) slug = `${slug}-${Date.now().toString(36)}`;
    const event = await Event.create({ ...body, image: body.image || undefined, slug });
    await log("event", `${event.title} was ${event.status === "draft" ? "saved as a draft" : "published"}`);
    res.status(201).json({ event });
  }));

  admin.patch("/events/:id", handle(async (req, res) => {
    const body = z.object({ status: z.enum(["draft", "published", "cancelled"]).optional(), priority: z.enum(["top", "normal"]).optional() }).parse(req.body);
    const event = await Event.findByIdAndUpdate(objectId(req.params.id, "Event"), body, { new: true }).populate("category venue");
    if (!event) throw new HttpError(404, "Event not found");
    await log("event", `${event.title} was updated`);
    res.json({ event });
  }));

  admin.delete("/events/:id", handle(async (req, res) => {
    const id = objectId(req.params.id, "Event");
    if (await Booking.exists({ event: id, status: "confirmed" })) throw new HttpError(409, "This event has bookings — cancel it instead of deleting");
    const event = await Event.findByIdAndDelete(id);
    if (!event) throw new HttpError(404, "Event not found");
    res.json({ ok: true });
  }));

  admin.get("/bookings", handle(async (_req, res) => {
    const bookings = await Booking.find().sort("-createdAt").limit(100).populate("user", "name email").populate("event", "title slug startsAt").lean();
    res.json({ bookings });
  }));

  admin.get("/venues", handle(async (_req, res) => res.json({ venues: await Venue.find().sort("-createdAt").lean() })));

  admin.post("/venues", handle(async (req, res) => {
    const body = z.object({ name: z.string().trim().min(2), city: z.string().trim().min(2), address: z.string().trim().min(4), capacity: z.number().int().min(1) }).parse(req.body);
    const venue = await Venue.create(body);
    await log("venue", `${venue.name} was submitted for approval`);
    res.status(201).json({ venue });
  }));

  admin.post("/venues/:id/approve", handle(async (req, res) => {
    const venue = await Venue.findByIdAndUpdate(objectId(req.params.id, "Venue"), { status: "active" }, { new: true });
    if (!venue) throw new HttpError(404, "Venue not found");
    await log("venue", `${venue.name} is now active`);
    res.json({ venue });
  }));

  r.use("/admin", admin);
  return r;
}
