
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../services/api';
import './Auth.css';

function Register() {
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    passwordConfirm: '',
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

    if (formData.password !== formData.passwordConfirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      await api.post('/auth/signup', formData);
      navigate('/login', {
        state: { message: 'Account created successfully. Please log in.' },
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
        'Registration failed. Please try again.'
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
          <span className="auth-kicker">JOIN EQUIPRENT</span>
          <h1>Create your account</h1>
          <p>Get started with smarter equipment rental and management.</p>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="name" className="form-label">Full name</label>
            <input
              id="name"
              type="text"
              name="name"
              className="form-control auth-input"
              placeholder="Enter your full name"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>

          <div className="mb-3">
            <label htmlFor="register-email" className="form-label">Email address</label>
            <input
              id="register-email"
              type="email"
              name="email"
              className="form-control auth-input"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              required
            />
          </div>

          <div className="mb-3">
            <label htmlFor="register-password" className="form-label">Password</label>
            <div className="password-wrapper">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                className="form-control auth-input"
                placeholder="Create a password"
                value={formData.password}
                onChange={handleChange}
                minLength={8}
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

          <div className="mb-4">
            <label htmlFor="passwordConfirm" className="form-label">
              Confirm password
            </label>
            <input
              id="passwordConfirm"
              type={showPassword ? 'text' : 'password'}
              name="passwordConfirm"
              className="form-control auth-input"
              placeholder="Confirm your password"
              value={formData.passwordConfirm}
              onChange={handleChange}
              minLength={8}
              required
            />
          </div>

          {error && (
            <div className="alert alert-danger" role="alert">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn auth-submit w-100"
            disabled={loading}
          >
            {loading ? 'Creating account...' : 'Create account'}
            {!loading && <span aria-hidden="true"> ↗</span>}
          </button>
        </form>

        <div className="auth-switch">
          Already have an account? <a href="/login">Log in</a>
        </div>

        <div className="auth-footer">
          EQUIPMENT RENTAL & MANAGEMENT SERVICES
        </div>
      </div>
    </div>
  );
}

export default Register;
