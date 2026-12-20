export const money = (n) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(n));
export const miles = (n) => `${new Intl.NumberFormat('en-US').format(Number(n))} mi`;
export const date = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export const FUEL = ['Petrol', 'Diesel', 'Hybrid', 'Electric'];
export const TRANSMISSION = ['Automatic', 'Manual'];
export const BODY = ['Sedan', 'SUV', 'Coupe', 'Hatchback', 'Wagon', 'Convertible', 'Pickup'];
