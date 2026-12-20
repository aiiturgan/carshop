import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../services/api';

export default function Register() {
  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) return setError('Passwords do not match');
    setBusy(true);
    try {
      const { data } = await api.post('/auth/register', { full_name: form.full_name, email: form.email, password: form.password });
      setDone(data.message);
    } catch (err) { setError(errMsg(err)); }
    finally { setBusy(false); }
  };

  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <div className="min-h-[80vh] grid place-items-center px-4 py-16">
      <div className="card w-full max-w-md p-8">
        <h1 className="text-3xl font-black uppercase">Register</h1>
        <div className="w-12 h-1 bg-brand mt-3 mb-6" />
        {done ? (
          <div className="space-y-4">
            <div className="p-4 border border-green-700 text-green-400 text-sm">{done}</div>
            <Link to="/login" className="btn-primary w-full">Go to login</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            {error && <div className="p-3 text-sm border border-red-600 text-red-400">{error}</div>}
            <div><label className="label">Full name</label><input required minLength={2} className="input" {...f('full_name')} /></div>
            <div><label className="label">Gmail / e-mail</label><input type="email" required className="input" {...f('email')} /></div>
            <div><label className="label">Password (min 8 characters)</label><input type="password" required minLength={8} className="input" {...f('password')} /></div>
            <div><label className="label">Confirm password</label><input type="password" required minLength={8} className="input" {...f('confirm')} /></div>
            <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
            <p className="text-sm text-white/50 text-center">Already registered? <Link to="/login" className="text-brand hover:underline">Login</Link></p>
          </form>
        )}
      </div>
    </div>
  );
}
