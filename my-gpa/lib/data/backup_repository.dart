import 'dart:convert';

import 'package:sqflite_common/sqlite_api.dart';

import '../domain/grading.dart';
import '../domain/models.dart';
import 'backup_codec.dart';
import 'study_repository.dart';

class SnapshotInfo {
  const SnapshotInfo(this.id, this.createdAt, this.reason);

  final int id;
  final DateTime createdAt;

  /// `daily`, `before_restore` or `before_reset`.
  final String reason;
}

/// What a backup holds, shown before anything is replaced.
class BackupPreview {
  const BackupPreview({
    required this.owner,
    required this.exportedAt,
    required this.recordCount,
    required this.filledSubjects,
  });

  final String owner;
  final DateTime? exportedAt;
  final int recordCount;
  final int filledSubjects;
}

/// Turns everything a student owns into JSON and back, and keeps automatic
/// restore points inside the (encrypted) database.
class BackupRepository {
  BackupRepository(this.db, this.study, {DateTime Function()? clock})
    : _now = clock ?? DateTime.now;

  static const int keptSnapshots = 10;

  final Database db;
  final StudyRepository study;
  final DateTime Function() _now;

  Future<Map<String, Object?>> exportUser(int userId) async {
    final user = (await db.query('users', where: 'id = ?', whereArgs: [userId])).single;
    final settings = await study.userSettings(userId);
    final records = await study.records(userId);
    return {
      'app': 'MY GPA',
      'schema': 1,
      'exportedAt': _now().toUtc().toIso8601String(),
      'profile': {
        'username': user['username'],
        'fullName': user['full_name'],
        'university': user['university'],
        'faculty': user['faculty'],
        'specialty': user['specialty'],
      },
      'settings': settings,
      'records': [
        for (final r in records)
          {
            'title': r.title,
            'currentSemester': r.currentSemester,
            'goalGpa': r.goalGpa,
            'createdAt': r.createdAt.millisecondsSinceEpoch,
            'active': r.id == user['active_record_id'],
            'subjects': [for (final s in await study.subjects(r.id)) s.toJson()],
          },
      ],
    };
  }

  BackupPreview preview(Map<String, Object?> payload) {
    final parsed = _parse(payload);
    return BackupPreview(
      owner: parsed.profile['fullName']!.isEmpty
          ? parsed.profile['username']!
          : parsed.profile['fullName']!,
      exportedAt: DateTime.tryParse(payload['exportedAt'] as String? ?? '')?.toLocal(),
      recordCount: parsed.records.length,
      filledSubjects: parsed.records.fold(
        0,
        (sum, r) => sum + r.subjects.where((s) => !s.isBlank).length,
      ),
    );
  }

  /// Replaces the user's records, settings and profile with the backup, in one
  /// transaction. The username and password of this phone stay as they are.
  Future<void> importUser(
    int userId,
    Map<String, Object?> payload, {
    String reason = 'before_restore',
  }) async {
    final parsed = _parse(payload);
    await takeSnapshot(userId, reason);
    await db.transaction((txn) async {
      await txn.delete('records', where: 'user_id = ?', whereArgs: [userId]);
      await txn.delete('user_settings', where: 'user_id = ?', whereArgs: [userId]);
      await txn.update(
        'users',
        {
          'full_name': parsed.profile['fullName'],
          'university': parsed.profile['university'],
          'faculty': parsed.profile['faculty'],
          'specialty': parsed.profile['specialty'],
        },
        where: 'id = ?',
        whereArgs: [userId],
      );
      for (final entry in parsed.settings.entries) {
        await study.setUserSetting(userId, entry.key, entry.value, executor: txn);
      }
      var hasActive = false;
      int? lastId;
      // Oldest first, so that new ids keep the order of the archive.
      for (final r in parsed.records.reversed) {
        final activate = r.active && !hasActive;
        hasActive |= activate;
        lastId = await study.insertRecord(
          txn,
          userId: userId,
          title: r.title,
          activate: activate,
          currentSemester: r.currentSemester,
          goalGpa: r.goalGpa,
          createdAt: r.createdAt,
          subjects: r.subjects,
        );
      }
      if (!hasActive) await study.setActiveRecord(userId, lastId!, executor: txn);
    });
  }

  // --- restore points ------------------------------------------------------

  Future<void> takeSnapshot(int userId, String reason) async {
    final payload = jsonEncode(await exportUser(userId));
    await db.insert('snapshots', {
      'user_id': userId,
      'created_at': _now().millisecondsSinceEpoch,
      'reason': reason,
      'payload': payload,
    });
    await db.delete(
      'snapshots',
      where:
          'user_id = ? AND id NOT IN '
          '(SELECT id FROM snapshots WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT ?)',
      whereArgs: [userId, userId, keptSnapshots],
    );
  }

