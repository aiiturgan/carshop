import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errMsg } from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Contact() {
  const { user } = useAuth();
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState({ type: '', text: '' });

  const send = async (e) => {
    e.preventDefault();
    try {
      await api.post('/inquiries', { message });
      setStatus({ type: 'ok', text: 'Thank you! Your message was sent to our team.' });
      setMessage('');
    } catch (err) { setStatus({ type: 'err', text: errMsg(err) }); }
  };

  return (
    <div className="section">
      <h1 className="title mb-10">Contact us</h1>
      <div className="grid md:grid-cols-2 gap-10">
        <div className="space-y-6">
          {[['Showroom', '123 Auto Avenue, Motor City'], ['Phone', '+1 (555) 010-2030'], ['E-mail', 'sales@carshop.example'], ['Opening hours', 'Mon–Sat 9:00–19:00, Sun closed']].map(([k, v]) => (
            <div key={k} className="card p-5"><div className="text-xs uppercase tracking-widest text-brand">{k}</div><div className="mt-1 text-lg">{v}</div></div>
          ))}
        </div>
        <div className="card p-6">
          <h2 className="text-xl font-bold mb-4">Send us a message</h2>
          {user ? (
            <form onSubmit={send} className="space-y-4">
              {status.text && <div className={`p-3 text-sm border ${status.type === 'ok' ? 'border-green-700 text-green-400' : 'border-red-600 text-red-400'}`}>{status.text}</div>}
              <div className="text-sm text-white/50">Sending as {user.full_name} ({user.email})</div>
              <textarea required minLength={5} maxLength={2000} className="input min-h-[160px]" placeholder="How can we help?" value={message} onChange={(e) => setMessage(e.target.value)} />
              <button className="btn-primary w-full">Send message</button>
            </form>
          ) : (
            <div className="text-white/60">
              <p className="mb-4">Please log in to send us a message.</p>
              <Link to="/login" state={{ from: '/contact' }} className="btn-primary">Login</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
