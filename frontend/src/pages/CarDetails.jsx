import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';
import CarImage from '../components/CarImage';
import { money, miles } from '../utils/format';

export default function CarDetails() {
  const { id } = useParams();
  const { user, favIds, toggleFav } = useAuth();
  const navigate = useNavigate();
  const [car, setCar] = useState(null);
  const [error, setError] = useState('');
  const [active, setActive] = useState(0);
  const [showForm, setShowForm] = useState(false);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState({ type: '', text: '' });

  useEffect(() => {
    setCar(null); setError(''); setActive(0);
    api.get(`/cars/${id}`).then((r) => setCar(r.data)).catch((e) => setError(errMsg(e)));
  }, [id]);

  if (error) return <div className="section text-center"><p className="text-red-400 mb-4">{error}</p><Link to="/cars" className="btn-primary">Back to catalog</Link></div>;
  if (!car) return <div className="section text-white/50">Loading…</div>;

  const images = [car.image_url, ...(car.gallery || [])].filter(Boolean);
  const isFav = favIds.includes(car.id);

  const specs = [['Brand', car.brand], ['Model', car.model], ['Year', car.year], ['Mileage', miles(car.mileage)],
    ['Engine', car.engine], ['Transmission', car.transmission], ['Fuel type', car.fuel_type], ['Body type', car.body_type]];

  const contactSeller = () => {
    if (!user) return navigate('/login', { state: { from: `/cars/${car.id}` } });
    setShowForm((s) => !s);
    setMessage((m) => m || `Hello, I am interested in the ${car.year} ${car.brand} ${car.model}. Is it still available?`);
  };

  const send = async (e) => {
    e.preventDefault();
    setStatus({ type: '', text: '' });
    try {
      await api.post('/inquiries', { car_id: car.id, message });
      setStatus({ type: 'ok', text: 'Your inquiry was sent. We will contact you soon.' });
      setShowForm(false);
    } catch (err) { setStatus({ type: 'err', text: errMsg(err) }); }
  };

  const heart = async () => {
    if (!user) return navigate('/login');
    try { await toggleFav(car.id); } catch { /* ignore */ }
  };

  return (
    <div className="section">
      <Link to="/cars" className="text-sm text-white/50 hover:text-brand">← Back to catalog</Link>
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-10 mt-6">
        {/* Gallery */}
        <div>
          <div className="card overflow-hidden aspect-[16/10]">
            <CarImage src={images[active]} brand={car.brand} model={car.model} className="w-full h-full" />
          </div>
          {images.length > 1 && (
            <div className="grid grid-cols-5 gap-3 mt-3">
              {images.map((src, i) => (
                <button key={i} onClick={() => setActive(i)} className={`aspect-[16/10] overflow-hidden border-2 transition ${i === active ? 'border-brand' : 'border-line opacity-60 hover:opacity-100'}`}>
                  <CarImage src={src} brand={car.brand} model="" className="w-full h-full" />
                </button>
              ))}
            </div>
          )}
          <h2 className="text-xl font-bold mt-10 mb-3">Description</h2>
          <p className="text-white/60 leading-relaxed">{car.description || 'No description provided.'}</p>
        </div>

        {/* Info */}
        <div>
          <div className="text-xs uppercase tracking-widest text-brand">{car.brand}</div>
          <h1 className="text-4xl font-black mt-1">{car.model}</h1>
          <div className="text-4xl font-extrabold mt-5">{money(car.price)}</div>

          <div className="grid grid-cols-2 gap-px bg-line border border-line mt-8">
            {specs.map(([k, v]) => (
              <div key={k} className="bg-coal p-4"><div className="text-[11px] uppercase tracking-wider text-white/40">{k}</div><div className="font-semibold mt-1">{v}</div></div>
            ))}
          </div>

          <div className="flex gap-3 mt-6">
            <button className="btn-primary flex-1" onClick={contactSeller}>Contact seller</button>
            <button className="btn-outline" onClick={heart}>{isFav ? '♥ Saved' : '♡ Save'}</button>
          </div>

          {status.text && <div className={`mt-4 p-3 text-sm border ${status.type === 'ok' ? 'border-green-600 text-green-400' : 'border-red-600 text-red-400'}`}>{status.text}</div>}

          {showForm && (
            <form onSubmit={send} className="card p-5 mt-4 space-y-3">
              <label className="label">Your message</label>
              <textarea className="input min-h-[120px]" value={message} onChange={(e) => setMessage(e.target.value)} required minLength={5} maxLength={2000} />
              <button className="btn-primary w-full">Send inquiry</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
