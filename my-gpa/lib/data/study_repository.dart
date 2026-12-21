import 'dart:convert';

import 'package:sqflite_common/sqlite_api.dart';

import '../domain/grading.dart';
import '../domain/models.dart';

/// Study records, subjects and per-user settings.
class StudyRepository {
  StudyRepository(this.db, {DateTime Function()? clock}) : _now = clock ?? DateTime.now;

  final Database db;
  final DateTime Function() _now;

  // --- records -------------------------------------------------------------

  Future<List<StudyRecord>> records(int userId) async {
    final rows = await db.query(
      'records',
      where: 'user_id = ?',
      whereArgs: [userId],
      orderBy: 'created_at DESC, id DESC',
    );
    return rows.map(_record).toList();
  }

  /// Creates a record together with its 64 blank subjects and makes it active.
  Future<int> createRecord(int userId, String title) =>
      db.transaction((txn) => insertRecord(txn, userId: userId, title: title, activate: true));

  Future<int> insertRecord(
    DatabaseExecutor txn, {
    required int userId,
    required String title,
    bool activate = false,
    int currentSemester = 1,
    double? goalGpa,
    DateTime? createdAt,
    List<Subject>? subjects,
  }) async {
    final now = _now().millisecondsSinceEpoch;
    final id = await txn.insert('records', {
      'user_id': userId,
      'title': title,
      'current_semester': currentSemester,
      'goal_gpa': goalGpa,
      'created_at': createdAt?.millisecondsSinceEpoch ?? now,
    });
    final batch = txn.batch();
    for (final s in subjects ?? Subject.blankSet()) {
      batch.insert('subjects', {
        'record_id': id,
        'semester': s.semester,
        'position': s.position,
        'updated_at': now,
        ..._values(s),
      });
    }
    await batch.commit(noResult: true);
    if (activate) await setActiveRecord(userId, id, executor: txn);
    return id;
  }

  Future<void> setActiveRecord(int userId, int recordId, {DatabaseExecutor? executor}) =>
      (executor ?? db).update(
        'users',
        {'active_record_id': recordId},
        where: 'id = ?',
        whereArgs: [userId],
      );

  Future<void> updateRecord(
    int recordId, {
    String? title,
    int? currentSemester,
    double? Function()? goalGpa,
  }) async {
    final values = <String, Object?>{
      if (title != null) 'title': title,
      if (currentSemester != null) 'current_semester': currentSemester,
      if (goalGpa != null) 'goal_gpa': goalGpa(),
    };
    if (values.isEmpty) return;
    await db.update('records', values, where: 'id = ?', whereArgs: [recordId]);
  }

  Future<void> deleteRecord(int recordId) =>
      db.delete('records', where: 'id = ?', whereArgs: [recordId]);

  // --- subjects ------------------------------------------------------------

  /// Always 64 rows, ordered by semester and position.
  Future<List<Subject>> subjects(int recordId) async {
    final rows = await db.query(
      'subjects',
      where: 'record_id = ?',
      whereArgs: [recordId],
      orderBy: 'semester, position',
    );
    return rows.map(_subject).toList();
  }

  Future<void> saveSubject(int recordId, Subject s) async {
    final changed = await db.update(
      'subjects',
      {..._values(s), 'updated_at': _now().millisecondsSinceEpoch},
      where: 'record_id = ? AND semester = ? AND position = ?',
      whereArgs: [recordId, s.semester, s.position],
    );
    if (changed != 1) {
      throw StateError('Subject ${s.semester}/${s.position} was not saved');
    }
  }

  // --- settings ------------------------------------------------------------

  Future<Map<String, String>> userSettings(int userId, {DatabaseExecutor? executor}) async {
    final rows =
        await (executor ?? db).query('user_settings', where: 'user_id = ?', whereArgs: [userId]);
    return {for (final r in rows) r['key']! as String: r['value']! as String};
  }

  Future<void> setUserSetting(
    int userId,
    String key,
    String value, {
    DatabaseExecutor? executor,
  }) =>
      (executor ?? db).insert(
        'user_settings',
        {'user_id': userId, 'key': key, 'value': value},
        conflictAlgorithm: ConflictAlgorithm.replace,
      );

  Future<GradingScheme> gradingScheme(int userId) async {
    final raw = (await userSettings(userId))['grading'];
    if (raw == null) return const GradingScheme();
    return GradingScheme.fromJson(Map<String, Object?>.from(jsonDecode(raw) as Map));
  }

  Future<void> saveGradingScheme(int userId, GradingScheme scheme) {
    final problems = scheme.validate();
    if (problems.isNotEmpty) {
      throw ArgumentError('Invalid grading scheme: $problems');
    }
    return setUserSetting(userId, 'grading', jsonEncode(scheme.toJson()));
  }

  // --- mapping -------------------------------------------------------------

  static Map<String, Object?> _values(Subject s) => {
        'name': s.name,
        'rating1': s.rating1,
        'rating2': s.rating2,
        'exam': s.exam,
        'credits': s.credits,
      };

  static StudyRecord _record(Map<String, Object?> r) => StudyRecord(
        id: r['id']! as int,
        title: r['title']! as String,
        currentSemester: r['current_semester']! as int,
        goalGpa: (r['goal_gpa'] as num?)?.toDouble(),
        createdAt: DateTime.fromMillisecondsSinceEpoch(r['created_at']! as int),
      );

  static Subject _subject(Map<String, Object?> r) => Subject(
        id: r['id']! as int,
        semester: r['semester']! as int,
        position: r['position']! as int,
        name: r['name']! as String,
        rating1: (r['rating1'] as num?)?.toDouble(),
        rating2: (r['rating2'] as num?)?.toDouble(),
        exam: (r['exam'] as num?)?.toDouble(),
        credits: (r['credits']! as num).toDouble(),
      );
}
