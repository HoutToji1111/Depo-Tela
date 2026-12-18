-- Run this in pgAdmin 4: right-click student_system -> Query Tool -> paste -> press Run (F5)

DROP TABLE IF EXISTS session;
DROP TABLE IF EXISTS pending_changes CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS attendance CASCADE;
DROP TABLE IF EXISTS students CASCADE;
DROP TABLE IF EXISTS classes CASCADE;
DROP TABLE IF EXISTS teachers CASCADE;
DROP TABLE IF EXISTS history CASCADE;

CREATE TABLE teachers (
  id         SERIAL PRIMARY KEY,
  full_name  VARCHAR(100) NOT NULL,
  email      VARCHAR(120) UNIQUE,
  phone      VARCHAR(30)
);

CREATE TABLE classes (
  id          SERIAL PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  room        VARCHAR(30),
  teacher_id  INT REFERENCES teachers(id) ON DELETE SET NULL
);

CREATE TABLE students (
  id         SERIAL PRIMARY KEY,
  full_name  VARCHAR(100) NOT NULL,
  gender     VARCHAR(10)  NOT NULL CHECK (gender IN ('Male','Female','Other')),
  email      VARCHAR(120) UNIQUE,
  dob        DATE,
  class_id   INT REFERENCES classes(id) ON DELETE SET NULL
);

CREATE TABLE attendance (
  id          SERIAL PRIMARY KEY,
  student_id  INT  NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  class_id    INT  NOT NULL REFERENCES classes(id)  ON DELETE CASCADE,
  date        DATE NOT NULL DEFAULT CURRENT_DATE,
  status      VARCHAR(10) NOT NULL CHECK (status IN ('Present','Absent','Late','Excused')),
  UNIQUE (student_id, class_id, date)
);

-- History log: every create / update / delete is recorded here
CREATE TABLE history (
  id          SERIAL PRIMARY KEY,
  entity      VARCHAR(30) NOT NULL,
  entity_id   INT,
  action      VARCHAR(10) NOT NULL CHECK (action IN ('CREATE','UPDATE','DELETE')),
  details     JSONB,
  created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Login accounts. The app inserts the first admin from ADMIN_EMAIL / ADMIN_PASSWORD in .env.
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(120) NOT NULL UNIQUE,
  password_hash TEXT,
  google_id     VARCHAR(255) UNIQUE,
  role          VARCHAR(12) NOT NULL DEFAULT 'operation' CHECK (role IN ('admin', 'operation')),
  created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT users_email_lower CHECK (email = lower(email)),
  CONSTRAINT users_has_login CHECK (password_hash IS NOT NULL OR google_id IS NOT NULL)
);

-- Sign-in sessions (so a restart does not log everyone out)
CREATE TABLE "session" (
  "sid" varchar NOT NULL PRIMARY KEY,
  "sess" json NOT NULL,
  "expire" timestamp(6) NOT NULL
);
CREATE INDEX "IDX_session_expire" ON "session" ("expire");

-- Operation CRUD waits here until an admin approves or rejects it
CREATE TABLE pending_changes (
  id            SERIAL PRIMARY KEY,
  entity        VARCHAR(30) NOT NULL,
  entity_id     INT,
  action        VARCHAR(10) NOT NULL CHECK (action IN ('CREATE','UPDATE','DELETE')),
  payload       JSONB NOT NULL,
  status        VARCHAR(12) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  requested_by  INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewed_by   INT REFERENCES users(id) ON DELETE SET NULL,
  created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
  reviewed_at   TIMESTAMP
);
CREATE INDEX pending_changes_status_idx ON pending_changes (status, created_at DESC);

-- Sample data (optional)
INSERT INTO teachers (full_name, email, phone) VALUES
  ('Sok Dara', 'dara@school.edu', '012345678'),
  ('Chan Sreyleak', 'sreyleak@school.edu', '098765432');

INSERT INTO classes (name, room, teacher_id) VALUES
  ('IT Year 1', 'A101', 1),
  ('IT Year 2', 'B202', 2);

INSERT INTO students (full_name, gender, email, dob, class_id) VALUES
  ('Vannak Chhorhoout', 'Male',   'vannak@school.edu', '2004-05-12', 1),
  ('Srey Pich',         'Female', 'sreypich@school.edu', '2005-02-20', 1);
