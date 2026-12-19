
import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import api from './services/api';

import Home from './pages/Home';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Equipment from './pages/Equipment';
import ManagerDashboard from './pages/manager/ManagerDashboard';
import ManagerBookings from './pages/manager/ManagerBookings';
import MyBookings from './pages/customer/MyBookings';

function Navbar({ user, logout }) {
  const location = useLocation();

  const isManager = user && ['manager', 'admin'].includes(user.role);

  if (['/login', '/register'].includes(location.pathname)) return null;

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
            {user && <Link className="nav-link" to="/my-bookings">My Bookings</Link>}
            {isManager && <Link className="nav-link" to="/manager">Manager Dashboard</Link>}
            {isManager && <Link className="nav-link" to="/manager/bookings">Manage Bookings</Link>}
            {user ? (
              <>
                <span className="navbar-text text-light small ms-lg-2">{user.name}</span>
                <button type="button" className="btn btn-outline-light btn-sm" onClick={logout}>
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link className="btn btn-outline-light btn-sm ms-lg-2" to="/login">
                  Login
                </Link>
                <Link className="btn btn-primary btn-sm" to="/register">
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [hasToken, setHasToken] = useState(Boolean(localStorage.getItem('token')));

  // Re-check who is logged in on every page change (e.g. right after login).
  // The backend still enforces roles; this only hides links that would fail.
  useEffect(() => {
    const hasStoredToken = Boolean(localStorage.getItem('token'));
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasToken(hasStoredToken);
    if (!hasStoredToken) {
      setUser(null);
      return;
    }
    api.get('/auth/me')
      .then((response) => setUser(response.data.data.user))
      .catch(() => {
        localStorage.removeItem('token');
        setHasToken(false);
        setUser(null);
      });
  }, [location.pathname]);

  const logout = () => {
    localStorage.removeItem('token');
    setHasToken(false);
    setUser(null);
    navigate('/login');
  };

  // The Home page has its own marketing header. Show it to visitors who are
  // not logged in; once logged in, the app navbar is the only header.
  const loggedIn = Boolean(user) || hasToken;
  const showAppNavbar = location.pathname !== '/' || loggedIn;

  return (
    <>
      {showAppNavbar && <Navbar user={user} logout={logout} />}

      <Routes>
        <Route path="/" element={<Home loggedIn={loggedIn} />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/equipment" element={<Equipment />} />
        <Route path="/manager" element={<ManagerDashboard />} />
        <Route path="/manager/bookings" element={<ManagerBookings />} />
        <Route path="/my-bookings" element={<MyBookings />} />
      </Routes>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}

export default App;
