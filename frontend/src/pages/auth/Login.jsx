
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import './Auth.css';

function Login() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await api.post('/auth/login', formData);
      const data = response.data;

      const token =
        data.token ||
        data.accessToken ||
        data.data?.token;

      if (!token) {
        throw new Error('Login succeeded but no authentication token was returned.');
      }

      localStorage.setItem('token', token);
      navigate('/');
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.message ||
        'Login failed. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <a href="/" className="auth-brand">
          EQUIP<span>RENT</span>
          <small>RENTAL & MANAGEMENT</small>
        </a>

        <div className="auth-heading">
          <span className="auth-kicker">WELCOME BACK</span>
          <h1>Log in to your account</h1>
          <p>Access your equipment rentals and manage your bookings.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-4">
            <label htmlFor="email" className="form-label">
              Email address
            </label>
            <input
              id="email"
              type="email"
              name="email"
              className="form-control auth-input"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="mb-4">
            <label htmlFor="password" className="form-label">
              Password
            </label>

            <div className="password-wrapper">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                className="form-control auth-input"
                placeholder="Enter your password"
                value={formData.password}
                onChange={handleChange}
                required
              />

              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}

          <div className="auth-options">
            <a href="/forgot-password">Forgot password?</a>
          </div>

          <button
            type="submit"
            className="btn auth-submit w-100"
            disabled={loading}
          >
            {loading ? 'Logging in...' : 'Log in'}
            {!loading && <span aria-hidden="true"> ↗</span>}
          </button>
        </form>

        <div className="auth-switch">
          Don't have an account? <a href="/register">Create one</a>
        </div>

        <div className="auth-footer">
          EQUIPMENT RENTAL & MANAGEMENT SERVICES
        </div>
      </div>
    </div>
  );
}

export default Login;
