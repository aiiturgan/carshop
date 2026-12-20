import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import CarCard from '../components/CarCard';
import { FUEL, TRANSMISSION, BODY } from '../utils/format';

const KEYS = ['search', 'brand', 'fuel_type', 'transmission', 'body_type', 'minPrice', 'maxPrice', 'minYear', 'maxYear', 'sort'];

export default function Cars() {
  const [sp, setSp] = useSearchParams();
  const [draft, setDraft] = useState(() => Object.fromEntries(KEYS.map((k) => [k, sp.get(k) || ''])));
  const [brands, setBrands] = useState([]);
  const [result, setResult] = useState({ data: [], total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const first = useRef(true);

  useEffect(() => { api.get('/cars/brands').then((r) => setBrands(r.data)).catch(() => {}); }, []);

  // When a filter changes, wait 400 ms (so typing is smooth) and then update the URL
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => {
      const p = new URLSearchParams();
      KEYS.forEach((k) => draft[k] && p.set(k, draft[k]));
      setSp(p);
    }, 400);
    return () => clearTimeout(t);
  }, [draft]);

  // When the URL changes, load cars from the API
  useEffect(() => {
    setLoading(true); setError('');
    api.get(`/cars?${sp.toString()}&limit=9`)
      .then((r) => setResult(r.data))
      .catch((e) => setError(errMsg(e)))
      .finally(() => setLoading(false));
  }, [sp]);

  const set = (k) => (e) => setDraft((d) => ({ ...d, [k]: e.target.value }));
  const reset = () => { setDraft(Object.fromEntries(KEYS.map((k) => [k, '']))); };
  const page = Number(sp.get('page') || 1);
  const goPage = (n) => { const p = new URLSearchParams(sp); p.set('page', n); setSp(p); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const Select = ({ k, label, options }) => (
    <div><label className="label">{label}</label>
      <select className="input" value={draft[k]} onChange={set(k)}>
        <option value="">All</option>
        {options.map((o) => <option key={o.value ?? o} value={o.value ?? o}>{o.label ?? o}</option>)}
      </select></div>
  );

  return (
    <div className="section">
      <h1 className="title mb-10">Car catalog</h1>
      <div className="grid lg:grid-cols-[280px_1fr] gap-8">
        <aside className="card p-5 h-fit space-y-4 lg:sticky lg:top-24">
          <div><label className="label">Search</label>
            <input className="input" placeholder="Brand or model" value={draft.search} onChange={set('search')} /></div>
          <Select k="brand" label="Brand" options={brands.map((b) => b.brand)} />
          <Select k="fuel_type" label="Fuel type" options={FUEL} />
          <Select k="transmission" label="Transmission" options={TRANSMISSION} />
          <Select k="body_type" label="Body type" options={BODY} />
          <div className="grid grid-cols-2 gap-2">
            <div><label className="label">Min price</label><input type="number" min="0" className="input" placeholder="$" value={draft.minPrice} onChange={set('minPrice')} /></div>
            <div><label className="label">Max price</label><input type="number" min="0" className="input" placeholder="$" value={draft.maxPrice} onChange={set('maxPrice')} /></div>
            <div><label className="label">Year from</label><input type="number" className="input" placeholder="2018" value={draft.minYear} onChange={set('minYear')} /></div>
            <div><label className="label">Year to</label><input type="number" className="input" placeholder="2024" value={draft.maxYear} onChange={set('maxYear')} /></div>
          </div>
          <button className="btn-outline w-full" onClick={reset}>Reset filters</button>
        </aside>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div className="text-white/60 text-sm">{loading ? 'Loading…' : `${result.total} car${result.total === 1 ? '' : 's'} found`}</div>
            <select className="input !w-auto" value={draft.sort} onChange={set('sort')}>
              <option value="">Newest first</option>
              <option value="price_asc">Price: low to high</option>
              <option value="price_desc">Price: high to low</option>
              <option value="year_desc">Year: newest</option>
              <option value="year_asc">Year: oldest</option>
            </select>
          </div>

          {error && <div className="card p-4 text-red-400">{error}</div>}
          {!loading && !error && result.data.length === 0 && (
            <div className="card p-12 text-center text-white/50">No cars match your filters.</div>
          )}
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {result.data.map((c) => <CarCard key={c.id} car={c} />)}
          </div>

          {result.pages > 1 && (
            <div className="flex justify-center items-center gap-4 mt-10">
              <button className="btn-outline !py-2" disabled={page <= 1} onClick={() => goPage(page - 1)}>← Prev</button>
              <span className="text-sm text-white/60">Page {page} of {result.pages}</span>
              <button className="btn-outline !py-2" disabled={page >= result.pages} onClick={() => goPage(page + 1)}>Next →</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
