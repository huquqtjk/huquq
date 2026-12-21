import 'package:sqflite_common/sqlite_api.dart';

import '../domain/models.dart';
import 'study_repository.dart';

enum AuthProblem { usernameTooShort, usernameTaken, unknownUsername, notConfirmed }

class AuthException implements Exception {
  const AuthException(this.problem);

  final AuthProblem problem;

  @override
  String toString() => 'AuthException($problem)';
}

/// Local accounts, opened by username alone. Nothing leaves the phone.
class AuthRepository {
  AuthRepository(this.db, this.study, {DateTime Function()? clock})
    : _now = clock ?? DateTime.now;

  static const int minUsername = 3;

  final Database db;
  final StudyRepository study;
  final DateTime Function() _now;

  static String keyOf(String username) => username.trim().toLowerCase();

  Future<bool> hasAccounts() async =>
      (await db.query('users', columns: ['id'], limit: 1)).isNotEmpty;

  Future<UserAccount> register(String username, {required String recordTitle}) async {
    final name = username.trim();
    if (name.length < minUsername) throw const AuthException(AuthProblem.usernameTooShort);
    if (await byUsername(name) != null) throw const AuthException(AuthProblem.usernameTaken);
    final id = await db.transaction((txn) async {
      final userId = await txn.insert('users', {
        'username': name,
        'username_key': keyOf(name),
        'created_at': _now().millisecondsSinceEpoch,
      });
      await study.insertRecord(txn, userId: userId, title: recordTitle, activate: true);
      return userId;
    });
    return (await byId(id))!;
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
      'lock_enabled': user.lockEnabled ? 1 : 0,
    },
    where: 'id = ?',
    whereArgs: [user.id],
  );

  Future<UserAccount?> byId(int id) => _find('id = ?', id);

  Future<UserAccount?> byUsername(String username) => _find('username_key = ?', keyOf(username));

  Future<UserAccount?> _find(String where, Object value) async {
    final rows = await db.query('users', where: where, whereArgs: [value], limit: 1);
    if (rows.isEmpty) return null;
    final r = rows.first;
    return UserAccount(
      id: r['id']! as int,
      username: r['username']! as String,
      fullName: r['full_name']! as String,
      university: r['university']! as String,
      faculty: r['faculty']! as String,
      specialty: r['specialty']! as String,
      lockEnabled: r['lock_enabled'] == 1,
      activeRecordId: r['active_record_id'] as int?,
    );
  }
}
