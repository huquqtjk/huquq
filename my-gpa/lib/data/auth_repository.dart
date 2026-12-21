import 'package:sqflite_common/sqlite_api.dart';

import '../domain/models.dart';
import '../services/password_hasher.dart';
import 'app_settings_repository.dart';
import 'study_repository.dart';

enum AuthProblem {
  usernameTooShort,
  usernameTaken,
  passwordTooShort,
  wrongCredentials,
  tooManyAttempts,
}

class AuthException implements Exception {
  const AuthException(this.problem, {this.retryAfter});

  final AuthProblem problem;
  final Duration? retryAfter;

  @override
  String toString() => 'AuthException($problem)';
}

/// Local accounts. Nothing leaves the phone.
class AuthRepository {
  AuthRepository(
    this.db,
    this.study,
    this.settings, {
    this.hasher = const PasswordHasher(),
    DateTime Function()? clock,
  }) : _now = clock ?? DateTime.now;

  static const int minUsername = 3;
  static const int minPassword = 6;
  static const int freeAttempts = 5;

  final Database db;
  final StudyRepository study;
  final AppSettingsRepository settings;
  final PasswordHasher hasher;
  final DateTime Function() _now;

  static String keyOf(String username) => username.trim().toLowerCase();

  Future<bool> hasAccounts() async =>
      (await db.query('users', columns: ['id'], limit: 1)).isNotEmpty;

  Future<UserAccount> register(
    String username,
    String password, {
    required String recordTitle,
  }) async {
    final name = username.trim();
    if (name.length < minUsername) throw const AuthException(AuthProblem.usernameTooShort);
    if (password.length < minPassword) throw const AuthException(AuthProblem.passwordTooShort);
    final key = keyOf(name);
    if (await _row(key) != null) throw const AuthException(AuthProblem.usernameTaken);
    final hash = await hasher.hash(password);
    final id = await db.transaction((txn) async {
      final userId = await txn.insert('users', {
        'username': name,
        'username_key': key,
        'password_hash': hash,
        'created_at': _now().millisecondsSinceEpoch,
      });
      await study.insertRecord(txn, userId: userId, title: recordTitle, activate: true);
      return userId;
    });
    return (await byId(id))!;
  }

  Future<UserAccount> signIn(String username, String password) async {
    final key = keyOf(username);
    await _checkThrottle(key);
    final row = await _row(key);
    // A hash is computed even for unknown names, so timing reveals nothing.
    final stored = row?['password_hash'] as String?;
    final ok = stored == null
        ? await hasher.hash(password).then((_) => false)
        : await hasher.verify(password, stored);
    if (!ok) {
      await _recordFailure(key);
      throw const AuthException(AuthProblem.wrongCredentials);
    }
    await settings.set('fail:$key', '0|0');
    return _user(row!);
  }

  Future<bool> verifyPassword(int userId, String password) async {
    final row = await _rowById(userId);
    return row != null && await hasher.verify(password, row['password_hash']! as String);
  }

  Future<void> changePassword(int userId, String current, String next) async {
    if (!await verifyPassword(userId, current)) {
      throw const AuthException(AuthProblem.wrongCredentials);
    }
    if (next.length < minPassword) throw const AuthException(AuthProblem.passwordTooShort);
    final hash = await hasher.hash(next);
    await db.update('users', {'password_hash': hash}, where: 'id = ?', whereArgs: [userId]);
  }

  Future<void> deleteAccount(int userId) =>
      db.delete('users', where: 'id = ?', whereArgs: [userId]);

  Future<void> updateProfile(UserAccount user) => db.update(
        'users',
        {
          'full_name': user.fullName.trim(),
          'university': user.university.trim(),
          'faculty': user.faculty.trim(),
          'specialty': user.specialty.trim(),
          'biometric_enabled': user.biometricEnabled ? 1 : 0,
        },
        where: 'id = ?',
        whereArgs: [user.id],
      );

  Future<UserAccount?> byId(int id) async {
    final row = await _rowById(id);
    return row == null ? null : _user(row);
  }

  Future<UserAccount?> byUsername(String username) async {
    final row = await _row(keyOf(username));
    return row == null ? null : _user(row);
  }

  // After five wrong passwords every new try waits: 30 s, 60 s, 90 s, ...
  Future<void> _checkThrottle(String key) async {
    final (_, until) = await _failures(key);
    final now = _now().millisecondsSinceEpoch;
    if (until > now) {
      throw AuthException(
        AuthProblem.tooManyAttempts,
        retryAfter: Duration(milliseconds: until - now),
      );
    }
  }

  Future<void> _recordFailure(String key) async {
    final (count, _) = await _failures(key);
    final next = count + 1;
    final wait = next < freeAttempts ? 0 : 30000 * (next - freeAttempts + 1);
    final until = wait == 0 ? 0 : _now().millisecondsSinceEpoch + wait;
    await settings.set('fail:$key', '$next|$until');
  }

  Future<(int, int)> _failures(String key) async {
    final raw = (await settings.all())['fail:$key'];
    if (raw == null) return (0, 0);
    final parts = raw.split('|');
    return (int.tryParse(parts.first) ?? 0, int.tryParse(parts.last) ?? 0);
  }

  Future<Map<String, Object?>?> _row(String key) async {
    final rows = await db.query('users', where: 'username_key = ?', whereArgs: [key], limit: 1);
    return rows.isEmpty ? null : rows.first;
  }

  Future<Map<String, Object?>?> _rowById(int id) async {
    final rows = await db.query('users', where: 'id = ?', whereArgs: [id], limit: 1);
    return rows.isEmpty ? null : rows.first;
  }

  static UserAccount _user(Map<String, Object?> r) => UserAccount(
        id: r['id']! as int,
        username: r['username']! as String,
        fullName: r['full_name']! as String,
        university: r['university']! as String,
        faculty: r['faculty']! as String,
        specialty: r['specialty']! as String,
        biometricEnabled: r['biometric_enabled'] == 1,
        activeRecordId: r['active_record_id'] as int?,
      );
}
