-- MY LIFE OS — маълумоти ибтидоӣ (намуна) барои schema.sql
-- Корбари намунавӣ: demo / Demo-2026!  (пароль ҳеш шудааст)
BEGIN;
SET TIME ZONE 'Asia/Dushanbe';

-- Китобхонаи хӯрокҳо (арзишҳои тахминӣ барои 100 г)
INSERT INTO food_items (user_id, name_tj, name_ru, kcal_100g, protein_100g, fat_100g, carbs_100g) VALUES
 (NULL,'Нон','Лепёшка',265,8,3,51),(NULL,'Оши палав','Плов',210,6,10,24),(NULL,'Шӯрбо','Шурпа',60,3,3,5),(NULL,'Лағмон','Лагман',130,6,5,16),
 (NULL,'Манту','Манты',220,10,11,20),(NULL,'Самбӯса','Самса',300,9,18,26),(NULL,'Қурутоб','Курутоб',180,6,10,17),(NULL,'Тухм','Яйцо',155,13,11,1),
 (NULL,'Биринҷи пухта','Рис варёный',130,2.7,0.3,28),(NULL,'Гӯшти гов','Говядина',250,26,15,0),(NULL,'Мурғ (сина)','Курица (грудка)',165,31,3.6,0),
 (NULL,'Йогурт','Йогурт',60,3.5,3.3,4.7),(NULL,'Кефир','Кефир',40,3,1,4),(NULL,'Шир','Молоко',52,2.8,2.5,4.7),(NULL,'Панир','Сыр',350,25,27,2),
 (NULL,'Себ','Яблоко',52,0.3,0.2,14),(NULL,'Банан','Банан',89,1.1,0.3,23),(NULL,'Сабзавот / салат','Овощи / салат',25,1,0.2,5),
 (NULL,'Картошка','Картофель',87,2,0.1,20),(NULL,'Гречка','Гречка',110,4,1,21),(NULL,'Макарон','Макароны',158,6,1,31),(NULL,'Нахӯд','Нут',164,9,2.6,27),
 (NULL,'Чормағз','Грецкий орех',654,15,65,14),(NULL,'Мавиз','Изюм',299,3,0.5,79),(NULL,'Чой бе шакар','Чай без сахара',1,0,0,0);

INSERT INTO users (username, password, first_name, lang, height_cm, birth_year, start_balance, month_budget, savings_goal)
VALUES ('demo', 'pbkdf2_sha256$1000000$9f2cf327fdefa1043aeeb5$b7MkPEWoJ0cHpdFagZtAx77XWV0f/MzXxUESEX/tooc=', 'Фирдавс', 'tj', 175, 2004, 200.00, 3000.00, 1000.00);

INSERT INTO monthly_plans (user_id, client_id, month, title, budget)
SELECT id, 'plan-2026-12', DATE '2026-12-01', 'Нақшаи декабр', 3000 FROM users WHERE username='demo';

INSERT INTO goals (user_id, client_id, monthly_plan_id, title, category, start_date, end_date, priority, days, pref_time, session_minutes, metric, target_value)
SELECT u.id, g.cid, p.id, g.title, g.cat, DATE '2026-12-01', DATE '2026-12-31', g.prio, g.days::jsonb, g.t::time, g.mins, g.metric, g.target
FROM users u JOIN monthly_plans p ON p.user_id = u.id,
(VALUES ('g-en','Омӯзиши забони англисӣ','study','high','[1,2,3,4,5,6]','16:00',60,'sessions',NULL),
        ('g-law','Омӯзиши ҳуқуқ','study','high','[1,2,3,4,5,6]','15:00',60,'sessions',NULL),
        ('g-gym','Машқ дар толори варзиш','sport','mid','[1,3,5]','17:00',90,'sessions',NULL),
        ('g-code','Омӯзиши барномасозӣ','study','mid','[1,2,3,4,5]','20:00',60,'sessions',NULL),
        ('g-book','Хондани китоб','reading','mid','[0,1,2,3,4,5,6]','21:00',45,'sessions',NULL),
        ('g-save','Пасандози 1 000 сомонӣ','finance','high','[]',NULL,0,'savings',1000),
        ('g-weight','Кам кардани вазн','health','mid','[]',NULL,0,'weight',70)) AS g(cid,title,cat,prio,days,t,mins,metric,target)
