
import { useEffect, useState } from 'react';
import api from '../../services/api';

const initialForm = {
  name: '',
  description: '',
  category: 'construction',
  dailyRate: '',
  deposit: '',
  quantity: 1,
  availabilityStatus: 'available',
};

function ManagerDashboard() {
  const [equipment, setEquipment] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const loadEquipment = async () => {
    try {
      const response = await api.get('/equipment');
      setEquipment(response.data.data?.equipment || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not load equipment.');
    }
  };

  useEffect(() => {
    // The loader performs asynchronous API synchronization.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadEquipment();
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setLoading(true);

    const payload = {
      ...form,
      dailyRate: Number(form.dailyRate),
      deposit: Number(form.deposit),
      quantity: Number(form.quantity),
    };

    try {
      if (editingId) {
        await api.patch(`/equipment/${editingId}`, payload);
        setMessage('Equipment updated successfully.');
      } else {
        await api.post('/equipment', payload);
        setMessage('Equipment added successfully.');
      }

      setForm(initialForm);
      setEditingId(null);
      await loadEquipment();
    } catch (err) {
      setError(err.response?.data?.message || 'Operation failed.');
    } finally {
      setLoading(false);
    }
  };

  const editEquipment = (item) => {
    setEditingId(item._id);
    setForm({
      name: item.name,
      description: item.description,
      category: item.category,
      dailyRate: item.dailyRate,
      deposit: item.deposit,
      quantity: item.quantity,
      availabilityStatus: item.availabilityStatus,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteEquipment = async (id) => {
    if (!window.confirm('Deactivate this equipment?')) return;

    try {
      await api.delete(`/equipment/${id}`);
      setMessage('Equipment deactivated.');
      await loadEquipment();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not deactivate equipment.');
    }
  };

  return (
    <main className="container py-5">
      <h1 className="mb-2">Manager Dashboard</h1>
      <p className="text-muted mb-4">Manage your equipment inventory.</p>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card shadow-sm mb-5">
        <div className="card-body p-4">
          <h4 className="mb-4">
            {editingId ? 'Edit Equipment' : 'Add New Equipment'}
          </h4>

          <form onSubmit={handleSubmit}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" htmlFor="equipment-name">Equipment name</label>
                <input id="equipment-name" className="form-control" name="name" value={form.name}
                  onChange={handleChange} required maxLength={100} />
              </div>

              <div className="col-md-6">
                <label className="form-label" htmlFor="equipment-category">Category</label>
                <select id="equipment-category" className="form-select" name="category"
                  value={form.category} onChange={handleChange}>
                  {['construction', 'power-tools', 'gardening', 'events',
                    'vehicles', 'audio-visual', 'other'].map((category) => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>
              </div>

              <div className="col-12">
                <label className="form-label" htmlFor="equipment-description">Description</label>
                <textarea id="equipment-description" className="form-control" name="description"
                  value={form.description} onChange={handleChange}
                  required maxLength={2000} rows={3} />
              </div>

              <div className="col-md-4">
                <label className="form-label" htmlFor="equipment-dailyRate">Daily rate (EGP)</label>
                <input id="equipment-dailyRate" type="number" min="0" className="form-control"
                  name="dailyRate" value={form.dailyRate}
                  onChange={handleChange} required />
              </div>

              <div className="col-md-4">
                <label className="form-label" htmlFor="equipment-deposit">Deposit (EGP)</label>
                <input id="equipment-deposit" type="number" min="0" className="form-control"
                  name="deposit" value={form.deposit}
                  onChange={handleChange} required />
              </div>

              <div className="col-md-4">
                <label className="form-label" htmlFor="equipment-quantity">Quantity</label>
                <input id="equipment-quantity" type="number" min="1" className="form-control"
                  name="quantity" value={form.quantity}
                  onChange={handleChange} required />
              </div>

              <div className="col-md-6">
                <label className="form-label" htmlFor="equipment-availabilityStatus">Availability</label>
                <select id="equipment-availabilityStatus" className="form-select" name="availabilityStatus"
                  value={form.availabilityStatus} onChange={handleChange}>
                  <option value="available">Available</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="unavailable">Unavailable</option>
                </select>
              </div>
            </div>

            <div className="d-flex gap-2 mt-4">
              <button className="btn btn-primary" disabled={loading}>
                {loading ? 'Saving...' : editingId ? 'Update Equipment' : 'Add Equipment'}
              </button>
              {editingId && (
                <button type="button" className="btn btn-secondary"
                  onClick={() => { setEditingId(null); setForm(initialForm); }}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      <h3 className="mb-3">Your Equipment</h3>

      <div className="row g-3">
        {equipment.map((item) => (
          <div className="col-md-6 col-lg-4" key={item._id}>
            <div className="card h-100">
              <div className="card-body">
                <h5>{item.name}</h5>
                <p className="text-muted">{item.category}</p>
                <p>{item.dailyRate} EGP / day</p>
                <p>Quantity: {item.quantity}</p>
                <span className="badge bg-success">{item.availabilityStatus}</span>
                <div className="d-flex gap-2 mt-3">
                  <button className="btn btn-outline-primary btn-sm"
                    onClick={() => editEquipment(item)}>Edit</button>
                  <button className="btn btn-outline-danger btn-sm"
                    onClick={() => deleteEquipment(item._id)}>Deactivate</button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

export default ManagerDashboard;
