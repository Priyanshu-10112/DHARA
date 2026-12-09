import { currentUser } from './services/workflow';
import { Suspense, lazy, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Outlet, Navigate } from 'react-router-dom';
import Navbar from './components/layout/Navbar';
import CaseData from './components/layout/CaseData';
import { USE_MOCK } from './config/env';
import Footer from './components/layout/Footer';
import ScrollToTop from './components/ScrollToTop';
import { ToastProvider } from './components/ui/Toast';
import { LanguageProvider } from './components/i18n/LanguageProvider';
import ChatbotWidget from './components/ui/ChatbotWidget';
import { ROLE_DASHBOARD } from './mock/users';

// Static pages (always in initial bundle)
import Home from './pages/Home/Home';
import About from './pages/About/About';
import Help from './pages/Help/Help';
import Contact from './pages/Contact/Contact';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import TrackList from './pages/Citizen/TrackList';
import NotFound from './pages/NotFound';

// ── PUBLIC pages — lazy (no login required) ──────────────────────────────
const MapView           = lazy(() => import('./pages/Citizen/MapView'));
const TrackApplication  = lazy(() => import('./pages/Citizen/TrackApplication'));
const CompensationPage  = lazy(() => import('./pages/CompensationPage'));
const GrievancePage     = lazy(() => import('./pages/GrievancePage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const ReportsPage       = lazy(() => import('./pages/ReportsPage'));

// ── AUTHENTICATED pages — lazy ────────────────────────────────────────────
// TODO (Backend): Replace ProtectedRoute localStorage check with Spring
//   Security + JWT validation. localStorage is NOT a security boundary —
//   it only prevents accidental navigation. Real RBAC must be enforced
//   server-side once the backend is live.
const ApplyAcquisition = lazy(() => import('./pages/Citizen/ApplyAcquisition'));
const CaseDetail       = lazy(() => import('./pages/Officer/CaseDetail'));
const EarlyWarning     = lazy(() => import('./pages/EarlyWarning'));
const FieldWorks       = lazy(() => import('./pages/Office/FieldWorks'));
const OfficerDashboard = lazy(() => import('./pages/Officer/OfficerDashboard'));
const AdminDashboard   = lazy(() => import('./pages/Admin/AdminDashboard'));

// ── Role dashboards — lazy (authenticated) ────────────────────────────────
const LRBDashboard      = lazy(() => import('./pages/dashboards/LRBDashboard'));
const LAODashboard      = lazy(() => import('./pages/dashboards/LAODashboard'));
const DistrictDashboard = lazy(() => import('./pages/dashboards/DistrictDashboard'));
const StateDashboard    = lazy(() => import('./pages/dashboards/StateDashboard'));
const CentralDashboard  = lazy(() => import('./pages/dashboards/CentralDashboard'));
const RRDashboard       = lazy(() => import('./pages/dashboards/RRDashboard'));
const PIADashboard      = lazy(() => import('./pages/dashboards/PIADashboard'));
const PolicyDashboard   = lazy(() => import('./pages/dashboards/PolicyDashboard'));

// ---------------------------------------------------------------------------
// ProtectedRoute — FRONTEND-ONLY guard. NOT a real security boundary.
// TODO (Backend): Remove and replace with server-side JWT enforcement.
// ---------------------------------------------------------------------------
function ProtectedRoute({ children, requiredRoles }) {
  const user = currentUser();
  if (!user?.role) return <Navigate to="/login" replace />;
  if (requiredRoles && !requiredRoles.includes(user.role)) {
    return <Navigate to={ROLE_DASHBOARD[user.role] || '/'} replace />;
  }
  return children;
}

// /dashboard → redirect to the logged-in user's role dashboard
function DashboardRedirect() {
  const user = currentUser();
  return <Navigate to={ROLE_DASHBOARD[user?.role] || '/login'} replace />;
}

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="w-10 h-10 rounded-full border-4 border-navy/10 border-t-navy animate-spin" />
    </div>
  );
}

