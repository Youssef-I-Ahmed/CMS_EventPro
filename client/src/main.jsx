import { StrictMode, lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider, useAuth } from "@/lib/hooks";
import { Footer, Navbar } from "@/components/ui";
import { Home } from "@/pages/public";
import "./index.css";

const publicPages = () => import("@/pages/public");
const accountPages = () => import("@/pages/account");
const adminPages = () => import("@/pages/admin/Admin");
const named = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })));

const Events = named(publicPages, "Events");
const EventDetail = named(publicPages, "EventDetail");
const Categories = named(publicPages, "Categories");
const Explore = named(publicPages, "Explore");
const AuthPage = named(accountPages, "AuthPage");
const MyTickets = named(accountPages, "MyTickets");
const Favourites = named(accountPages, "Favourites");
const AdminLayout = named(adminPages, "AdminLayout");
const Overview = named(adminPages, "Overview");
const Bookings = named(adminPages, "Bookings");
const Venues = named(adminPages, "Venues");

function Shell() {
  return (
    <>
      <Navbar />
      <main className="min-h-[70vh]"><Outlet /></main>
      <Footer />
    </>
  );
}

function Protected({ admin }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (admin && user.role !== "admin") return <Navigate to="/" replace />;
  return <Outlet />;
}

function NotFound() {
  return (
    <div className="container py-24 text-center">
      <p className="font-mono text-brand-600">404</p>
      <h1 className="mt-2 text-3xl font-extrabold">This event doesn't exist (yet).</h1>
      <Link to="/events" className="btn-primary mt-6">Browse events</Link>
    </div>
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<div className="min-h-screen" />}>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<Home />} />
              <Route path="events" element={<Events />} />
              <Route path="events/:slug" element={<EventDetail />} />
              <Route path="categories" element={<Categories />} />
              <Route path="explore" element={<Explore />} />
              <Route path="login" element={<AuthPage mode="login" />} />
              <Route path="register" element={<AuthPage mode="register" />} />
              <Route element={<Protected />}>
                <Route path="my-tickets" element={<MyTickets />} />
                <Route path="favourites" element={<Favourites />} />
              </Route>
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route element={<Protected admin />}>
              <Route path="dashboard" element={<Navigate to="/admin" replace />} />
              <Route path="admin" element={<AdminLayout />}>
                <Route index element={<Overview />} />
                <Route path="bookings" element={<Bookings />} />
                <Route path="venues" element={<Venues />} />
              </Route>
            </Route>
          </Routes>
        </Suspense>
        <Toaster position="top-right" richColors closeButton />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