WHERE u.username='demo';

INSERT INTO schedules (user_id, client_id, time, duration_min, title, category, days)
SELECT u.id, s.cid, s.t::time, s.m, s.title, s.cat, s.days::jsonb FROM users u,
(VALUES ('s1','05:30',15,'Бедоршавӣ','personal','[0,1,2,3,4,5,6]'),('s2','06:00',20,'Машқи пагоҳирӯзӣ','sport','[0,1,2,3,4,5,6]'),
        ('s3','06:30',30,'Наҳорӣ','meal','[0,1,2,3,4,5,6]'),('s4','08:00',300,'Дарсҳо','study','[1,2,3,4,5,6]'),
        ('s5','13:30',30,'Хӯроки нисфирӯзӣ','meal','[0,1,2,3,4,5,6]'),('s6','19:00',30,'Шом','meal','[0,1,2,3,4,5,6]'),
        ('s7','22:00',15,'Ҷамъбасти рӯз','personal','[0,1,2,3,4,5,6]'),('s8','23:00',390,'Хоб','rest','[0,1,2,3,4,5,6]')) AS s(cid,t,m,title,cat,days)
WHERE u.username='demo';

-- Вазифаҳо барои 3 рӯз (намуна)
INSERT INTO daily_tasks (user_id, client_id, goal_id, date, time, duration_min, title, category, done, skip_reason, generated_key)
SELECT u.id, t.cid, (SELECT id FROM goals WHERE client_id=t.goal AND user_id=u.id), t.d::date, t.t::time, t.m, t.title, t.cat, t.done, t.skip, COALESCE('g:'||t.goal,'')
FROM users u,
(VALUES ('t1','2026-12-11','15:00',60,'Омӯзиши ҳуқуқ','study','g-law',TRUE,''),('t2','2026-12-11','16:00',60,'Омӯзиши забони англисӣ','study','g-en',TRUE,''),
        ('t3','2026-12-11','17:00',90,'Машқ дар толори варзиш','sport','g-gym',FALSE,'Вақт нарасид'),('t4','2026-12-11','20:00',60,'Омӯзиши барномасозӣ','study','g-code',TRUE,''),
        ('t5','2026-12-12','15:00',60,'Омӯзиши ҳуқуқ','study','g-law',TRUE,''),('t6','2026-12-12','16:00',60,'Омӯзиши забони англисӣ','study','g-en',FALSE,'Хаста будам'),
        ('t7','2026-12-12','21:00',45,'Хондани китоб','reading','g-book',TRUE,''),('t8','2026-12-13','10:00',120,'Иҷрои корҳои шахсӣ','personal',NULL,FALSE,''),
        ('t9','2026-12-13','21:00',45,'Хондани китоб','reading','g-book',FALSE,'')) AS t(cid,d,t,m,title,cat,goal,done,skip)
WHERE u.username='demo';

INSERT INTO incomes (user_id, client_id, title, category, price, quantity, amount, date, time, payment_type)
SELECT id, 'i1', 'Стипендия', 'salary', 600, 1, 600, DATE '2026-12-01', TIME '10:00', 'card' FROM users WHERE username='demo'
UNION ALL SELECT id, 'i2', 'Тӯҳфа аз падар', 'gift', 1500, 1, 1500, DATE '2026-12-05', TIME '18:00', 'cash' FROM users WHERE username='demo';

INSERT INTO shopping_lists (user_id, client_id, title, date, status)
SELECT id, 'sl1', 'Хариди ҳафта', DATE '2026-12-12', 'done' FROM users WHERE username='demo';
INSERT INTO shopping_items (user_id, client_id, shopping_list_id, name, quantity, unit, planned_price, real_price, bought)
SELECT u.id, i.cid, l.id, i.name, i.q, i.unit, i.plan, i.real, i.bought FROM users u JOIN shopping_lists l ON l.user_id=u.id AND l.client_id='sl1',
(VALUES ('si1','Тухм',10,'pc',15,15,TRUE),('si2','Гӯшт',1,'kg',100,110,TRUE),('si3','Биринҷ',2,'kg',30,28,TRUE),('si4','Мева',1,'kg',20,20,TRUE),('si5','Йогурт',2,'pc',16,16,TRUE))
AS i(cid,name,q,unit,plan,real,bought) WHERE u.username='demo';