const S = (C) => <Suspense fallback={<PageLoader />}><C /></Suspense>;

function Layout() {
  const [user, setUser] = useState(() => currentUser());

  // Re-read user from localStorage whenever login/logout happens
  useEffect(() => {
    const sync = () => setUser(currentUser());
    window.addEventListener('dhara:authchange', sync);
    return () => window.removeEventListener('dhara:authchange', sync);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} />
      <main id="main" className="flex-1">
        {USE_MOCK ? <Outlet /> : <CaseData user={user}><Outlet /></CaseData>}
      </main>
      <Footer role={user.role} />
      <ChatbotWidget />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
      <ToastProvider>
        <ScrollToTop />
        <Routes>
        <Route element={<Layout />}>

          {/* ════════════════════════════════════════════
              PUBLIC ROUTES — no login required
              ════════════════════════════════════════════ */}
          <Route path="/"         element={<Home />} />
          <Route path="/about"    element={<About />} />
          <Route path="/help"     element={<Help />} />
          <Route path="/contact"  element={<Contact />} />
          <Route path="/login"    element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/map"      element={S(MapView)} />
          <Route path="/track"    element={<TrackList />} />
          <Route path="/track/:id"              element={S(TrackApplication)} />
          <Route path="/track/:id/compensation" element={S(CompensationPage)} />
          <Route path="/grievances/:appId"      element={S(GrievancePage)} />
          <Route path="/notifications"          element={S(NotificationsPage)} />
          <Route path="/reports"                element={S(ReportsPage)} />

          {/* ════════════════════════════════════════════
              AUTHENTICATED ROUTES
              Frontend guard only — TODO: enforce via backend JWT
              ════════════════════════════════════════════ */}
          <Route path="/apply" element={
            <ProtectedRoute requiredRoles={['lrb','pia']}>
              {S(ApplyAcquisition)}
            </ProtectedRoute>
          } />
          <Route path="/officer/cases/:id" element={
            <ProtectedRoute requiredRoles={['lao','district','central','state','rr','policy','lrb','pia']}>
              {S(CaseDetail)}
            </ProtectedRoute>
          } />
          <Route path="/early-warning" element={
            <ProtectedRoute requiredRoles={['lao','district','state','central','policy']}>
              {S(EarlyWarning)}
            </ProtectedRoute>
          } />
          <Route path="/field" element={
            <ProtectedRoute requiredRoles={['lao','district']}>
              {S(FieldWorks)}
            </ProtectedRoute>
          } />
          <Route path="/officer" element={
            <ProtectedRoute requiredRoles={['lao','district']}>
              {S(OfficerDashboard)}
            </ProtectedRoute>
          } />
          <Route path="/admin" element={
            <ProtectedRoute requiredRoles={['central','policy']}>
              {S(AdminDashboard)}
            </ProtectedRoute>
          } />

          {/* ════════════════════════════════════════════
              ROLE DASHBOARDS — authenticated
              ════════════════════════════════════════════ */}
          <Route path="/dashboard" element={<DashboardRedirect />} />
          <Route path="/dashboard/lrb"      element={<ProtectedRoute requiredRoles={['lrb']}>{S(LRBDashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/lao"      element={<ProtectedRoute requiredRoles={['lao']}>{S(LAODashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/district" element={<ProtectedRoute requiredRoles={['district']}>{S(DistrictDashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/state"    element={<ProtectedRoute requiredRoles={['state']}>{S(StateDashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/central"  element={<ProtectedRoute requiredRoles={['central']}>{S(CentralDashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/rr"       element={<ProtectedRoute requiredRoles={['rr']}>{S(RRDashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/pia"      element={<ProtectedRoute requiredRoles={['pia']}>{S(PIADashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/policy"   element={<ProtectedRoute requiredRoles={['policy']}>{S(PolicyDashboard)}</ProtectedRoute>} />

          <Route path="*" element={<NotFound />} />
        </Route>
        </Routes>
      </ToastProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}
