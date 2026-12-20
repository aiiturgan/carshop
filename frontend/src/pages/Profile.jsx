import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';
import CarCard from '../components/CarCard';
import { date } from '../utils/format';

export default function Profile() {
  const { user, setUser, logout, favIds } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('info');
  const [favorites, setFavorites] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [name, setName] = useState(user.full_name);
  const [pw, setPw] = useState({ current_password: '', password: '' });
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [editId, setEditId] = useState(null);       // inquiry being edited
  const [editText, setEditText] = useState('');
  // Two-factor authentication setup state
  const [tf, setTf] = useState(null);               // { method, qr?, secret? } while setting up
  const [tfCode, setTfCode] = useState('');
  const [tfOff, setTfOff] = useState({ password: '', code: '' });
  const [tfBusy, setTfBusy] = useState(false);

  // Reload when a heart is toggled so removed favorites disappear from the list
  useEffect(() => { api.get('/favorites').then((r) => setFavorites(r.data)).catch(() => {}); }, [favIds]);
  useEffect(() => { api.get('/inquiries/mine').then((r) => setInquiries(r.data)).catch(() => {}); }, []);

  const flash = (type, text) => setMsg({ type, text });

  const saveName = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put(`/users/${user.id}`, { full_name: name });
      setUser(data.user); flash('ok', 'Profile updated');
    } catch (err) { flash('err', errMsg(err)); }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/users/${user.id}`, pw);
      setPw({ current_password: '', password: '' }); flash('ok', 'Password changed');
    } catch (err) { flash('err', errMsg(err)); }
  };

  const saveInquiry = async (id) => {
    try {
      const { data } = await api.put(`/inquiries/${id}`, { message: editText });
      setInquiries((list) => list.map((i) => (i.id === id ? { ...i, ...data } : i)));
      setEditId(null); flash('ok', 'Inquiry updated');
    } catch (err) { flash('err', errMsg(err)); }
  };

  const deleteInquiry = async (id) => {
    if (!window.confirm('Delete this inquiry?')) return;
    try {
      await api.delete(`/inquiries/${id}`);
      setInquiries((list) => list.filter((i) => i.id !== id)); flash('ok', 'Inquiry deleted');
    } catch (err) { flash('err', errMsg(err)); }
  };

  // ----- 2FA -----
  const startTwofa = async (method) => {
    setTfBusy(true);
    try {
      const { data } = await api.post('/auth/2fa/setup', { method });
      setTf(data); setTfCode('');
      if (method === 'email') flash('ok', data.message);
    } catch (err) { flash('err', errMsg(err)); }
    finally { setTfBusy(false); }
  };

  const enableTwofa = async (e) => {
    e.preventDefault(); setTfBusy(true);
    try {
      const { data } = await api.post('/auth/2fa/enable', { method: tf.method, code: tfCode });
      setUser(data.user); setTf(null); setTfCode(''); flash('ok', data.message);
    } catch (err) { flash('err', errMsg(err)); }
    finally { setTfBusy(false); }
  };

  const disableTwofa = async (e) => {
    e.preventDefault(); setTfBusy(true);
    try {
      const { data } = await api.post('/auth/2fa/disable', tfOff);
      setUser(data.user); setTfOff({ password: '', code: '' }); flash('ok', data.message);
    } catch (err) { flash('err', errMsg(err)); }
    finally { setTfBusy(false); }
  };

  const deleteAccount = async () => {
    if (!window.confirm('Delete your account permanently? This cannot be undone.')) return;
    try {
      await api.delete(`/users/${user.id}`);
      logout(); window.location.assign('/');
    } catch (err) { flash('err', errMsg(err)); }
  };

  const tabs = [['info', 'Personal info'], ['favorites', `Favorites (${favorites.length})`], ['settings', 'Account settings']];

  return (
    <div className="section">
      <h1 className="title mb-8">My profile</h1>
      <div className="flex gap-2 border-b border-line mb-8 overflow-x-auto">
        {tabs.map(([k, label]) => (
          <button key={k} onClick={() => { setTab(k); setMsg({ type: '', text: '' }); }}
            className={`px-5 py-3 text-sm uppercase tracking-wider whitespace-nowrap border-b-2 transition ${tab === k ? 'border-brand text-white' : 'border-transparent text-white/50 hover:text-white'}`}>{label}</button>
        ))}
      </div>

      {msg.text && <div className={`mb-6 p-3 text-sm border ${msg.type === 'ok' ? 'border-green-700 text-green-400' : 'border-red-600 text-red-400'}`}>{msg.text}</div>}

      {tab === 'info' && (
        <div className="grid md:grid-cols-2 gap-8">
          <form onSubmit={saveName} className="card p-6 space-y-4">
            <div><label className="label">Full name</label><input className="input" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} /></div>
            <div><label className="label">E-mail</label><input className="input opacity-60" disabled value={user.email} /></div>
            <div className="text-sm text-white/50">Role: <b className="text-white">{user.role}</b> · Verified: <b className="text-white">{user.is_verified ? 'yes' : 'no'}</b> · 2FA: <b className="text-white">{user.twofa_enabled ? 'on' : 'off'}</b> · Member since {date(user.created_at)}</div>
            <button className="btn-primary">Save changes</button>
          </form>
          <div className="card p-6">
            <h2 className="font-bold mb-4">My inquiries</h2>
            {inquiries.length === 0 ? <p className="text-white/50 text-sm">You have not sent any inquiries yet.</p> : (
              <ul className="space-y-3 max-h-80 overflow-auto">
                {inquiries.map((i) => (
                  <li key={i.id} className="border border-line p-3 text-sm">
                    <div className="text-xs text-brand">{i.brand ? `${i.brand} ${i.model}` : 'General message'} · {date(i.created_at)}{i.updated_at ? ' (edited)' : ''}</div>
                    {editId === i.id ? (
                      <div className="mt-2 space-y-2">
                        <textarea className="input" rows={3} minLength={5} maxLength={2000} value={editText} onChange={(e) => setEditText(e.target.value)} />
                        <div className="flex gap-3 text-xs">
                          <button className="text-brand hover:underline" onClick={() => saveInquiry(i.id)}>Save</button>
                          <button className="text-white/50 hover:text-white" onClick={() => setEditId(null)}>Cancel</button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="text-white/70 mt-1">{i.message}</div>
                        <div className="flex gap-3 text-xs mt-2">
                          <button className="text-white/50 hover:text-brand" onClick={() => { setEditId(i.id); setEditText(i.message); }}>Edit</button>
                          <button className="text-white/50 hover:text-red-400" onClick={() => deleteInquiry(i.id)}>Delete</button>
                        </div>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'favorites' && (favorites.length === 0
        ? <div className="card p-12 text-center text-white/50">No favorite cars yet. Click the ♡ on any car.</div>
        : <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{favorites.map((c) => <CarCard key={c.id} car={c} />)}</div>)}

      {tab === 'settings' && (
        <div className="grid md:grid-cols-2 gap-8">
          <form onSubmit={savePassword} className="card p-6 space-y-4">
            <h2 className="font-bold">Change password</h2>
            <div><label className="label">Current password</label><input type="password" required className="input" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} /></div>
            <div><label className="label">New password (min 8)</label><input type="password" required minLength={8} className="input" value={pw.password} onChange={(e) => setPw({ ...pw, password: e.target.value })} /></div>
            <button className="btn-primary">Update password</button>
          </form>
          <div className="card p-6 space-y-4 md:col-span-2">
            <h2 className="font-bold">Two-factor authentication (2FA)</h2>
            {user.twofa_enabled ? (
              <form onSubmit={disableTwofa} className="space-y-4 max-w-md">
                <p className="text-sm text-green-400">
                  2FA is ON ({user.twofa_method === 'totp' ? 'authenticator app' : 'code by e-mail'}). You need a code every time you log in.
                </p>
                <div><label className="label">Password</label>
                  <input type="password" required className="input" value={tfOff.password} onChange={(e) => setTfOff({ ...tfOff, password: e.target.value })} /></div>
                {user.twofa_method === 'totp' && (
                  <div><label className="label">Current code from the app</label>
                    <input inputMode="numeric" maxLength={6} required className="input" value={tfOff.code} onChange={(e) => setTfOff({ ...tfOff, code: e.target.value.replace(/\D/g, '') })} /></div>
                )}
                <button className="btn-danger" disabled={tfBusy}>{tfBusy ? 'Please wait…' : 'Turn off 2FA'}</button>
              </form>
            ) : !tf ? (
              <div className="space-y-4">
                <p className="text-sm text-white/60">Add a second step to your login. Choose a method:</p>
                <div className="flex flex-wrap gap-3">
                  <button className="btn-primary" disabled={tfBusy} onClick={() => startTwofa('totp')}>Authenticator app (recommended)</button>
                  <button className="btn-primary" disabled={tfBusy} onClick={() => startTwofa('email')}>Code by e-mail</button>
                </div>
              </div>
            ) : (
              <form onSubmit={enableTwofa} className="space-y-4 max-w-md">
                {tf.method === 'totp' ? (
                  <>
                    <p className="text-sm text-white/60">1. Scan this QR code with Google Authenticator, Microsoft Authenticator or Authy.</p>
                    <img src={tf.qr} alt="2FA QR code" className="bg-white p-2 w-48 h-48" />
                    <p className="text-xs text-white/50 break-all">Or enter the key manually: <b className="text-white">{tf.secret}</b></p>
                    <p className="text-sm text-white/60">2. Enter the 6-digit code from the app to confirm:</p>
                  </>
                ) : (
                  <p className="text-sm text-white/60">We sent a 6-digit code to <b>{user.email}</b>. Enter it to confirm (valid 5 minutes):</p>
                )}
                <input inputMode="numeric" maxLength={6} required autoFocus className="input text-center text-2xl tracking-[0.4em]" placeholder="000000"
                  value={tfCode} onChange={(e) => setTfCode(e.target.value.replace(/\D/g, ''))} />
                <div className="flex gap-4 items-center">
                  <button className="btn-primary" disabled={tfBusy || tfCode.length !== 6}>{tfBusy ? 'Checking…' : 'Confirm and enable'}</button>
                  <button type="button" className="text-sm text-white/50 hover:text-white" onClick={() => setTf(null)}>Cancel</button>
                </div>
              </form>
            )}
          </div>
          <div className="card p-6 space-y-4">
            <h2 className="font-bold text-red-400">Danger zone</h2>
            <p className="text-sm text-white/60">Deleting your account removes your favorites and inquiries permanently.</p>
            <button className="btn-danger" onClick={deleteAccount}>Delete my account</button>
          </div>
        </div>
      )}
    </div>
  );
}
