-- MY LIFE OS — схемаи пойгоҳи маълумот (PostgreSQL 16)
-- Маблағҳо: NUMERIC(12,2), асъор TJS (сомонӣ). Вақт: Asia/Dushanbe.
-- Сабтҳо ҳазф намешаванд: deleted_at (soft delete). Ҳама ҷадвалҳо ба users пайваст мебошанд.
-- Эзоҳ: дар Docker ҷадвалҳоро миграцияҳои Django месозанд; ин файл барои маълумот/истифодаи мустақил аст.

BEGIN;
SET TIME ZONE 'Asia/Dushanbe';

CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    username        VARCHAR(150) NOT NULL UNIQUE,
    password        VARCHAR(128) NOT NULL,              -- ҳеш (PBKDF2), на пароли кушода
    first_name      VARCHAR(150) NOT NULL DEFAULT '',
    last_name       VARCHAR(150) NOT NULL DEFAULT '',
    email           VARCHAR(254) NOT NULL DEFAULT '',
    is_staff        BOOLEAN NOT NULL DEFAULT FALSE,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    is_superuser    BOOLEAN NOT NULL DEFAULT FALSE,
    last_login      TIMESTAMPTZ,
    date_joined     TIMESTAMPTZ NOT NULL DEFAULT now(),
    lang            VARCHAR(2) NOT NULL DEFAULT 'tj' CHECK (lang IN ('tj','ru')),
    height_cm       SMALLINT CHECK (height_cm > 0),
    birth_year      SMALLINT,
    timezone        VARCHAR(64) NOT NULL DEFAULT 'Asia/Dushanbe',
    currency        CHAR(3) NOT NULL DEFAULT 'TJS',
    start_balance   NUMERIC(12,2) NOT NULL DEFAULT 0,
    month_budget    NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (month_budget >= 0),
    savings_goal    NUMERIC(12,2) NOT NULL DEFAULT 0,
    water_goal_ml   INTEGER NOT NULL DEFAULT 2500,
    sleep_goal_h    NUMERIC(4,1) NOT NULL DEFAULT 8.0,
    kcal_goal       INTEGER NOT NULL DEFAULT 2200,
    steps_goal      INTEGER NOT NULL DEFAULT 8000
);

CREATE TABLE monthly_plans (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id   VARCHAR(64) NOT NULL,
    month       DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
    title       VARCHAR(160) NOT NULL DEFAULT '',
    notes       TEXT NOT NULL DEFAULT '',
    budget      NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at  TIMESTAMPTZ,
    UNIQUE (user_id, client_id)
);

CREATE TABLE goals (
    id               BIGSERIAL PRIMARY KEY,
    user_id          BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id        VARCHAR(64) NOT NULL,
    monthly_plan_id  BIGINT REFERENCES monthly_plans(id) ON DELETE SET NULL,
    title            VARCHAR(160) NOT NULL,
    description      TEXT NOT NULL DEFAULT '',
    category         VARCHAR(24) NOT NULL DEFAULT 'study',
    start_date       DATE NOT NULL,
    end_date         DATE NOT NULL,
    priority         VARCHAR(4) NOT NULL DEFAULT 'mid' CHECK (priority IN ('high','mid','low')),
    days             JSONB NOT NULL DEFAULT '[]',          -- 0=якшанбе … 6=шанбе
    pref_time        TIME,
    session_minutes  INTEGER NOT NULL DEFAULT 60 CHECK (session_minutes >= 0),
    metric           VARCHAR(10) NOT NULL DEFAULT 'sessions' CHECK (metric IN ('sessions','weight','savings')),
    target_value     NUMERIC(12,2),
    start_value      NUMERIC(12,2),
    status           VARCHAR(8) NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','done')),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at       TIMESTAMPTZ,
    UNIQUE (user_id, client_id),
    CHECK (end_date >= start_date)
);

CREATE TABLE schedules (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id     VARCHAR(64) NOT NULL,
    time          TIME NOT NULL,
    duration_min  INTEGER NOT NULL DEFAULT 30,
    title         VARCHAR(160) NOT NULL,
    category      VARCHAR(24) NOT NULL DEFAULT 'personal',
    days          JSONB NOT NULL DEFAULT '[]',
    cost          NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at    TIMESTAMPTZ,
    UNIQUE (user_id, client_id)
);

