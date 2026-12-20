import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import CarCard from '../components/CarCard';

export default function Home() {
  const [featured, setFeatured] = useState([]);
  const [brands, setBrands] = useState([]);
  const [search, setSearch] = useState('');
  const [fuel, setFuel] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/cars?sort=price_desc&limit=6').then((r) => setFeatured(r.data.data)).catch(() => {});
    api.get('/cars/brands').then((r) => setBrands(r.data)).catch(() => {});
  }, []);

  const onSearch = (e) => {
    e.preventDefault();
    const p = new URLSearchParams();
    if (search.trim()) p.set('search', search.trim());
    if (fuel) p.set('fuel_type', fuel);
    navigate(`/cars?${p.toString()}`);
  };

  return (
    <div>
      {/* HERO. Put your own photo at frontend/public/hero.jpg to show it here. */}
      <section
        className="relative min-h-[85vh] flex items-center overflow-hidden"
        style={{ backgroundImage: "linear-gradient(90deg,#000 15%,rgba(0,0,0,.55) 60%,rgba(0,0,0,.85)), url('/hero.jpg')", backgroundSize: 'cover', backgroundPosition: 'center' }}
      >
        <div className="absolute -right-40 top-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full bg-brand/20 blur-[140px]" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full py-20">
          <p className="text-brand uppercase tracking-[0.3em] text-xs font-semibold mb-4">Premium car dealership</p>
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-black uppercase leading-[0.95] tracking-tight">
            Drive the<br /><span className="text-brand">extraordinary</span>
          </h1>
          <p className="text-white/60 max-w-xl mt-6 text-lg">Hand-picked BMW, Mercedes-Benz, Porsche, Audi, Lexus, Tesla and more. Inspected, transparent, ready to drive.</p>

          <form onSubmit={onSearch} className="mt-10 flex flex-col sm:flex-row gap-0 max-w-3xl bg-black/70 backdrop-blur border border-line p-2">
            <input className="input !border-0 flex-1" placeholder="Search brand or model, e.g. BMW M3" value={search} onChange={(e) => setSearch(e.target.value)} />
            <select className="input !border-0 sm:w-44" value={fuel} onChange={(e) => setFuel(e.target.value)}>
              <option value="">Any fuel</option>
              {['Petrol', 'Diesel', 'Hybrid', 'Electric'].map((f) => <option key={f}>{f}</option>)}
            </select>
            <button className="btn-primary">Search</button>
          </form>
        </div>
      </section>

      {/* FEATURED */}
      <section className="section">
        <div className="flex items-end justify-between mb-10">
          <h2 className="title">Featured cars</h2>
          <Link to="/cars" className="text-sm uppercase tracking-wider text-brand hover:underline">View all →</Link>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((c) => <CarCard key={c.id} car={c} />)}
        </div>
      </section>

      {/* BRANDS */}
      <section className="bg-coal border-y border-line">
        <div className="section">
          <h2 className="title mb-10">Popular brands</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-4 gap-4">
            {brands.map((b) => (
              <Link key={b.brand} to={`/cars?brand=${encodeURIComponent(b.brand)}`}
                className="card p-6 text-center transition-all duration-300 hover:border-brand hover:-translate-y-1 group">
                <div className="text-lg font-extrabold uppercase tracking-wider group-hover:text-brand transition">{b.brand}</div>
                <div className="text-xs text-white/40 mt-1">{b.count} {b.count === 1 ? 'car' : 'cars'}</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ABOUT */}
      <section className="section grid md:grid-cols-2 gap-12 items-center">
        <div>
          <h2 className="title mb-8">About us</h2>
          <p className="text-white/60 leading-relaxed">CarShop has been connecting drivers with exceptional vehicles for over a decade. Every car in our showroom goes through a multi-point inspection and comes with a clear service history, so you can buy with confidence.</p>
          <p className="text-white/60 leading-relaxed mt-4">Whether you want a daily commuter, a family SUV or a weekend sports car, our team will help you find, finance and take delivery of the right car.</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[['10+', 'Years of experience'], ['500+', 'Cars sold'], ['100%', 'Inspected vehicles'], ['24/7', 'Online support']].map(([n, t]) => (
            <div key={t} className="card p-6">
              <div className="text-4xl font-black text-brand">{n}</div>
              <div className="text-sm text-white/60 mt-1">{t}</div>
            </div>
          ))}
        </div>
      </section>

      {/* CONTACT */}
      <section className="bg-gradient-to-r from-brand-dark to-brand">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="text-3xl font-extrabold uppercase">Questions? Talk to us.</h2>
            <p className="text-white/80 mt-2">123 Auto Avenue, Motor City · +1 (555) 010-2030 · Mon–Sat 9:00–19:00</p>
          </div>
          <Link to="/contact" className="btn bg-black text-white hover:bg-white hover:text-black">Contact us</Link>
        </div>
      </section>
    </div>
  );
}
