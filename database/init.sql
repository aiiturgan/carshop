-- CarShop database schema + sample data (runs automatically on first start of the Postgres container)

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          VARCHAR(10) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  is_verified   BOOLEAN NOT NULL DEFAULT FALSE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Two-factor authentication settings (the TOTP secret is stored AES-256-GCM encrypted, never in plain text)
ALTER TABLE users ADD COLUMN IF NOT EXISTS twofa_enabled        BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS twofa_method         VARCHAR(10) CHECK (twofa_method IN ('totp', 'email'));
ALTER TABLE users ADD COLUMN IF NOT EXISTS twofa_secret         TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS twofa_pending_secret TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS twofa_last_step      BIGINT;

CREATE TABLE IF NOT EXISTS cars (
  id           SERIAL PRIMARY KEY,
  brand        VARCHAR(50) NOT NULL,
  model        VARCHAR(80) NOT NULL,
  year         INTEGER NOT NULL CHECK (year BETWEEN 1950 AND 2100),
  price        NUMERIC(12,2) NOT NULL CHECK (price > 0),
  mileage      INTEGER NOT NULL DEFAULT 0 CHECK (mileage >= 0),
  fuel_type    VARCHAR(20) NOT NULL CHECK (fuel_type IN ('Petrol','Diesel','Hybrid','Electric')),
  transmission VARCHAR(20) NOT NULL CHECK (transmission IN ('Automatic','Manual')),
  engine       VARCHAR(120) NOT NULL,
  body_type    VARCHAR(20) NOT NULL CHECK (body_type IN ('Sedan','SUV','Coupe','Hatchback','Wagon','Convertible','Pickup')),
  description  TEXT NOT NULL DEFAULT '',
  image_url    TEXT NOT NULL DEFAULT '',
  gallery      TEXT[] NOT NULL DEFAULT '{}',   -- extra photos for the car details gallery
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS favorites (
  id      SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  car_id  INTEGER NOT NULL REFERENCES cars(id)  ON DELETE CASCADE,
  UNIQUE (user_id, car_id)
);

CREATE TABLE IF NOT EXISTS inquiries (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  car_id     INTEGER REFERENCES cars(id) ON DELETE SET NULL,  -- NULL = general message from the Contact page
  message    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ
);
ALTER TABLE inquiries ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS otp (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  otp_hash   TEXT NOT NULL,                 -- bcrypt hash, never the plain code
  expires_at TIMESTAMPTZ NOT NULL,
  attempts   INTEGER NOT NULL DEFAULT 0     -- wrong guesses, to stop brute force
);

CREATE INDEX IF NOT EXISTS idx_cars_brand ON cars (brand);
CREATE INDEX IF NOT EXISTS idx_cars_price ON cars (price);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites (user_id);
CREATE INDEX IF NOT EXISTS idx_otp_user ON otp (user_id);

-- Sample cars (prices are realistic examples in USD). image_url is empty on purpose:
-- paste real photo links in the Admin Dashboard (see README).
INSERT INTO cars (brand, model, year, price, mileage, fuel_type, transmission, engine, body_type, description) VALUES
('BMW','M3 Competition',2023,84900,12400,'Petrol','Automatic','3.0L Twin-Turbo Inline-6, 503 hp','Sedan','Track-ready super sedan with xDrive, carbon bucket seats and full BMW service history.'),
('BMW','X5 xDrive40i',2022,62500,21300,'Petrol','Automatic','3.0L Turbo Inline-6, 335 hp','SUV','Spacious premium SUV with panoramic roof, Harman Kardon audio and adaptive air suspension.'),
('Mercedes-Benz','E 300',2022,48900,18900,'Petrol','Automatic','2.0L Turbo Inline-4, 255 hp','Sedan','Elegant business sedan with MBUX dual screens, ambient lighting and driver assistance package.'),
('Mercedes-Benz','G 63 AMG',2021,169000,14200,'Petrol','Automatic','4.0L Twin-Turbo V8, 577 hp','SUV','The icon. Handbuilt AMG V8, Night Package, Burmester sound, one careful owner.'),
('Toyota','Camry XSE',2023,31800,8700,'Petrol','Automatic','2.5L Inline-4, 203 hp','Sedan','Sporty and reliable family sedan with leather seats, JBL audio and Toyota Safety Sense.'),
('Toyota','RAV4 Hybrid XSE',2023,36400,11500,'Hybrid','Automatic','2.5L Hybrid, 219 hp (AWD)','SUV','Efficient all-wheel-drive hybrid SUV with two-tone roof and excellent fuel economy.'),
('Lexus','RX 350h',2023,54200,9800,'Hybrid','Automatic','2.5L Hybrid, 246 hp (AWD)','SUV','Quiet, refined luxury hybrid SUV with Mark Levinson audio and heated and ventilated seats.'),
('Lexus','LC 500',2020,79500,16000,'Petrol','Automatic','5.0L V8, 471 hp','Coupe','Stunning grand tourer with a naturally aspirated V8 and a handcrafted interior.'),
('Audi','A6 Prestige',2022,51700,19400,'Petrol','Automatic','3.0L Turbo V6, 335 hp (quattro)','Sedan','Technology-packed executive sedan with Matrix LED headlights and Bang & Olufsen audio.'),
('Audi','RS 6 Avant',2021,109900,17600,'Petrol','Automatic','4.0L Twin-Turbo V8, 591 hp','Wagon','The ultimate family rocket: 0-60 mph in 3.5 s with space for the whole luggage.'),
('Porsche','911 Carrera S',2022,138000,7900,'Petrol','Automatic','3.0L Twin-Turbo Flat-6, 443 hp','Coupe','Sport Chrono package, PASM sport suspension and sport exhaust. Pure driving pleasure.'),
('Porsche','Taycan 4S',2022,89900,12800,'Electric','Automatic','Dual-motor electric, 523 hp','Sedan','Electric performance with 800V fast charging and the Performance Battery Plus.'),
('Tesla','Model 3 Long Range',2023,38900,6500,'Electric','Automatic','Dual-motor electric AWD, 346 hp','Sedan','Up to 330 miles of range, glass roof, Autopilot and over-the-air updates.'),
('Tesla','Model Y Performance',2023,49900,5200,'Electric','Automatic','Dual-motor electric AWD, 456 hp','SUV','Fast, practical electric crossover with a huge trunk and 21-inch Uberturbine wheels.'),
('Changan','UNI-K',2023,27500,9100,'Petrol','Automatic','2.0L Turbo Inline-4, 233 hp','SUV','Modern design, large panoramic roof, 12.3-inch screen and a long list of standard features.'),
('Changan','CS75 Plus',2023,23900,7300,'Petrol','Automatic','1.5L Turbo Inline-4, 181 hp','SUV','Great-value family SUV with a spacious cabin, 360 camera and adaptive cruise control.');