CREATE TABLE daily_tasks (
    id             BIGSERIAL PRIMARY KEY,
    user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id      VARCHAR(64) NOT NULL,
    goal_id        BIGINT REFERENCES goals(id) ON DELETE SET NULL,
    date           DATE NOT NULL,
    time           TIME NOT NULL,
    duration_min   INTEGER NOT NULL DEFAULT 60 CHECK (duration_min >= 0),
    title          VARCHAR(160) NOT NULL,
    category       VARCHAR(24) NOT NULL DEFAULT 'personal',
    cost           NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
    done           BOOLEAN NOT NULL DEFAULT FALSE,
    done_at        TIMESTAMPTZ,
    skip_reason    VARCHAR(300) NOT NULL DEFAULT '',
    remind         BOOLEAN NOT NULL DEFAULT TRUE,
    note           TEXT NOT NULL DEFAULT '',
    generated_key  VARCHAR(80) NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at     TIMESTAMPTZ,
    UNIQUE (user_id, client_id)
);
CREATE INDEX daily_tasks_user_date ON daily_tasks (user_id, date) WHERE deleted_at IS NULL;

CREATE TABLE incomes (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id     VARCHAR(64) NOT NULL,
    title         VARCHAR(160) NOT NULL,
    category      VARCHAR(24) NOT NULL CHECK (category IN ('salary','business','received','gift','other_in')),
    price         NUMERIC(12,2) NOT NULL DEFAULT 0,
    quantity      NUMERIC(12,3) NOT NULL DEFAULT 1 CHECK (quantity > 0),
    amount        NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    date          DATE NOT NULL,
    time          TIME,
    payment_type  VARCHAR(10) NOT NULL DEFAULT 'cash' CHECK (payment_type IN ('cash','card','transfer','wallet')),
    note          TEXT NOT NULL DEFAULT '',
    receipt       VARCHAR(255),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at    TIMESTAMPTZ,
    UNIQUE (user_id, client_id)
);
CREATE INDEX incomes_user_date ON incomes (user_id, date) WHERE deleted_at IS NULL;

CREATE TABLE shopping_lists (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id   VARCHAR(64) NOT NULL,
    title       VARCHAR(160) NOT NULL,
    date        DATE NOT NULL,
    status      VARCHAR(6) NOT NULL DEFAULT 'open' CHECK (status IN ('open','done')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at  TIMESTAMPTZ,
    UNIQUE (user_id, client_id)
);

CREATE TABLE meals (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id   VARCHAR(64) NOT NULL,
    date        DATE NOT NULL,
    time        TIME,
    meal_type   VARCHAR(10) NOT NULL DEFAULT 'lunch' CHECK (meal_type IN ('breakfast','lunch','dinner','snack')),
    name        VARCHAR(160) NOT NULL,
    grams       NUMERIC(8,1) NOT NULL DEFAULT 0,
    kcal        INTEGER NOT NULL DEFAULT 0 CHECK (kcal >= 0),
    protein     NUMERIC(7,2) NOT NULL DEFAULT 0,
    fat         NUMERIC(7,2) NOT NULL DEFAULT 0,
    carbs       NUMERIC(7,2) NOT NULL DEFAULT 0,
    price       NUMERIC(12,2) NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at  TIMESTAMPTZ,
    UNIQUE (user_id, client_id)
);

CREATE TABLE expenses (
    id                BIGSERIAL PRIMARY KEY,
    user_id           BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id         VARCHAR(64) NOT NULL,
    title             VARCHAR(160) NOT NULL,
    category          VARCHAR(24) NOT NULL CHECK (category IN ('food','transport','internet','phone','clothes','health','sport','study','personal','leisure','savings','debt','other')),
    price             NUMERIC(12,2) NOT NULL DEFAULT 0,
    quantity          NUMERIC(12,3) NOT NULL DEFAULT 1 CHECK (quantity > 0),
    amount            NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    date              DATE NOT NULL,
    time              TIME,
    payment_type      VARCHAR(10) NOT NULL DEFAULT 'cash' CHECK (payment_type IN ('cash','card','transfer','wallet')),
    note              TEXT NOT NULL DEFAULT '',
    receipt           VARCHAR(255),
    shopping_list_id  BIGINT REFERENCES shopping_lists(id) ON DELETE SET NULL,
    meal_id           BIGINT REFERENCES meals(id) ON DELETE SET NULL,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at        TIMESTAMPTZ,
    UNIQUE (user_id, client_id)
);
CREATE INDEX expenses_user_date ON expenses (user_id, date) WHERE deleted_at IS NULL;
-- Пешгирӣ аз сабти дукаратаи харид: як рӯйхат — танҳо як хароҷоти фаъол
CREATE UNIQUE INDEX expenses_one_per_shopping_list ON expenses (shopping_list_id) WHERE shopping_list_id IS NOT NULL AND deleted_at IS NULL;

CREATE TABLE budgets (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    month         DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
    category      VARCHAR(24) NOT NULL,                  -- '__total__' = буҷети умумии моҳ
    limit_amount  NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (limit_amount >= 0),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, month, category)
);

