import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import ProtectedRoute from './auth/ProtectedRoute.jsx';
import { useAuth } from './auth/AuthContext.jsx';
import Login from './auth/Login.jsx';
import Signup from './auth/Signup.jsx';
import DashboardLayout from './dashboard/DashboardLayout.jsx';
import Home from './home/Home.jsx';
import NotFound from './shared/NotFound.jsx';

const Dashboard = lazy(() => import('./dashboard/Dashboard.jsx'));
const Insights = lazy(() => import('./dashboard/Insights.jsx'));
const Transactions = lazy(() => import('./transactions/Transactions.jsx'));
const Budgets = lazy(() => import('./budgets/Budgets.jsx'));
const Goals = lazy(() => import('./goals/Goals.jsx'));
const Groups = lazy(() => import('./groups/Groups.jsx'));
const GroupDetail = lazy(() => import('./groups/GroupDetail.jsx'));
const Profile = lazy(() => import('./profile/Profile.jsx'));
const ReceiptVault = lazy(() => import('./receipts/ReceiptVault.jsx'));
const BillsSubscriptions = lazy(() => import('./bills/BillsSubscriptions.jsx'));
const FinancialNews = lazy(() => import('./news/FinancialNews.jsx'));
const Reports = lazy(() => import('./reports/Reports.jsx'));

function WithUser({ page: Page }) {
  const { user } = useAuth();
  return <Page user={user} />;
}

export default function App() {
  return (
    <Suspense fallback={<div className="page-loading">Loading...</div>}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/budgets" element={<Budgets />} />
            <Route path="/goals" element={<Goals />} />
            <Route path="/groups" element={<Groups />} />
            <Route path="/groups/:id" element={<GroupDetail />} />
            <Route path="/insights" element={<Insights />} />
          </Route>
          <Route path="/profile" element={<Profile />} />
          <Route path="/receipts" element={<WithUser page={ReceiptVault} />} />
          <Route path="/bills-subscriptions" element={<WithUser page={BillsSubscriptions} />} />
          <Route path="/financial-news" element={<WithUser page={FinancialNews} />} />
          <Route path="/reports" element={<WithUser page={Reports} />} />
        </Route>
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
  );
}
