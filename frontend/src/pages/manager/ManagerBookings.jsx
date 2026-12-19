
import { useEffect, useState } from 'react';
import api from '../../services/api';

function ManagerBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadBookings = async () => {
    try {
      setError('');
      const response = await api.get('/bookings/managed');
      setBookings(response.data.data?.bookings || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // The loader performs asynchronous API synchronization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadBookings();
  }, []);

  const updateBooking = async (id, action) => {
    const labels = {
      approve: 'approve',
      activate: 'activate',
      return: 'mark as returned',
      close: 'close',
      cancel: 'cancel',
    };

    if (!window.confirm(`Are you sure you want to ${labels[action]} this booking?`)) return;

    try {
      setMessage('');
      setError('');
      const response = await api.patch(`/bookings/${id}/${action}`);
      const done = `Booking successfully ${action === 'return' ? 'returned' : action + 'd'}.`;
      if (action === 'approve' && response.data.emailSent === false) {
        // The approval is saved; only the notification email failed.
        setMessage(`${done} The approval email could NOT be sent (check the server console and the mail settings).`);
      } else if (action === 'approve') {
        setMessage(`${done} Approval email sent to the customer.`);
      } else {
        setMessage(done);
      }
      await loadBookings();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update booking.');
    }
  };

  const statusClass = {
    pending: 'warning',
    approved: 'info',
    active: 'success',
    returned: 'primary',
    closed: 'secondary',
    cancelled: 'danger',
  };

  return (
    <main className="container py-5">
      <h1>Booking Management</h1>
      <p className="text-muted mb-4">
        Review customer requests and manage equipment rentals.
      </p>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? <p>Loading bookings...</p> :
        bookings.length === 0 ? <p>No bookings found.</p> : (
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead>
                <tr>
                  <th>Equipment</th>
                  <th>Customer</th>
                  <th>Rental dates</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking._id}>
                    <td>{booking.equipment?.name || 'Equipment'}</td>
                    <td>
                      {booking.customer?.name || 'Customer'}
                      <br />
                      <small>{booking.customer?.email}</small>
                    </td>
                    <td>
                      {new Date(booking.startDate).toLocaleDateString()}
                      <br />
                      to {new Date(booking.endDate).toLocaleDateString()}
                    </td>
                    <td>{booking.totalAmount} EGP</td>
                    <td>
                      <span className={`badge text-bg-${statusClass[booking.status] || 'secondary'}`}>
                        {booking.status}
                      </span>
                    </td>
                    <td>
                      <div className="d-flex flex-wrap gap-2">
                        {booking.status === 'pending' && (
                          <>
                            <button className="btn btn-sm btn-success"
                              onClick={() => updateBooking(booking._id, 'approve')}>
                              Approve
                            </button>
                            <button className="btn btn-sm btn-outline-danger"
                              onClick={() => updateBooking(booking._id, 'cancel')}>
                              Reject / Cancel
                            </button>
                          </>
                        )}

                        {booking.status === 'approved' && (
                          <button className="btn btn-sm btn-primary"
                            onClick={() => updateBooking(booking._id, 'activate')}>
                            Activate
                          </button>
                        )}

                        {booking.status === 'active' && (
                          <button className="btn btn-sm btn-success"
                            onClick={() => updateBooking(booking._id, 'return')}>
                            Mark Returned
                          </button>
                        )}

                        {booking.status === 'returned' && (
                          <button className="btn btn-sm btn-dark"
                            onClick={() => updateBooking(booking._id, 'close')}>
                            Close Booking
                          </button>
                        )}
                      </div>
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

export default ManagerBookings;
