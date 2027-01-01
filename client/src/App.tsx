import { lazy, Suspense } from "react";
import { Routes, Route } from "react-router-dom";
import Home from "./pages/Home.tsx";
import ProtectedRoute from "./components/ProtectedRoute.tsx";
import ErrorBoundary from "./components/ErrorBoundary.tsx";
import Loader from "./components/Loader.tsx";
import RouteEffects from "./components/RouteEffects.tsx";
import ServerWakeNotice from "./components/ServerWakeNotice.tsx";
import SkipLink from "./components/SkipLink.tsx";
import DemoBanner from "./components/DemoBanner.tsx";
import { infoPages, type InfoPageKey } from "./assets/infoPages.ts";
import { Toaster } from "react-hot-toast";

const Search = lazy(() => import("./pages/Search.tsx"));
const RestaurantDetail = lazy(() => import("./pages/RestaurantDetail.tsx"));
const BookingConfirmation = lazy(() => import("./pages/BookingConfirmation.tsx"));
const Dashboard = lazy(() => import("./pages/Dashboard.tsx"));
const OwnerDashboard = lazy(() => import("./pages/owner/OwnerDashboard.tsx"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard.tsx"));
const ConfirmEmail = lazy(() => import("./pages/ConfirmEmail.tsx"));
const ResetPassword = lazy(() => import("./pages/ResetPassword.tsx"));
const InfoPage = lazy(() => import("./pages/InfoPage.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));

export default function App() {
    return (
        <>
            <Toaster
                position="bottom-right"
                toastOptions={{
                    style: {
                        background: "#1a1c1c",
                        color: "#ffffff",
                        fontFamily: "var(--font-body)",
                        fontSize: "12px",
                        letterSpacing: "0.02em",
                        borderRadius: "4px",
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                    },
                }}
            />
            <SkipLink />
            <RouteEffects />
            <ErrorBoundary>
                <Suspense fallback={<Loader text="Loading..." />}>
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/search" element={<Search />} />
                        <Route path="/restaurant/:slug" element={<RestaurantDetail />} />
                        <Route
                            path="/booking/:slug"
                            element={
                                <ProtectedRoute>
                                    <BookingConfirmation />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/dashboard"
                            element={
                                <ProtectedRoute>
                                    <Dashboard />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/owner/dashboard"
                            element={
                                <ProtectedRoute allowedRoles={["owner"]}>
                                    <OwnerDashboard />
                                </ProtectedRoute>
                            }
                        />
                        <Route
                            path="/admin/dashboard"
                            element={
                                <ProtectedRoute allowedRoles={["admin"]}>
                                    <AdminDashboard />
                                </ProtectedRoute>
                            }
                        />
                        <Route path="/confirm-email" element={<ConfirmEmail />} />
                        <Route path="/reset-password" element={<ResetPassword />} />
                        {(Object.keys(infoPages) as InfoPageKey[]).map((page) => (
                            <Route key={page} path={`/${page}`} element={<InfoPage page={page} />} />
                        ))}
                        <Route path="*" element={<NotFound />} />
                    </Routes>
                </Suspense>
            </ErrorBoundary>
            <DemoBanner />
            <ServerWakeNotice />
        </>
    );
}