CREATE TABLE shopping_items (
    id                BIGSERIAL PRIMARY KEY,
    user_id           BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id         VARCHAR(64) NOT NULL,
    shopping_list_id  BIGINT NOT NULL REFERENCES shopping_lists(id) ON DELETE CASCADE,
    name              VARCHAR(160) NOT NULL,
    quantity          NUMERIC(10,3) NOT NULL DEFAULT 1,
    unit              VARCHAR(5) NOT NULL DEFAULT 'pc' CHECK (unit IN ('pc','kg','g','l','pack')),
    planned_price     NUMERIC(12,2) NOT NULL DEFAULT 0,
    real_price        NUMERIC(12,2),
    bought            BOOLEAN NOT NULL DEFAULT FALSE,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at        TIMESTAMPTZ,
    UNIQUE (user_id, client_id)
);

CREATE TABLE food_items (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT REFERENCES users(id) ON DELETE CASCADE,   -- NULL = китобхонаи умумӣ
    name_tj       VARCHAR(120) NOT NULL,
    name_ru       VARCHAR(120) NOT NULL,
    kcal_100g     NUMERIC(7,2) NOT NULL,
    protein_100g  NUMERIC(6,2) NOT NULL,
    fat_100g      NUMERIC(6,2) NOT NULL,
    carbs_100g    NUMERIC(6,2) NOT NULL
);

CREATE TABLE health_records (
    id             BIGSERIAL PRIMARY KEY,
    user_id        BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id      VARCHAR(64) NOT NULL,
    date           DATE NOT NULL,
    weight_kg      NUMERIC(5,2) CHECK (weight_kg > 0),
    water_ml       INTEGER NOT NULL DEFAULT 0 CHECK (water_ml >= 0),
    sleep_hours    NUMERIC(4,2) CHECK (sleep_hours BETWEEN 0 AND 24),
    sleep_quality  SMALLINT CHECK (sleep_quality BETWEEN 1 AND 5),
    steps          INTEGER CHECK (steps >= 0),
    activity_min   INTEGER CHECK (activity_min >= 0),
    mood           SMALLINT CHECK (mood BETWEEN 1 AND 5),
    note           TEXT NOT NULL DEFAULT '',
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at     TIMESTAMPTZ,
    UNIQUE (user_id, client_id),
    UNIQUE (user_id, date)
);

CREATE TABLE workouts (
    id            BIGSERIAL PRIMARY KEY,
    user_id       BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id     VARCHAR(64) NOT NULL,
    date          DATE NOT NULL,
    time          TIME,
    name          VARCHAR(160) NOT NULL,
    workout_type  VARCHAR(10) NOT NULL DEFAULT 'strength' CHECK (workout_type IN ('strength','cardio','walk','flex','sport','swim')),
    duration_min  INTEGER NOT NULL DEFAULT 0,
    weight_kg     NUMERIC(6,2) NOT NULL DEFAULT 0,
    reps          INTEGER NOT NULL DEFAULT 0,
    sets          INTEGER NOT NULL DEFAULT 0,
    kcal          INTEGER NOT NULL DEFAULT 0,
    result        TEXT NOT NULL DEFAULT '',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at    TIMESTAMPTZ,
    UNIQUE (user_id, client_id)
);

