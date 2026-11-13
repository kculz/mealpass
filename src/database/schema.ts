export const initialSchema = `
  CREATE TABLE attendants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    display_name TEXT NOT NULL,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin', 'attendant')),
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at TEXT NOT NULL
  );

  CREATE TABLE conferences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    venue TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('draft', 'active', 'completed')),
    allow_partial_payment INTEGER NOT NULL DEFAULT 0 CHECK (allow_partial_payment IN (0, 1)),
    created_at TEXT NOT NULL,
    CHECK (start_date <= end_date)
  );

  CREATE UNIQUE INDEX one_active_conference
    ON conferences(status) WHERE status = 'active';

  CREATE TABLE conference_meals (
    conference_id INTEGER NOT NULL REFERENCES conferences(id) ON DELETE RESTRICT,
    meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner')),
    serving_time TEXT NOT NULL,
    PRIMARY KEY (conference_id, meal_type)
  );

  CREATE TABLE participants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    organisation TEXT,
    photo_uri TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE meal_packages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conference_id INTEGER NOT NULL REFERENCES conferences(id) ON DELETE RESTRICT,
    name TEXT NOT NULL,
    start_date TEXT NOT NULL,
    end_date TEXT NOT NULL,
    selected_dates TEXT NOT NULL DEFAULT '[]',
    meal_types TEXT NOT NULL,
    price_minor_units INTEGER NOT NULL CHECK (price_minor_units >= 0),
    created_at TEXT NOT NULL,
    UNIQUE (conference_id, name)
  );

  CREATE TABLE registrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    conference_id INTEGER NOT NULL REFERENCES conferences(id) ON DELETE RESTRICT,
    participant_id INTEGER NOT NULL REFERENCES participants(id) ON DELETE RESTRICT,
    package_id INTEGER NOT NULL REFERENCES meal_packages(id) ON DELETE RESTRICT,
    registration_number TEXT NOT NULL,
    card_id TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'cancelled')),
    payment_status TEXT NOT NULL DEFAULT 'pending'
      CHECK (payment_status IN ('pending', 'partial', 'paid', 'waived')),
    package_name_snapshot TEXT NOT NULL,
    package_price_minor_units INTEGER NOT NULL CHECK (package_price_minor_units >= 0),
    created_at TEXT NOT NULL,
    UNIQUE (conference_id, registration_number)
  );

  CREATE TABLE entitlements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE RESTRICT,
    meal_date TEXT NOT NULL,
    meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner')),
    UNIQUE (registration_id, meal_date, meal_type)
  );

  CREATE TABLE payments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE RESTRICT,
    amount_minor_units INTEGER NOT NULL CHECK (amount_minor_units > 0),
    method TEXT NOT NULL,
    reference TEXT,
    notes TEXT,
    paid_at TEXT NOT NULL,
    created_by INTEGER NOT NULL REFERENCES attendants(id) ON DELETE RESTRICT
  );

  CREATE TABLE meal_redemptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE RESTRICT,
    meal_date TEXT NOT NULL,
    meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'dinner')),
    attendant_id INTEGER NOT NULL REFERENCES attendants(id) ON DELETE RESTRICT,
    redeemed_at TEXT NOT NULL,
    UNIQUE (registration_id, meal_date, meal_type)
  );

  CREATE TABLE audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_id INTEGER REFERENCES attendants(id) ON DELETE RESTRICT,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id INTEGER,
    details TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX registrations_conference_idx ON registrations(conference_id);
  CREATE INDEX registrations_participant_idx ON registrations(participant_id);
  CREATE INDEX registrations_card_idx ON registrations(card_id);
  CREATE INDEX entitlements_date_meal_idx ON entitlements(meal_date, meal_type);
  CREATE INDEX payments_registration_idx ON payments(registration_id);
  CREATE INDEX redemptions_date_meal_idx ON meal_redemptions(meal_date, meal_type);
  CREATE INDEX audit_logs_actor_idx ON audit_logs(actor_id, created_at);
`;
