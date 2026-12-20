import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const link = ({ isActive }) =>
    `text-sm uppercase tracking-wider transition hover:text-brand ${isActive ? 'text-brand' : 'text-white/80'}`;
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-50 bg-black/85 backdrop-blur border-b border-line">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="text-2xl font-black tracking-tight" onClick={close}>
          CAR<span className="text-brand">SHOP</span>
        </Link>

        <nav className="hidden md:flex items-center gap-8">
          <NavLink to="/" end className={link}>Home</NavLink>
          <NavLink to="/cars" className={link}>Cars</NavLink>
          <NavLink to="/contact" className={link}>Contact</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin" className={link}>Admin</NavLink>}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <>
              <Link to="/profile" className="text-sm text-white/80 hover:text-brand">{user.full_name.split(' ')[0]}</Link>
              <button className="btn-outline !py-2 !px-4" onClick={() => { logout(); navigate('/'); }}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-outline !py-2 !px-4">Login</Link>
              <Link to="/register" className="btn-primary !py-2 !px-4">Register</Link>
            </>
          )}
        </div>

        <button className="md:hidden text-2xl" onClick={() => setOpen(!open)} aria-label="Menu">{open ? '✕' : '☰'}</button>
      </div>

      {open && (
        <div className="md:hidden border-t border-line bg-black px-4 py-4 flex flex-col gap-4">
          <NavLink to="/" end className={link} onClick={close}>Home</NavLink>
          <NavLink to="/cars" className={link} onClick={close}>Cars</NavLink>
          <NavLink to="/contact" className={link} onClick={close}>Contact</NavLink>
          {user?.role === 'admin' && <NavLink to="/admin" className={link} onClick={close}>Admin</NavLink>}
          {user ? (
            <>
              <NavLink to="/profile" className={link} onClick={close}>Profile</NavLink>
              <button className="btn-outline" onClick={() => { logout(); close(); navigate('/'); }}>Logout</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn-outline" onClick={close}>Login</Link>
              <Link to="/register" className="btn-primary" onClick={close}>Register</Link>
            </>
          )}
        </div>
      )}
    </header>
  );
}