INSERT INTO expenses (user_id, client_id, title, category, price, quantity, amount, date, time, payment_type, shopping_list_id)
SELECT u.id, e.cid, e.title, e.cat, e.price, e.q, e.amount, e.d::date, e.t::time, e.pay, CASE WHEN e.cid='e5' THEN (SELECT id FROM shopping_lists WHERE client_id='sl1') END
FROM users u,
(VALUES ('e1','Интернет (моҳона)','internet',100,1,100,'2026-12-01','09:00','card'),('e2','Автобус','transport',2,10,20,'2026-12-08','08:00','cash'),
        ('e3','Курта','clothes',350,1,350,'2026-12-10','16:00','card'),('e4','Пасандоз','savings',300,1,300,'2026-12-10','20:00','transfer'),
        ('e5','Хариди ҳафта','food',189,1,189,'2026-12-12','12:00','cash'),('e6','Нон ва шир','food',7.5,2,15,'2026-12-13','08:30','cash'))
AS e(cid,title,cat,price,q,amount,d,t,pay) WHERE u.username='demo';

INSERT INTO budgets (user_id, month, category, limit_amount)
SELECT u.id, DATE '2026-12-01', b.cat, b.lim FROM users u,
(VALUES ('__total__',3000),('food',1200),('transport',200),('internet',100),('phone',50),('clothes',300),('health',150),('sport',100),('study',200),('personal',200),('leisure',150),('other',150)) AS b(cat,lim)
WHERE u.username='demo';

INSERT INTO meals (user_id, client_id, date, time, meal_type, name, grams, kcal, protein, fat, carbs, price)
SELECT id, 'm1', DATE '2026-12-13', TIME '07:00', 'breakfast', 'Тухм ва нон', 200, 420, 18, 14, 52, 8 FROM users WHERE username='demo'
UNION ALL SELECT id, 'm2', DATE '2026-12-13', TIME '13:30', 'lunch', 'Оши палав', 300, 630, 18, 30, 72, 25 FROM users WHERE username='demo';

INSERT INTO health_records (user_id, client_id, date, weight_kg, water_ml, sleep_hours, sleep_quality, steps, mood)
SELECT u.id, 'h'||g::text, DATE '2026-12-01' + g, 73.0 - g*0.15, 1800 + (g % 4) * 200, 6.5 + (g % 3) * 0.5, 3 + (g % 3), 6000 + g*150, 4
FROM users u, generate_series(0, 12) g WHERE u.username='demo';

INSERT INTO workouts (user_id, client_id, date, time, name, workout_type, duration_min, weight_kg, reps, sets, kcal, result)
SELECT id, 'w1', DATE '2026-12-09', TIME '17:00', 'Жими хобида', 'strength', 60, 40, 10, 4, 360, '4×10 бо 40 кг' FROM users WHERE username='demo'
UNION ALL SELECT id, 'w2', DATE '2026-12-11', TIME '17:00', 'Давидан', 'cardio', 30, 0, 0, 0, 290, '4 км' FROM users WHERE username='demo';

INSERT INTO debts (user_id, client_id, person, debt_type, amount, due_date)
SELECT id, 'd1', 'Акмал', 'lent', 150, DATE '2026-12-25' FROM users WHERE username='demo';

INSERT INTO reminders (user_id, kind, time, every_min, before_min)
SELECT u.id, r.kind, r.t::time, r.every, 5 FROM users u,
(VALUES ('wake','05:30',NULL),('sleep','23:00',NULL),('expense','21:30',NULL),('water',NULL,90)) AS r(kind,t,every) WHERE u.username='demo';

COMMIT;
