import 'package:sqflite_common/sqlite_api.dart';

/// Database layout. Bump [schemaVersion] and extend [upgrade] for changes.
const int schemaVersion = 1;
const String databaseFileName = 'my_gpa.db';

Future<void> configure(Database db) => db.execute('PRAGMA foreign_keys = ON');

Future<void> create(Database db, int version) async {
  final batch = db.batch()
    ..execute('''
      CREATE TABLE app_settings(
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )''')
    ..execute('''
      CREATE TABLE users(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT NOT NULL,
        username_key TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        full_name TEXT NOT NULL DEFAULT '',
        university TEXT NOT NULL DEFAULT '',
        faculty TEXT NOT NULL DEFAULT '',
        specialty TEXT NOT NULL DEFAULT '',
        biometric_enabled INTEGER NOT NULL DEFAULT 0,
        active_record_id INTEGER,
        created_at INTEGER NOT NULL
      )''')
    ..execute('''
      CREATE TABLE user_settings(
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        key TEXT NOT NULL,
        value TEXT NOT NULL,
        PRIMARY KEY(user_id, key)
      )''')
    ..execute('''
      CREATE TABLE records(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        current_semester INTEGER NOT NULL DEFAULT 1
          CHECK(current_semester BETWEEN 1 AND 8),
        goal_gpa REAL,
        created_at INTEGER NOT NULL
      )''')
    ..execute('''
      CREATE TABLE subjects(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        record_id INTEGER NOT NULL REFERENCES records(id) ON DELETE CASCADE,
        semester INTEGER NOT NULL CHECK(semester BETWEEN 1 AND 8),
        position INTEGER NOT NULL CHECK(position BETWEEN 1 AND 8),
        name TEXT NOT NULL DEFAULT '',
        rating1 REAL CHECK(rating1 IS NULL OR rating1 BETWEEN 0 AND 100),
        rating2 REAL CHECK(rating2 IS NULL OR rating2 BETWEEN 0 AND 100),
        exam REAL CHECK(exam IS NULL OR exam BETWEEN 0 AND 100),
        credits REAL NOT NULL DEFAULT 3 CHECK(credits >= 0),
        updated_at INTEGER NOT NULL,
        UNIQUE(record_id, semester, position)
      )''')
    ..execute('''
      CREATE TABLE snapshots(
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at INTEGER NOT NULL,
        reason TEXT NOT NULL,
        payload TEXT NOT NULL
      )''')
    ..execute('CREATE INDEX idx_records_user ON records(user_id)')
    ..execute('CREATE INDEX idx_snapshots_user ON snapshots(user_id, created_at)');
  await batch.commit(noResult: true);
}

Future<void> upgrade(Database db, int from, int to) async {
  // Version 1 is the first release. Later versions add their steps here.
}
