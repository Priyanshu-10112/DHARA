import { currentUser } from './services/workflow';
import { Suspense, lazy, useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Outlet, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { USE_APPLICATION_API, WORKFLOW_REVIEW_ROLES } from './config/env';
import ApplicationList from './components/application/ApplicationList';
import ApplicationReport from './components/application/ApplicationReport';
import Navbar from './components/layout/Navbar';
import CaseData from './components/layout/CaseData';
import { USE_MOCK } from './config/env';
import Footer from './components/layout/Footer';
import ScrollToTop from './components/ScrollToTop';
import { ToastProvider } from './components/ui/Toast';
import { LanguageProvider } from './components/i18n/LanguageProvider';
import ChatbotWidget from './components/ui/ChatbotWidget';
import { ROLE_DASHBOARD } from './mock/users';
import { DEMO_USER_CHANGED, readDemoUser, storeDemoUser } from './services/demoUserStorage';
import { restoreDemoUser } from './services/userService';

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
const PersistentMapView = lazy(() => import('./pages/Citizen/PersistentMapView'));
const TrackApplication  = lazy(() => import('./pages/Citizen/TrackApplication'));
const CompensationPage  = lazy(() => import('./pages/CompensationPage'));
const FinancialCasePage = lazy(() => import('./pages/FinancialCasePage'));
const MyCompensationPage = lazy(() => import('./pages/MyCompensationPage'));
const GrievancePage     = lazy(() => import('./pages/GrievancePage'));
const GrievanceRegister = lazy(() => import('./pages/GrievanceRegister'));
const GrievanceDetail   = lazy(() => import('./pages/GrievanceDetail'));
const GrievanceTracking = lazy(() => import('./pages/GrievanceTracking'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const ReportsPage       = lazy(() => import('./pages/ReportsPage'));

// ── Pages that use the selected demonstration role — lazy ──────────────
const ApplyAcquisition = lazy(() => import('./pages/Citizen/ApplyAcquisition'));
const CaseDetail       = lazy(() => import('./pages/Officer/CaseDetail'));
const EarlyWarning     = lazy(() => import('./pages/EarlyWarning'));
const FieldWorks       = lazy(() => import('./pages/Office/FieldWorks'));
const PersistentFieldWorks = lazy(() => import('./pages/Office/PersistentFieldWorks'));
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
// ProtectedRoute preserves the original demonstration navigation rules.
// ---------------------------------------------------------------------------
function ProtectedRoute({ children, requiredRoles }) {
  const user = readDemoUser();
  if (!user?.role) return <Navigate to="/login" replace />;
  if (requiredRoles && !requiredRoles.includes(user.role)) {
    return <Navigate to={ROLE_DASHBOARD[user.role] || '/'} replace />;
  }
  return children;
}

// /dashboard → redirect to the logged-in user's role dashboard
function DashboardRedirect() {
  const user = readDemoUser();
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

function LandMap() {
  const [params] = useSearchParams();
  return USE_APPLICATION_API && !params.has('align') && !params.has('city') ? S(PersistentMapView) : S(MapView);
}

function TrackingDetails() {
  const { id } = useParams();
  // Legacy mock links from maps and notices still open the original standalone report.
  return USE_APPLICATION_API && (/^\d+$/.test(id) || id.startsWith('DHARA-'))
    ? <ApplicationReport />
    : S(TrackApplication);
}


function Layout() {
  const [user, setUser] = useState(readDemoUser);
  const [restoring, setRestoring] = useState(() => Boolean(readDemoUser().id));

  useEffect(() => {
    const controller = new AbortController();
    const saved = readDemoUser();
    const sync = () => {
      controller.abort();
      setUser(readDemoUser());
      setRestoring(false);
    };

    window.addEventListener(DEMO_USER_CHANGED, sync);
    if (saved.id) {
      restoreDemoUser(saved, controller.signal)
        .then((selected) => {
          if (!controller.signal.aborted) storeDemoUser(selected);
        })
        .catch(() => {
          // Keep a previously confirmed selection when the API is temporarily unavailable.
          if (!controller.signal.aborted && !saved.source) storeDemoUser(null);
        })
        .finally(() => {
          if (!controller.signal.aborted) setRestoring(false);
        });
    } else if (localStorage.getItem('user') !== null) {
      storeDemoUser(null);
    }

    return () => {
      controller.abort();
      window.removeEventListener(DEMO_USER_CHANGED, sync);
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar user={user} />
      <main id="main" className="flex-1">
        {restoring ? <PageLoader /> : <Outlet />}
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
          <Route path="/map"      element={<LandMap />} />
          <Route path="/track"    element={USE_APPLICATION_API ? <ApplicationList /> : <TrackList />} />
          <Route path="/track/:id"              element={<TrackingDetails />} />
          <Route path="/track/:id/compensation" element={USE_APPLICATION_API ? S(FinancialCasePage) : S(CompensationPage)} />
          <Route path="/compensation/my" element={<ProtectedRoute requiredRoles={['citizen']}>{S(MyCompensationPage)}</ProtectedRoute>} />
          <Route path="/grievances" element={S(GrievanceRegister)} />
          <Route path="/grievances/track" element={S(GrievanceTracking)} />
          <Route path="/grievances/detail/:reference" element={S(GrievanceDetail)} />
          <Route path="/grievances/:appId" element={USE_APPLICATION_API ? S(GrievanceRegister) : S(GrievancePage)} />
          <Route path="/dashboard/citizen" element={<ProtectedRoute requiredRoles={['citizen']}>{S(GrievanceRegister)}</ProtectedRoute>} />
          <Route path="/notifications"          element={S(NotificationsPage)} />
          <Route path="/reports"                element={S(ReportsPage)} />

          {/* ════════════════════════════════════════════
              DEMONSTRATION ROLE ROUTES
              ════════════════════════════════════════════ */}
          <Route path="/apply" element={
            <ProtectedRoute requiredRoles={['lrb','pia']}>
              {S(ApplyAcquisition)}
            </ProtectedRoute>
          } />
          <Route path="/officer/cases/:id" element={
            <ProtectedRoute requiredRoles={USE_APPLICATION_API ? WORKFLOW_REVIEW_ROLES : ['lao','district','central','state','rr','policy']}>
              {USE_APPLICATION_API ? <ApplicationReport officer /> : S(CaseDetail)}
            </ProtectedRoute>
          } />
          <Route path="/early-warning" element={
            <ProtectedRoute requiredRoles={['lao','district','state','central','policy']}>
              {S(EarlyWarning)}
            </ProtectedRoute>
          } />
          <Route path="/field" element={
            <ProtectedRoute requiredRoles={USE_APPLICATION_API ? ['lao','district','rr','pia','state','lrb'] : ['lao','district']}>
              {USE_APPLICATION_API ? S(PersistentFieldWorks) : S(FieldWorks)}
            </ProtectedRoute>
          } />
          <Route path="/officer" element={
            <ProtectedRoute requiredRoles={USE_APPLICATION_API ? WORKFLOW_REVIEW_ROLES : ['lao','district']}>
              {USE_APPLICATION_API ? <ApplicationList officer titleKey="officerDashboard.title" /> : S(OfficerDashboard)}
            </ProtectedRoute>
          } />
          <Route path="/admin" element={
            <ProtectedRoute requiredRoles={['central','policy']}>
              {S(AdminDashboard)}
            </ProtectedRoute>
          } />

          {/* ════════════════════════════════════════════
              ROLE DASHBOARDS
              ════════════════════════════════════════════ */}
          <Route path="/dashboard" element={<DashboardRedirect />} />
          <Route path="/dashboard/lrb"      element={<ProtectedRoute requiredRoles={['lrb']}>{USE_APPLICATION_API ? <ApplicationList mine titleKey="lrbDashboard.title" /> : S(LRBDashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/lao"      element={<ProtectedRoute requiredRoles={['lao']}>{USE_APPLICATION_API ? <ApplicationList officer titleKey="laoDashboard.title" /> : S(LAODashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/district" element={<ProtectedRoute requiredRoles={['district']}>{USE_APPLICATION_API ? <ApplicationList officer titleKey="districtDashboard.title" /> : S(DistrictDashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/state"    element={<ProtectedRoute requiredRoles={['state']}>{S(StateDashboard)}{USE_APPLICATION_API && <ApplicationList officer embedded />}</ProtectedRoute>} />
          <Route path="/dashboard/central"  element={<ProtectedRoute requiredRoles={['central']}>{S(CentralDashboard)}{USE_APPLICATION_API && <ApplicationList officer embedded />}</ProtectedRoute>} />
          <Route path="/dashboard/rr"       element={<ProtectedRoute requiredRoles={['rr']}>{USE_APPLICATION_API ? <ApplicationList officer titleKey="rrDashboard.title" /> : S(RRDashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/pia"      element={<ProtectedRoute requiredRoles={['pia']}>{USE_APPLICATION_API ? <>
            <ApplicationList mine titleKey="piaDashboard.title" />
            <ApplicationList officer embedded />
          </> : S(PIADashboard)}</ProtectedRoute>} />
          <Route path="/dashboard/policy"   element={<ProtectedRoute requiredRoles={['policy']}>{S(PolicyDashboard)}{USE_APPLICATION_API && <ApplicationList officer embedded />}</ProtectedRoute>} />

          <Route path="*" element={<NotFound />} />
        </Route>
        </Routes>
      </ToastProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}
