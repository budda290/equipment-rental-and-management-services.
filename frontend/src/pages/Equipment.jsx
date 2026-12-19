
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';

function Equipment() {
  const [equipment, setEquipment] = useState([]);
  const [dates, setDates] = useState({});
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Search and filter states
  const [search, setSearch] = useState('');
  // /equipment?category=construction pre-selects that category (used by the Home page cards).
  const [searchParams] = useSearchParams();
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [availability, setAvailability] = useState('all');
  const [sort, setSort] = useState('default');

  useEffect(() => {
    api.get('/equipment')
      .then((response) => {
        setEquipment(response.data.data?.equipment || []);
      })
      .catch(() => setError('Could not load equipment.'))
      .finally(() => setLoading(false));
  }, []);

  // The result banner is at the top of the page, so bring it into view;
  // otherwise clicking "Book Equipment" lower down looks like nothing happened.
  const showTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

  const handleBooking = async (item) => {
    setMessage('');
    setError('');

    if (!localStorage.getItem('token')) {
      setError('Please log in or register before booking equipment.');
      showTop();
      return;
    }

    const bookingDates = dates[item._id];

    if (!bookingDates?.startDate || !bookingDates?.endDate) {
      setError('Please select both rental dates.');
      showTop();
      return;
    }

    if (bookingDates.endDate <= bookingDates.startDate) {
      setError('End date must be after start date.');
      showTop();
      return;
    }

    try {
      await api.post('/bookings', {
        equipmentId: item._id,
        startDate: bookingDates.startDate,
        endDate: bookingDates.endDate,
        quantity: 1,
      });

      setMessage(`Booking request for ${item.name} submitted successfully!`);
    } catch (err) {
      setError(err.response?.data?.message || 'Booking failed.');
    }
    showTop();
  };

  // Apply search, filters, and sorting
  const filteredEquipment = equipment
    .filter((item) => {
      const matchesSearch =
        item.name?.toLowerCase().includes(search.toLowerCase()) ||
        item.description?.toLowerCase().includes(search.toLowerCase());

      const matchesCategory =
        category === 'all' || item.category === category;

      const matchesAvailability =
        availability === 'all' ||
        item.availabilityStatus === availability;

      return matchesSearch && matchesCategory && matchesAvailability;
    })
    .sort((a, b) => {
      if (sort === 'low') return a.dailyRate - b.dailyRate;
      if (sort === 'high') return b.dailyRate - a.dailyRate;
      return 0;
    });

  const categories = [...new Set(equipment.map((item) => item.category).filter(Boolean))];

  return (
    <main className="container py-5">
      <h1 className="mb-2">Explore Equipment</h1>
      <p className="text-muted mb-4">
        Find and book equipment for your next project.
      </p>

      {message && <div className="alert alert-success" role="status">{message}</div>}
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {loading && <p>Loading equipment...</p>}

      {!loading && (
        <>
          {/* Search and filters */}
          <div className="card shadow-sm mb-4">
            <div className="card-body">
              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label" htmlFor="equipmentSearch">
                    Search equipment
                  </label>
                  <input
                    id="equipmentSearch"
                    type="search"
                    className="form-control"
                    placeholder="Search by name or description..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>

                <div className="col-md-3">
                  <label className="form-label" htmlFor="categoryFilter">
                    Category
                  </label>
                  <select
                    id="categoryFilter"
                    className="form-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="all">All categories</option>
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>

                <div className="col-md-3">
                  <label className="form-label" htmlFor="availabilityFilter">
                    Availability
                  </label>
                  <select
                    id="availabilityFilter"
                    className="form-select"
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value)}
                  >
                    <option value="all">All equipment</option>
                    <option value="available">Available</option>
                    <option value="unavailable">Unavailable</option>
                    <option value="maintenance">Maintenance</option>
                  </select>
                </div>

                <div className="col-md-4">
                  <label className="form-label" htmlFor="sortPrice">
                    Sort by price
                  </label>
                  <select
                    id="sortPrice"
                    className="form-select"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="default">Default</option>
                    <option value="low">Price: Low to High</option>
                    <option value="high">Price: High to Low</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <p className="text-muted mb-3">
            Showing {filteredEquipment.length} of {equipment.length} equipment items
          </p>

          {equipment.length === 0 ? (
            <p>No equipment is currently available.</p>
          ) : filteredEquipment.length === 0 ? (
            <div className="alert alert-info">
              No equipment matches your search or filters.
              <button
                className="btn btn-link"
                onClick={() => {
                  setSearch('');
                  setCategory('all');
                  setAvailability('all');
                  setSort('default');
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="row g-4">
              {filteredEquipment.map((item) => (
                <div className="col-md-6 col-lg-4" key={item._id}>
                  <div className="card h-100 shadow-sm">
                    <div className="card-body">
                      <span className={`badge mb-3 ${
                        item.availabilityStatus === 'available'
                          ? 'bg-success'
                          : 'bg-secondary'
                      }`}>
                        {item.availabilityStatus}
                      </span>

                      <h5>{item.name}</h5>
                      <p className="text-muted">{item.description}</p>
                      <p className="small text-muted">Category: {item.category}</p>
                      <h5>{item.dailyRate} EGP / day</h5>

                      <label className="form-label mt-3" htmlFor={`start-${item._id}`}>
                        Start date
                      </label>
                      <input
                        id={`start-${item._id}`}
                        type="date"
                        className="form-control mb-3"
                        min={new Date().toISOString().split('T')[0]}
                        value={dates[item._id]?.startDate || ''}
                        onChange={(e) => setDates({
                          ...dates,
                          [item._id]: {
                            ...dates[item._id],
                            startDate: e.target.value,
                          },
                        })}
                      />

                      <label className="form-label" htmlFor={`end-${item._id}`}>
                        End date
                      </label>
                      <input
                        id={`end-${item._id}`}
                        type="date"
                        className="form-control mb-3"
                        min={dates[item._id]?.startDate || new Date().toISOString().split('T')[0]}
                        value={dates[item._id]?.endDate || ''}
                        onChange={(e) => setDates({
                          ...dates,
                          [item._id]: {
                            ...dates[item._id],
                            endDate: e.target.value,
                          },
                        })}
                      />

                      <button
                        className="btn btn-primary w-100"
                        onClick={() => handleBooking(item)}
                        disabled={item.availabilityStatus !== 'available'}
                      >
                        Book Equipment
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </main>
  );
}

export default Equipment;
