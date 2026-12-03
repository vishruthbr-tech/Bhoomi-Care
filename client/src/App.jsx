import { Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ChatbotWidget from './components/ChatbotWidget';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import PlaceholderPage from './pages/PlaceholderPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import LabApplicationPage from './pages/LabApplicationPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import FarmerDashboardPage from './pages/FarmerDashboardPage';
import LabDashboardPage from './pages/LabDashboardPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import LabsDirectoryPage from './pages/LabsDirectoryPage';
import BookSoilTestPage from './pages/BookSoilTestPage';
import UnauthorizedPage from './pages/UnauthorizedPage';

function App() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Navbar />
      <main style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/lab-application" element={<LabApplicationPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />

          <Route
            path="/farmer/dashboard"
            element={
              <ProtectedRoute allowedRoles={['farmer']}>
                <FarmerDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/lab/dashboard"
            element={
              <ProtectedRoute allowedRoles={['lab']}>
                <LabDashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminDashboardPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/book-test"
            element={
              <ProtectedRoute allowedRoles={['farmer']}>
                <BookSoilTestPage />
              </ProtectedRoute>
            }
          />
          <Route path="/labs" element={<LabsDirectoryPage />} />
          <Route
            path="*"
            element={
              <PlaceholderPage
                title="Page Not Found"
                description="The page you requested could not be found. Return to the Smart Soil homepage."
              />
            }
          />
        </Routes>
      </main>
      <Footer />
      <ChatbotWidget />
    </div>
  );
}

export default App;
