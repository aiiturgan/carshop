import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login, verifyOtp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState(1); // 1 = e-mail + password, 2 = 6-digit code (2FA)
  const [challenge, setChallenge] = useState(null); // { pending_token, method } when 2FA is on
  const [form, setForm] = useState({ email: '', password: '' });
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [notVerified, setNotVerified] = useState(false);
  const [busy, setBusy] = useState(false);

  const submitCredentials = async (e) => {
    e.preventDefault();
    setError(''); setInfo(''); setNotVerified(false); setBusy(true);
    try {
      const r = await login(form.email, form.password);
      if (r.twoFactor) {
        setChallenge(r.twoFactor); setInfo(r.twoFactor.message); setStep(2);
      } else {
        navigate(location.state?.from || (r.user.role === 'admin' ? '/admin' : '/profile'), { replace: true });
      }
    } catch (err) {
      setError(errMsg(err));
      if (err.response?.data?.code === 'NOT_VERIFIED') setNotVerified(true);
    } finally { setBusy(false); }
  };

  const submitCode = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      const u = await verifyOtp(challenge.pending_token, code);
      navigate(location.state?.from || (u.role === 'admin' ? '/admin' : '/profile'), { replace: true });
    } catch (err) { setError(errMsg(err)); }
    finally { setBusy(false); }
  };

  const resend = async () => {
    try {
      const { data } = await api.post('/auth/resend-verification', { email: form.email });
      setInfo(data.message); setError('');
    } catch (err) { setError(errMsg(err)); }
  };

  return (
    <div className="min-h-[80vh] grid place-items-center px-4 py-16">
      <div className="card w-full max-w-md p-8">
        <h1 className="text-3xl font-black uppercase">{step === 1 ? 'Login' : 'Verify code'}</h1>
        <div className="w-12 h-1 bg-brand mt-3 mb-6" />
        {error && <div className="mb-4 p-3 text-sm border border-red-600 text-red-400">{error}</div>}
        {info && <div className="mb-4 p-3 text-sm border border-green-700 text-green-400">{info}</div>}

        {step === 1 ? (
          <form onSubmit={submitCredentials} className="space-y-4">
            <div><label className="label">E-mail</label>
              <input type="email" required className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div><label className="label">Password</label>
              <input type="password" required className="input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
            <button className="btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : 'Continue'}</button>
            {notVerified && <button type="button" onClick={resend} className="text-sm text-brand hover:underline">Resend verification e-mail</button>}
            <p className="text-sm text-white/50 text-center">No account? <Link to="/register" className="text-brand hover:underline">Register</Link></p>
          </form>
        ) : (
          <form onSubmit={submitCode} className="space-y-4">
            <p className="text-sm text-white/60">
              {challenge?.method === 'totp'
                ? <>Open your authenticator app and enter the 6-digit code for <b>CarShop</b>.</>
                : <>Enter the 6-digit code we sent to <b>{form.email}</b>. It expires in 5 minutes.</>}
            </p>
            <input inputMode="numeric" pattern="\d{6}" maxLength={6} required autoFocus className="input text-center text-3xl tracking-[0.5em]" placeholder="000000"
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <button className="btn-primary w-full" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Verify and log in'}</button>
            <button type="button" className="text-sm text-white/50 hover:text-brand" onClick={() => { setStep(1); setChallenge(null); setCode(''); setError(''); setInfo(''); }}>← Back</button>
          </form>
        )}
      </div>
    </div>
  );
}
