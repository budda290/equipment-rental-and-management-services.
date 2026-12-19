
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';

import Home from './pages/Home';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Equipment from './pages/Equipment';
import ManagerDashboard from './pages/manager/ManagerDashboard';
import ManagerBookings from './pages/manager/ManagerBookings';
import MyBookings from './pages/customer/MyBookings';

function Navbar() {
  const location = useLocation();

  const hideNavbar = ['/login', '/register'].includes(location.pathname);

  if (hideNavbar) return null;

  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-dark">
      <div className="container">
        <Link className="navbar-brand fw-bold" to="/">
          EquipRent
        </Link>

        <button
          className="navbar-toggler"
          type="button"
          data-bs-toggle="collapse"
          data-bs-target="#mainNavbar"
          aria-controls="mainNavbar"
          aria-expanded="false"
          aria-label="Toggle navigation"
        >
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className="collapse navbar-collapse" id="mainNavbar">
          <div className="navbar-nav ms-auto align-items-lg-center gap-lg-2">
            <Link className="nav-link" to="/">Home</Link>
            <Link className="nav-link" to="/equipment">Equipment</Link>
            <Link className="nav-link" to="/my-bookings">My Bookings</Link>
            <Link className="nav-link" to="/manager">Manager Dashboard</Link>
            <Link className="nav-link" to="/manager/bookings">Manage Bookings</Link>
            <Link className="btn btn-outline-light btn-sm ms-lg-2" to="/login">
              Login
            </Link>
            <Link className="btn btn-primary btn-sm" to="/register">
              Register
            </Link>
          </div>
        </div>
      </div>
    </nav>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Navbar />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/equipment" element={<Equipment />} />
        <Route path="/manager" element={<ManagerDashboard />} />
        <Route path="/manager/bookings" element={<ManagerBookings />} />
        <Route path="/my-bookings" element={<MyBookings />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
