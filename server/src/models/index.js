import mongoose from "mongoose";

const { Schema, model } = mongoose;

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    favourites: [{ type: Schema.Types.ObjectId, ref: "Event" }],
  },
  { timestamps: true },
);

const categorySchema = new Schema({
  name: { type: String, required: true, unique: true, trim: true },
  slug: { type: String, required: true, unique: true },
  icon: { type: String, required: true }, // lucide icon name used by the client
  description: { type: String, default: "" },
});

const venueSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ["pending", "active"], default: "pending" },
  },
  { timestamps: true },
);

const ticketTypeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    price: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    sold: { type: Number, default: 0, min: 0 },
  },
  { _id: true },
);

const eventSchema = new Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true },
    description: { type: String, required: true, trim: true },
    about: { type: String, default: "" },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    venue: { type: Schema.Types.ObjectId, ref: "Venue", required: true },
    startsAt: { type: Date, required: true },
    image: { type: String, default: "/stage.png" },
    priority: { type: String, enum: ["top", "normal"], default: "normal" },
    status: { type: String, enum: ["draft", "published", "cancelled"], default: "published" },
    tickets: { type: [ticketTypeSchema], validate: (v) => v.length > 0 },
  },
  { timestamps: true },
);
eventSchema.index({ status: 1, startsAt: 1 });
eventSchema.index({ title: "text", description: "text" });
eventSchema.virtual("minPrice").get(function minPrice() {
  return Math.min(...this.tickets.map((t) => t.price));
});
eventSchema.virtual("capacity").get(function capacity() {
  return this.tickets.reduce((s, t) => s + t.quantity, 0);
});
eventSchema.virtual("sold").get(function sold() {
  return this.tickets.reduce((s, t) => s + t.sold, 0);
});
eventSchema.set("toJSON", { virtuals: true });

const bookingSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    event: { type: Schema.Types.ObjectId, ref: "Event", required: true },
    ticketId: { type: Schema.Types.ObjectId, required: true },
    ticketName: { type: String, required: true },
    price: { type: Number, required: true },
    status: { type: String, enum: ["confirmed", "cancelled"], default: "confirmed" },
    code: { type: String, required: true },
  },
  { timestamps: true },
);
// Business rule: one active ticket per user per event (enforced by the database, not just the UI).
bookingSchema.index({ user: 1, event: 1 }, { unique: true, partialFilterExpression: { status: "confirmed" } });

const activitySchema = new Schema(
  {
    kind: { type: String, required: true },
    message: { type: String, required: true },
  },
  { timestamps: true },
);

export const User = model("User", userSchema);
export const Category = model("Category", categorySchema);
export const Venue = model("Venue", venueSchema);
export const Event = model("Event", eventSchema);
export const Booking = model("Booking", bookingSchema);
export const Activity = model("Activity", activitySchema);