  /// At most one automatic restore point per calendar day.
  Future<void> takeDailySnapshot(int userId) async {
    final now = _now();
    final dayStart = DateTime(now.year, now.month, now.day).millisecondsSinceEpoch;
    final today = await db.query(
      'snapshots',
      columns: ['id'],
      where: "user_id = ? AND reason = 'daily' AND created_at >= ?",
      whereArgs: [userId, dayStart],
      limit: 1,
    );
    if (today.isEmpty) await takeSnapshot(userId, 'daily');
  }

  Future<List<SnapshotInfo>> snapshots(int userId) async {
    final rows = await db.query(
      'snapshots',
      columns: ['id', 'created_at', 'reason'],
      where: 'user_id = ?',
      whereArgs: [userId],
      orderBy: 'created_at DESC, id DESC',
    );
    return [
      for (final r in rows)
        SnapshotInfo(
          r['id']! as int,
          DateTime.fromMillisecondsSinceEpoch(r['created_at']! as int),
          r['reason']! as String,
        ),
    ];
  }

  Future<void> restoreSnapshot(int userId, int snapshotId) async {
    final row = (await db.query(
      'snapshots',
      where: 'id = ? AND user_id = ?',
      whereArgs: [snapshotId, userId],
    )).single;
    final payload = Map<String, Object?>.from(jsonDecode(row['payload']! as String) as Map);
    await importUser(userId, payload);
  }

  // --- validation ----------------------------------------------------------

  static _ParsedBackup _parse(Map<String, Object?> payload) {
    try {
      final schema = payload['schema']! as int;
      if (schema > 1) throw const BackupException(BackupProblem.newerVersion);
      final rawProfile = Map<String, Object?>.from(payload['profile']! as Map);
      String text(String key) => rawProfile[key] as String? ?? '';
      final settings = {
        for (final e in (payload['settings']! as Map).entries) e.key as String: e.value as String,
      };
      final grading = settings['grading'];
      if (grading != null) {
        final scheme = GradingScheme.fromJson(
          Map<String, Object?>.from(jsonDecode(grading) as Map),
        );
        if (scheme.validate().isNotEmpty) throw const FormatException('grading');
      }
      final records = <_ParsedRecord>[];
      for (final raw in payload['records']! as List) {
        final r = Map<String, Object?>.from(raw as Map);
        final byPlace = <(int, int), Subject>{};
        for (final s in r['subjects']! as List) {
          final subject = Subject.fromJson(Map<String, Object?>.from(s as Map));
          if (!_valid(subject)) throw const FormatException('subject');
          byPlace[(subject.semester, subject.position)] = subject;
        }
        final semester = (r['currentSemester']! as num).toInt();
        if (semester < 1 || semester > kSemesterCount) throw const FormatException('semester');
        records.add(
          _ParsedRecord(
            title: r['title']! as String,
            currentSemester: semester,
            goalGpa: (r['goalGpa'] as num?)?.toDouble(),
            createdAt: DateTime.fromMillisecondsSinceEpoch((r['createdAt']! as num).toInt()),
            active: r['active'] as bool? ?? false,
            subjects: [
              for (final blank in Subject.blankSet())
                byPlace[(blank.semester, blank.position)] ?? blank,
            ],
          ),
        );
      }
      if (records.isEmpty) throw const FormatException('records');
      return _ParsedBackup(
        {
          for (final k in ['username', 'fullName', 'university', 'faculty', 'specialty'])
            k: text(k),
        },
        settings,
        records,
      );
    } on BackupException {
      rethrow;
    } catch (_) {
      throw const BackupException(BackupProblem.damaged);
    }
  }

  static bool _valid(Subject s) {
    bool score(double? v) => v == null || (v >= 0 && v <= 100);
    return s.semester >= 1 &&
        s.semester <= kSemesterCount &&
        s.position >= 1 &&
        s.position <= kSubjectsPerSemester &&
        score(s.rating1) &&
        score(s.rating2) &&
        score(s.exam) &&
        s.credits >= 0 &&
        s.credits <= kMaxCredits;
  }
}

class _ParsedBackup {
  _ParsedBackup(this.profile, this.settings, this.records);

  final Map<String, String> profile;
  final Map<String, String> settings;
  final List<_ParsedRecord> records;
}

class _ParsedRecord {
  _ParsedRecord({
    required this.title,
    required this.currentSemester,
    required this.goalGpa,
    required this.createdAt,
    required this.active,
    required this.subjects,
  });

  final String title;
  final int currentSemester;
  final double? goalGpa;
  final DateTime createdAt;
  final bool active;
  final List<Subject> subjects;
}
