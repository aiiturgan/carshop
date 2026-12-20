import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { money, date, FUEL, TRANSMISSION, BODY } from '../utils/format';

const emptyCar = () => ({
  brand: '', model: '', year: new Date().getFullYear(), price: '', mileage: 0, fuel_type: 'Petrol',
  transmission: 'Automatic', engine: '', body_type: 'Sedan', description: '', image_url: '', galleryText: '',
});

export default function Admin() {
  const [tab, setTab] = useState('stats');
  const [msg, setMsg] = useState({ type: '', text: '' });
  const flash = (type, text) => { setMsg({ type, text }); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const tabs = [['stats', 'Statistics'], ['cars', 'Cars'], ['users', 'Users'], ['inquiries', 'Inquiries']];

  return (
    <div className="section">
      <h1 className="title mb-8">Admin dashboard</h1>
      <div className="flex gap-2 border-b border-line mb-8 overflow-x-auto">
        {tabs.map(([k, label]) => (
          <button key={k} onClick={() => { setTab(k); setMsg({ type: '', text: '' }); }}
            className={`px-5 py-3 text-sm uppercase tracking-wider border-b-2 transition ${tab === k ? 'border-brand text-white' : 'border-transparent text-white/50 hover:text-white'}`}>{label}</button>
        ))}
      </div>
      {msg.text && <div className={`mb-6 p-3 text-sm border ${msg.type === 'ok' ? 'border-green-700 text-green-400' : 'border-red-600 text-red-400'}`}>{msg.text}</div>}
      {tab === 'stats' && <Stats />}
      {tab === 'cars' && <CarsManager flash={flash} />}
      {tab === 'users' && <UsersManager flash={flash} />}
      {tab === 'inquiries' && <InquiriesManager flash={flash} />}
    </div>
  );
}

function Stats() {
  const [s, setS] = useState(null);
  useEffect(() => { api.get('/admin/stats').then((r) => setS(r.data)).catch(() => {}); }, []);
  if (!s) return <p className="text-white/50">Loading…</p>;
  const cards = [['Cars in stock', s.cars], ['Registered users', s.users], ['Inquiries', s.inquiries], ['Favorites saved', s.favorites],
    ['Inventory value', money(s.inventoryValue)], ['Average price', money(s.averagePrice)]];
  return (
    <div>
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map(([k, v]) => <div key={k} className="card p-6"><div className="text-xs uppercase tracking-wider text-white/50">{k}</div><div className="text-3xl font-black mt-2">{v}</div></div>)}
      </div>
      <div className="card p-6 mt-6 max-w-md">
        <h2 className="font-bold mb-4">Top brands in stock</h2>
        {s.topBrands.map((b) => (
          <div key={b.brand} className="flex justify-between py-2 border-b border-line last:border-0 text-sm"><span>{b.brand}</span><span className="text-brand font-bold">{b.count}</span></div>
        ))}
      </div>
    </div>
  );
}

