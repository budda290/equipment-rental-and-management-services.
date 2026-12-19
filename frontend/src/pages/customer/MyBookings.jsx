
import { useEffect, useState } from 'react';
import api from '../../services/api';

function MyBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadBookings = async () => {
    try {
      const response = await api.get('/bookings/my');
      setBookings(response.data.data?.bookings || []);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load your bookings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // The loader performs asynchronous API synchronization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadBookings();
  }, []);

  const cancelBooking = async (id) => {
    const confirmed = window.confirm(
      'Are you sure you want to cancel this booking?'
    );

    if (!confirmed) return;

    try {
      setError('');
      setMessage('');
      await api.patch(`/bookings/${id}/cancel`, {
        reason: 'Cancelled by customer',
      });

      setMessage('Booking cancelled successfully!');
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel booking.');
    }
  };

  return (
    <main className="container py-5">
      <h1 className="mb-2">My Bookings</h1>
      <p className="text-muted mb-4">
        View and manage your equipment rental requests.
      </p>

      {message && <div className="alert alert-success" role="status">{message}</div>}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}

      {loading ? (
        <p>Loading your bookings...</p>
      ) : bookings.length === 0 ? (
        <div className="alert alert-info">
          You haven't made any bookings yet.
        </div>
      ) : (
        <div className="table-responsive">
          <table className="table table-bordered table-hover align-middle">
            <thead className="table-light">
              <tr>
                <th>Equipment</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Total Amount</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {bookings.map((booking) => (
                <tr key={booking._id}>
                  <td>{booking.equipment?.name || 'Equipment'}</td>
                  <td>{new Date(booking.startDate).toLocaleDateString()}</td>
                  <td>{new Date(booking.endDate).toLocaleDateString()}</td>
                  <td>{booking.totalAmount ?? '—'} EGP</td>
                  <td>
                    <span className={`badge ${
                      booking.status === 'approved' ? 'bg-success' :
                      booking.status === 'pending' ? 'bg-warning text-dark' :
                      booking.status === 'cancelled' ? 'bg-danger' :
                      'bg-secondary'
                    }`}>
                      {booking.status}
                    </span>
                  </td>
                  <td>
                    {['pending', 'approved'].includes(booking.status) ? (
                      <button
                        className="btn btn-sm btn-outline-danger"
                        onClick={() => cancelBooking(booking._id)}
                      >
                        Cancel
                      </button>
                    ) : (
                      <span className="text-muted">No action</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

export default MyBookings;
