import 'dart:io';

import 'package:flutter/foundation.dart' show FlutterError;
import 'package:flutter_test/flutter_test.dart';
import 'package:my_gpa/data/auth_repository.dart';
import 'package:my_gpa/data/backup_codec.dart';
import 'package:my_gpa/domain/grading.dart';
import 'package:my_gpa/domain/models.dart';
import 'package:my_gpa/services/key_derivation.dart';
import 'package:my_gpa/services/notification_service.dart';
import 'package:my_gpa/state/app_controller.dart';
import 'package:my_gpa/state/study_controller.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import 'support.dart';

Matcher throwsAuth(AuthProblem problem) =>
    throwsA(isA<AuthException>().having((e) => e.problem, 'problem', problem));

Matcher throwsBackup(BackupProblem problem) =>
    throwsA(isA<BackupException>().having((e) => e.problem, 'problem', problem));

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  sqfliteFfiInit();

  late Directory folder;
  late String path;

  setUp(() {
    folder = Directory.systemTemp.createTempSync('mygpa');
    path = '${folder.path}/test.db';
  });
  tearDown(() => folder.deleteSync(recursive: true));

  Future<AppController> start(TestPhone phone) async {
    final app = phone.controller();
    await app.boot();
    return app;
  }

  test('a new account has 8 semesters with 8 subjects each', () async {
    final app = await start(TestPhone(path: path));
    expect(app.stage, AppStage.signedOut);
    expect(app.hasAccounts, isFalse);
    await app.register('Фирдавс');
    expect(app.stage, AppStage.signedIn);
    expect(app.study.subjects, hasLength(64));
    for (var n = 1; n <= 8; n++) {
      expect(app.study.semesterResults(n), hasLength(8));
    }
    app.dispose();
  });

  test('all 64 subjects survive a restart', () async {
    final phone = TestPhone(path: path);
    var app = await start(phone);
    await app.register('Student');
    for (final b in Subject.blankSet()) {
      app.study.updateSubject(
        b.copyWith(
          name: 'Фан ${b.semester}.${b.position}',
          rating1: () => 60.0 + b.semester,
          rating2: () => 70.0 + b.position,
          exam: () => 80.5,
          credits: b.position.toDouble(),
        ),
      );
    }
    app.study
      ..setCurrentSemester(6)
      ..setGoal(3.5)
      ..saveScheme(
        const GradingScheme(weightRating1: 30, weightRating2: 30, weightExam: 40, confirmed: true),
      );
    await app.study.flush();
    expect(app.study.saveState, SaveState.saved);
    final gpa = app.study.overall.gpa;
    await app.signOut();
    app.dispose();

    app = await start(phone);
    expect(app.lastUsername, 'Student');
    await app.signIn('student'); // the name ignores letter case
    expect(app.study.overall.gpa, gpa);
    expect(app.study.overall.completed, 64);
    expect(app.study.currentSemester, 6);
    expect(app.study.record.goalGpa, 3.5);
    expect(app.study.scheme.weightExam, 40);
    final last = app.study.subject(8, 8);
    expect(
      (last.name, last.rating1, last.rating2, last.exam, last.credits),
      ('Фан 8.8', 68.0, 78.0, 80.5, 8.0),
    );
    app.dispose();
  });

  test('account rules: a username is enough', () async {
    final app = await start(TestPhone(path: path));
    await expectLater(app.register(' ab '), throwsAuth(AuthProblem.usernameTooShort));
    await app.register('Ҳасан');
    await app.signOut();
    await expectLater(app.register('ҳасан'), throwsAuth(AuthProblem.usernameTaken));
    // A typing mistake must not quietly open a new, empty account.
    await expectLater(app.signIn('Хасан'), throwsAuth(AuthProblem.unknownUsername));
    await app.signIn(' ҲАСАН ');
    expect(app.account.username, 'Ҳасан');
    app.dispose();
  });

  test('backup keys follow the published PBKDF2 test vector', () async {
    // PBKDF2-HMAC-SHA256: "password", "salt", 4096 rounds.
    final key = await deriveKey('password', 'salt'.codeUnits, 4096);
    expect(
      key.map((b) => b.toRadixString(16).padLeft(2, '0')).join(),
      'c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a',
    );
  });

  test('two accounts do not see each other', () async {
    final app = await start(TestPhone(path: path));
    await app.register('first');
    app.study.updateSubject(app.study.subject(1, 1).copyWith(name: 'Mine'));
    await app.signOut();
    await app.register('second');
    expect(app.study.subject(1, 1).name, isEmpty);
    await app.deleteAccount();
    expect(app.stage, AppStage.signedOut);
    await app.signIn('first');
    expect(app.study.subject(1, 1).name, 'Mine');
    app.dispose();
  });

  test('a new study record keeps the old one', () async {
    final app = await start(TestPhone(path: path));
    await app.register('user');
    final firstId = app.study.record.id;
    app.study.updateSubject(app.study.subject(1, 1).copyWith(name: 'Old', exam: () => 90));
    await app.study.startNewRecord('Давраи 2');
    expect(app.study.records, hasLength(2));
    expect(app.study.subject(1, 1).isBlank, isTrue);
    await app.study.openRecord(firstId);
    expect(app.study.subject(1, 1).name, 'Old');
    app.dispose();
  });

  test('reset clears a subject and undo brings it back', () async {
    final app = await start(TestPhone(path: path));
    await app.register('user');
    app.study.updateSubject(
      app.study.subject(2, 3).copyWith(name: 'X', rating1: () => 70, credits: 5),
    );
    final before = app.study.resetSubject(2, 3);
    expect(app.study.subject(2, 3).isBlank, isTrue);
    expect(app.study.subject(2, 3).credits, kDefaultCredits);
    app.study.updateSubject(before);
    expect(app.study.subject(2, 3).rating1, 70);
    app.dispose();
  });

  test('backup moves everything to another phone', () async {
    final app = await start(TestPhone(path: path));
    await app.register('user');
    for (final s in demoSubjects()) {
      app.study.updateSubject(s);
    }
    app.study.setGoal(3.7);
    app.study.saveScheme(const GradingScheme(passScore: 55, confirmed: true));
    await app.updateProfile(fullName: 'Фирдавс', university: 'ДМТ');
    await app.study.startNewRecord('Давраи 2');
    final file = await app.createBackup('filepass');
    expect(file.name, 'MyGPA_2026-12-21.mygpa');
    expect(String.fromCharCodes(file.bytes), isNot(contains('ДМТ')));
    final gpa = await app.study
        .openRecord(app.study.records.last.id)
        .then((_) => app.study.overall.gpa);

    final other = await start(TestPhone(path: '${folder.path}/other.db'));
    await other.register('newphone');
    await expectLater(
      other.readBackup(file.bytes, 'wrong'),
      throwsBackup(BackupProblem.wrongPassword),
    );
    await expectLater(
      other.readBackup('hello'.codeUnits, 'filepass'),
      throwsBackup(BackupProblem.notABackup),
    );
    final payload = await other.readBackup(file.bytes, 'filepass');
    final preview = other.previewBackup(payload);
    expect(preview.owner, 'Фирдавс');
    expect(preview.recordCount, 2);
    await other.restoreBackup(payload);
    expect(other.study.records, hasLength(2));
    expect(other.study.record.title, 'Давраи 2');
    await other.study.openRecord(other.study.records.last.id);
    expect(other.study.overall.gpa, gpa);
    expect(other.study.record.goalGpa, 3.7);
    expect(other.study.scheme.passScore, 55);
    expect(other.account.university, 'ДМТ');
    expect(other.account.username, 'newphone');

    // Restoring took a restore point first, so it can be undone.
    final point = (await other.snapshots()).firstWhere((s) => s.reason == 'before_restore');
    await other.restoreSnapshot(point.id);
    expect(other.study.records, hasLength(1));
    expect(other.study.overall.empty, 64);
    app.dispose();
    other.dispose();
  });

  test('a damaged backup changes nothing', () async {
    final app = await start(TestPhone(path: path));
    await app.register('user');
    app.study.updateSubject(app.study.subject(1, 1).copyWith(name: 'Keep'));
    await app.study.flush();
    final bad = {
      'schema': 1,
      'profile': <String, Object?>{},
      'settings': <String, Object?>{},
      'records': [
        {
          'title': 'x',
          'currentSemester': 1,
          'createdAt': 0,
          'subjects': [
            {'semester': 1, 'position': 1, 'r1': 900},
          ],
        },
      ],
    };
    await expectLater(app.restoreBackup(bad), throwsBackup(BackupProblem.damaged));
    expect(app.study.subject(1, 1).name, 'Keep');
    app.dispose();
  });

  test('one automatic restore point a day, ten at most', () async {
    final phone = TestPhone(path: path);
    final app = await start(phone);
    await app.register('user');
    for (var day = 0; day < 14; day++) {
      await app.signOut();
      await app.signIn('user');
      await app.signOut();
      await app.signIn('user');
      phone.now = phone.now.add(const Duration(days: 1));
    }
    expect(await app.snapshots(), hasLength(10));
    app.dispose();
  });

  test('reminders follow the missing results', () async {
    final phone = TestPhone(path: path);
    final app = await start(phone);
    await app.register('user');
    expect(phone.notifications.body, isNull);
    expect(await app.setReminders(true), isTrue);
    expect(phone.notifications.body, contains('8'));
    await app.setReminderInterval(ReminderInterval.daily);
    expect(phone.notifications.interval, ReminderInterval.daily);
    for (var p = 1; p <= 8; p++) {
      app.study.updateSubject(
        app.study.subject(1, p).copyWith(rating1: () => 80, rating2: () => 80, exam: () => 80),
      );
    }
    await app.study.flush();
    await Future<void>.delayed(Duration.zero);
    expect(phone.notifications.body, isNull);
    phone.notifications.allowed = false;
    await app.setReminders(false);
    expect(await app.setReminders(true), isFalse);
    expect(app.remindersOn, isFalse);
    app.dispose();
  });

  test('the optional lock uses the screen lock of the phone', () async {
    final phone = TestPhone(path: path);
    final app = await start(phone);
    await app.register('user');
    app.lockNow();
    expect(app.locked, isFalse, reason: 'the lock is off by default');
    phone.deviceLock.accepts = false;
    expect(await app.setLock(true), isFalse);
    expect(app.account.lockEnabled, isFalse);
    phone.deviceLock.accepts = true;
    expect(await app.setLock(true), isTrue);

    app.lockNow();
    expect(app.locked, isTrue);
    phone.deviceLock.accepts = false;
    expect(await app.unlock(), isFalse);
    expect(app.locked, isTrue);
    phone.deviceLock.accepts = true;
    expect(await app.unlock(), isTrue);
    expect(app.locked, isFalse);

    // The name alone does not open a locked account.
    await app.signOut();
    phone.deviceLock.accepts = false;
    await expectLater(app.signIn('user'), throwsAuth(AuthProblem.notConfirmed));
    expect(app.stage, AppStage.signedOut);
    // Without any screen lock the student still gets to the grades.
    phone.deviceLock.available = false;
    await app.signIn('user');
    expect(app.stage, AppStage.signedIn);
    app.dispose();
  });

  test('an unreadable database is reported, not deleted', () async {
    final phone = TestPhone(path: path);
    phone.database.broken = true;
    final errors = FlutterError.onError;
    FlutterError.onError = (_) {};
    final app = await start(phone);
    FlutterError.onError = errors;
    expect(app.stage, AppStage.failed);
    await app.startFresh();
    expect(app.stage, AppStage.signedOut);
    app.dispose();
  });
}
