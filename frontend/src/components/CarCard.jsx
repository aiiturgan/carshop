import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import CarImage from './CarImage';
import { money, miles } from '../utils/format';

export default function CarCard({ car }) {
  const { user, favIds, toggleFav } = useAuth();
  const navigate = useNavigate();
  const isFav = favIds.includes(car.id);

  const onHeart = async (e) => {
    e.preventDefault(); // the whole card is a link; don't navigate when clicking the heart
    if (!user) return navigate('/login');
    try { await toggleFav(car.id); } catch { /* ignore */ }
  };

  return (
    <Link to={`/cars/${car.id}`} className="group card block overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:border-brand/60 hover:shadow-xl hover:shadow-brand/10">
      <div className="relative overflow-hidden aspect-[16/10]">
        <CarImage src={car.image_url} brand={car.brand} model={car.model} className="w-full h-full transition-transform duration-700 group-hover:scale-110" />
        <button onClick={onHeart} aria-label="Toggle favorite" className="absolute top-3 right-3 w-10 h-10 grid place-items-center bg-black/60 backdrop-blur hover:bg-brand transition">
          <span className={`text-lg ${isFav ? 'text-brand group-hover:text-white' : 'text-white'}`}>{isFav ? '♥' : '♡'}</span>
        </button>
        <span className="absolute bottom-3 left-3 bg-black/70 px-2 py-1 text-[11px] uppercase tracking-wider">{car.fuel_type}</span>
      </div>
      <div className="p-5">
        <div className="text-xs uppercase tracking-widest text-white/50">{car.brand}</div>
        <h3 className="text-lg font-bold mt-0.5">{car.model}</h3>
        <div className="flex gap-3 text-xs text-white/50 mt-2">
          <span>{car.year}</span><span>•</span><span>{miles(car.mileage)}</span><span>•</span><span>{car.transmission}</span>
        </div>
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-line">
          <span className="text-xl font-extrabold">{money(car.price)}</span>
          <span className="text-xs uppercase tracking-wider text-brand group-hover:translate-x-1 transition">Details →</span>
        </div>
      </div>
    </Link>
  );
}