function CarsManager({ flash }) {
  const [cars, setCars] = useState([]);
  const [form, setForm] = useState(emptyCar());
  const [editId, setEditId] = useState(null);

  const load = useCallback(() => api.get('/cars?limit=100').then((r) => setCars(r.data.data)).catch((e) => flash('err', errMsg(e))), []);
  useEffect(() => { load(); }, [load]);

  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  const submit = async (e) => {
    e.preventDefault();
    const { galleryText, ...rest } = form;
    const payload = {
      ...rest, year: Number(form.year), price: Number(form.price), mileage: Number(form.mileage),
      gallery: galleryText.split('\n').map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (editId) await api.put(`/cars/${editId}`, payload); else await api.post('/cars', payload);
      flash('ok', editId ? 'Car updated' : 'Car added');
      setForm(emptyCar()); setEditId(null); load();
    } catch (err) { flash('err', errMsg(err)); }
  };

  const edit = (c) => {
    setEditId(c.id);
    setForm({ ...c, galleryText: (c.gallery || []).join('\n') });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete ${c.brand} ${c.model}?`)) return;
    try { await api.delete(`/cars/${c.id}`); flash('ok', 'Car deleted'); load(); }
    catch (err) { flash('err', errMsg(err)); }
  };

  const Sel = ({ k, label, options }) => (
    <div><label className="label">{label}</label>
      <select className="input" {...f(k)}>{options.map((o) => <option key={o}>{o}</option>)}</select></div>
  );

  return (
    <div className="space-y-10">
      <form onSubmit={submit} className="card p-6">
        <h2 className="font-bold text-lg mb-5">{editId ? `Edit car #${editId}` : 'Add new car'}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div><label className="label">Brand</label><input required className="input" {...f('brand')} /></div>
          <div><label className="label">Model</label><input required className="input" {...f('model')} /></div>
          <div><label className="label">Year</label><input required type="number" className="input" {...f('year')} /></div>
          <div><label className="label">Price (USD)</label><input required type="number" min="1" step="any" className="input" {...f('price')} /></div>
          <div><label className="label">Mileage (mi)</label><input required type="number" min="0" className="input" {...f('mileage')} /></div>
          <Sel k="fuel_type" label="Fuel" options={FUEL} />
          <Sel k="transmission" label="Transmission" options={TRANSMISSION} />
          <Sel k="body_type" label="Body type" options={BODY} />
          <div className="sm:col-span-2"><label className="label">Engine</label><input required className="input" {...f('engine')} /></div>
          <div className="sm:col-span-2"><label className="label">Main image URL</label><input className="input" placeholder="https://…" {...f('image_url')} /></div>
          <div className="sm:col-span-2"><label className="label">Description</label><textarea className="input min-h-[100px]" {...f('description')} /></div>
          <div className="sm:col-span-2"><label className="label">Extra gallery images (one URL per line)</label><textarea className="input min-h-[100px]" {...f('galleryText')} /></div>
        </div>
        <div className="flex gap-3 mt-5">
          <button className="btn-primary">{editId ? 'Save changes' : 'Add car'}</button>
          {editId && <button type="button" className="btn-outline" onClick={() => { setEditId(null); setForm(emptyCar()); }}>Cancel</button>}
        </div>
      </form>

      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-white/50 border-b border-line">
            <tr><th className="p-3">ID</th><th className="p-3">Car</th><th className="p-3">Year</th><th className="p-3">Price</th><th className="p-3">Fuel</th><th className="p-3 text-right">Actions</th></tr>
          </thead>
          <tbody>
            {cars.map((c) => (
              <tr key={c.id} className="border-b border-line last:border-0 hover:bg-steel">
                <td className="p-3 text-white/50">{c.id}</td><td className="p-3 font-semibold">{c.brand} {c.model}</td>
                <td className="p-3">{c.year}</td><td className="p-3">{money(c.price)}</td><td className="p-3">{c.fuel_type}</td>
                <td className="p-3 text-right whitespace-nowrap">
                  <button className="text-brand hover:underline mr-4" onClick={() => edit(c)}>Edit</button>
                  <button className="text-red-400 hover:underline" onClick={() => remove(c)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function UsersManager({ flash }) {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const load = useCallback(() => api.get('/admin/users').then((r) => setUsers(r.data)).catch((e) => flash('err', errMsg(e))), []);
  useEffect(() => { load(); }, [load]);

  const setRole = async (u, role) => {
    try { await api.patch(`/admin/users/${u.id}/role`, { role }); flash('ok', `${u.email} is now ${role}`); load(); }
    catch (err) { flash('err', errMsg(err)); }
  };
  const remove = async (u) => {
    if (!window.confirm(`Delete user ${u.email}?`)) return;
    try { await api.delete(`/users/${u.id}`); flash('ok', 'User deleted'); load(); }
    catch (err) { flash('err', errMsg(err)); }
  };

  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wider text-white/50 border-b border-line">
          <tr><th className="p-3">Name</th><th className="p-3">E-mail</th><th className="p-3">Verified</th><th className="p-3">Role</th><th className="p-3">Joined</th><th className="p-3 text-right">Actions</th></tr>
        </thead>
        <tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-b border-line last:border-0 hover:bg-steel">
              <td className="p-3 font-semibold">{u.full_name}</td><td className="p-3">{u.email}</td>
              <td className="p-3">{u.is_verified ? '✓' : '—'}</td>
              <td className="p-3">
                <select className="input !py-1 !w-auto" value={u.role} disabled={u.id === me.id} onChange={(e) => setRole(u, e.target.value)}>
                  <option>user</option><option>admin</option>
                </select>
              </td>
              <td className="p-3 text-white/50">{date(u.created_at)}</td>
              <td className="p-3 text-right"><button className="text-red-400 hover:underline disabled:opacity-30" disabled={u.id === me.id} onClick={() => remove(u)}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InquiriesManager({ flash }) {
  const [items, setItems] = useState([]);
  const load = useCallback(() => api.get('/admin/inquiries').then((r) => setItems(r.data)).catch((e) => flash('err', errMsg(e))), []);
  useEffect(() => { load(); }, [load]);

  const remove = async (i) => {
    try { await api.delete(`/admin/inquiries/${i.id}`); load(); } catch (err) { flash('err', errMsg(err)); }
  };

  if (!items.length) return <div className="card p-12 text-center text-white/50">No inquiries yet.</div>;
  return (
    <div className="space-y-4">
      {items.map((i) => (
        <div key={i.id} className="card p-5">
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <div><b>{i.full_name}</b> · <a className="text-brand hover:underline" href={`mailto:${i.email}`}>{i.email}</a></div>
            <div className="text-white/40">{date(i.created_at)}</div>
          </div>
          <div className="text-xs uppercase tracking-wider text-brand mt-2">{i.brand ? `${i.brand} ${i.model}` : 'General message'}</div>
          <p className="text-white/70 mt-2 whitespace-pre-wrap">{i.message}</p>
          <button className="text-red-400 text-sm hover:underline mt-3" onClick={() => remove(i)}>Delete</button>
        </div>
      ))}
    </div>
  );
}
