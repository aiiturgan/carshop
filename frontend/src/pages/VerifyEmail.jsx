import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errMsg } from '../services/api';

export default function VerifyEmail() {
  const [sp] = useSearchParams();
  const [state, setState] = useState({ loading: true, ok: false, text: '' });

  useEffect(() => {
    api.get(`/auth/verify-email?token=${encodeURIComponent(sp.get('token') || '')}`)
      .then((r) => setState({ loading: false, ok: true, text: r.data.message }))
      .catch((e) => setState({ loading: false, ok: false, text: errMsg(e) }));
  }, []);

  return (
    <div className="min-h-[70vh] grid place-items-center px-4">
      <div className="card w-full max-w-md p-8 text-center">
        {state.loading ? <p className="text-white/60">Verifying your e-mail…</p> : (
          <>
            <div className={`text-5xl mb-4 ${state.ok ? 'text-green-500' : 'text-brand'}`}>{state.ok ? '✓' : '✕'}</div>
            <p className="mb-6">{state.text}</p>
            <Link to="/login" className="btn-primary">Go to login</Link>
          </>
        )}
      </div>
    </div>
  );
}