CREATE TABLE debts (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id   VARCHAR(64) NOT NULL,
    person      VARCHAR(120) NOT NULL,
    debt_type   VARCHAR(4) NOT NULL CHECK (debt_type IN ('owe','lent')),
    amount      NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    due_date    DATE,
    paid        BOOLEAN NOT NULL DEFAULT FALSE,
    note        TEXT NOT NULL DEFAULT '',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at  TIMESTAMPTZ,
    UNIQUE (user_id, client_id)
);

CREATE TABLE reminders (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    kind        VARCHAR(10) NOT NULL CHECK (kind IN ('wake','sleep','expense','water','meal','class','workout','task')),
    time        TIME,
    every_min   INTEGER,
    before_min  INTEGER NOT NULL DEFAULT 5,
    enabled     BOOLEAN NOT NULL DEFAULT TRUE,
    label       VARCHAR(160) NOT NULL DEFAULT '',
    UNIQUE (user_id, kind)
);

CREATE TABLE reports (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    period      VARCHAR(5) NOT NULL CHECK (period IN ('day','week','month')),
    start_date  DATE NOT NULL,
    end_date    DATE NOT NULL,
    data        JSONB NOT NULL DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ai_conversations (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id   VARCHAR(64) NOT NULL DEFAULT '',
    role        VARCHAR(10) NOT NULL CHECK (role IN ('user','assistant')),
    content     TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE user_documents (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key         VARCHAR(80) NOT NULL,
    data        JSONB NOT NULL DEFAULT '{}',
    ts          BIGINT NOT NULL DEFAULT 0,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, key)
);

-- ===== Намоишҳо (views) барои ҳисоботҳо =====
CREATE VIEW v_month_finance AS
SELECT u.id AS user_id, m.month,
       COALESCE((SELECT SUM(amount) FROM incomes i WHERE i.user_id = u.id AND i.deleted_at IS NULL AND date_trunc('month', i.date) = m.month), 0)::NUMERIC(12,2) AS income,
       COALESCE((SELECT SUM(amount) FROM expenses e WHERE e.user_id = u.id AND e.deleted_at IS NULL AND date_trunc('month', e.date) = m.month), 0)::NUMERIC(12,2) AS expense,
       COALESCE((SELECT SUM(amount) FROM expenses e WHERE e.user_id = u.id AND e.deleted_at IS NULL AND e.category = 'savings' AND date_trunc('month', e.date) = m.month), 0)::NUMERIC(12,2) AS savings
FROM users u
CROSS JOIN LATERAL (SELECT DISTINCT date_trunc('month', d)::DATE AS month FROM (
    SELECT date AS d FROM incomes WHERE user_id = u.id UNION SELECT date FROM expenses WHERE user_id = u.id) x) m;

CREATE VIEW v_category_limits AS
SELECT b.user_id, b.month, b.category, b.limit_amount,
       COALESCE(SUM(e.amount), 0)::NUMERIC(12,2) AS spent,
       (COALESCE(SUM(e.amount), 0) > b.limit_amount AND b.limit_amount > 0) AS over_limit
FROM budgets b
LEFT JOIN expenses e ON e.user_id = b.user_id AND e.category = b.category AND e.deleted_at IS NULL
     AND e.date >= b.month AND e.date < (b.month + INTERVAL '1 month')
WHERE b.category <> '__total__'
GROUP BY b.user_id, b.month, b.category, b.limit_amount;

CREATE VIEW v_daily_progress AS
SELECT user_id, date, COUNT(*) AS total, COUNT(*) FILTER (WHERE done) AS done,
       ROUND(100.0 * COUNT(*) FILTER (WHERE done) / NULLIF(COUNT(*), 0)) AS percent,
       SUM(duration_min) AS planned_min, COALESCE(SUM(duration_min) FILTER (WHERE done), 0) AS done_min
FROM daily_tasks WHERE deleted_at IS NULL GROUP BY user_id, date;

COMMIT;
