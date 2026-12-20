import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="border-t border-line bg-black mt-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 grid gap-8 md:grid-cols-3">
        <div>
          <div className="text-2xl font-black">CAR<span className="text-brand">SHOP</span></div>
          <p className="text-sm text-white/50 mt-3 max-w-xs">Premium new and pre-owned vehicles, inspected and ready to drive.</p>
        </div>
        <div className="text-sm text-white/60 space-y-2">
          <div className="text-white uppercase tracking-wider text-xs font-semibold mb-3">Explore</div>
          <Link to="/cars" className="block hover:text-brand">All cars</Link>
          <Link to="/contact" className="block hover:text-brand">Contact us</Link>
          <Link to="/profile" className="block hover:text-brand">My account</Link>
        </div>
        <div className="text-sm text-white/60 space-y-2">
          <div className="text-white uppercase tracking-wider text-xs font-semibold mb-3">Visit us</div>
          <div>123 Auto Avenue, Motor City</div>
          <div>Mon–Sat: 9:00–19:00</div>
          <div>+1 (555) 010-2030</div>
        </div>
      </div>
      <div className="border-t border-line py-4 text-center text-xs text-white/40">© {new Date().getFullYear()} CarShop. College final project by Jumabek.</div>
    </footer>
  );
}
