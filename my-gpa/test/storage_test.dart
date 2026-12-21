import 'dart:io';

import 'package:cryptography/cryptography.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:my_gpa/data/auth_repository.dart';
import 'package:my_gpa/data/backup_codec.dart';
import 'package:my_gpa/domain/grading.dart';
import 'package:my_gpa/domain/models.dart';
import 'package:my_gpa/services/notification_service.dart';
import 'package:my_gpa/services/password_hasher.dart';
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
    await app.register('Фирдавс', 'secret1');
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
    await app.register('Student', 'secret1');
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
        const GradingScheme(
          weightRating1: 30,
          weightRating2: 30,
          weightExam: 40,
          confirmed: true,
        ),
      );
    await app.study.flush();
    expect(app.study.saveState, SaveState.saved);
    final gpa = app.study.overall.gpa;
    await app.signOut();
    app.dispose();

    app = await start(phone);
    expect(app.lastUsername, 'Student');
    await app.signIn('student', 'secret1'); // the name ignores letter case
    expect(app.study.overall.gpa, gpa);
    expect(app.study.overall.completed, 64);
    expect(app.study.currentSemester, 6);
    expect(app.study.record.goalGpa, 3.5);
    expect(app.study.scheme.weightExam, 40);
    final last = app.study.subject(8, 8);
    expect((last.name, last.rating1, last.rating2, last.exam, last.credits),
        ('Фан 8.8', 68.0, 78.0, 80.5, 8.0));
    app.dispose();
  });

  test('passwords are hashed and wrong ones are slowed down', () async {
    final phone = TestPhone(path: path);
    final app = await start(phone);
    await app.register('user', 'secret1');
    await app.signOut();

    final db = await openTestDatabase(path);
    final stored = (await db.query('users')).single['password_hash']! as String;
    expect(stored, startsWith(r'argon2id$'));
    expect(stored, isNot(contains('secret1')));
    await db.close();

    await expectLater(app.signIn('nobody', 'secret1'), throwsAuth(AuthProblem.wrongCredentials));
    for (var i = 0; i < 5; i++) {
      await expectLater(app.signIn('user', 'wrong!'), throwsAuth(AuthProblem.wrongCredentials));
    }
    await expectLater(app.signIn('user', 'secret1'), throwsAuth(AuthProblem.tooManyAttempts));
    phone.now = phone.now.add(const Duration(seconds: 31));
    await app.signIn('user', 'secret1');
    expect(app.stage, AppStage.signedIn);
    app.dispose();
  });

  test('account rules', () async {
    final app = await start(TestPhone(path: path));
    await expectLater(app.register('ab', 'secret1'), throwsAuth(AuthProblem.usernameTooShort));
    await expectLater(app.register('abc', '12345'), throwsAuth(AuthProblem.passwordTooShort));
    await app.register('Ҳасан', 'secret1');
    await app.signOut();
    await expectLater(app.register('ҳасан', 'secret2'), throwsAuth(AuthProblem.usernameTaken));
    await app.signIn('ҲАСАН', 'secret1');
    await expectLater(
      app.changePassword('nope', 'secret2'),
      throwsAuth(AuthProblem.wrongCredentials),
    );
    await app.changePassword('secret1', 'secret2');
    await app.signOut();
    await expectLater(app.signIn('Ҳасан', 'secret1'), throwsAuth(AuthProblem.wrongCredentials));
    await app.signIn('Ҳасан', 'secret2');
    app.dispose();
  });

  test('hash format is standard Argon2id', () async {
    // Test vector from RFC 9106, section 5.3.
    final key = await Argon2id(memory: 32, iterations: 3, parallelism: 4, hashLength: 32).deriveKey(
      secretKey: SecretKey(List.filled(32, 1)),
      nonce: List.filled(16, 2),
      optionalSecret: List.filled(8, 3),
      associatedData: List.filled(12, 4),
    );
    final hex = (await key.extractBytes()).map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    expect(hex, '0d640df58d78766c08c037a34a8b53c9d01ef0452d75b65eb52520e96b01e659');

    const hasher = PasswordHasher(kdf: fastKdf);
    final a = await hasher.hash('same'), b = await hasher.hash('same');
    expect(a, isNot(b)); // different salts
    expect(await hasher.verify('same', a), isTrue);
    expect(await hasher.verify('other', a), isFalse);

    // Published PBKDF2-HMAC-SHA256 vector: "password", "salt", 4096 rounds.
    final portable = await deriveKey(
      'password',
      'salt'.codeUnits,
      const Kdf.pbkdf2(iterations: 4096),
    );
    expect(
      portable.map((b) => b.toRadixString(16).padLeft(2, '0')).join(),
      'c5e478d59288c841aa530db6845c4c8d962893a001ce4e11a4963873aa98134a',
    );
    const browser = PasswordHasher(kdf: Kdf.pbkdf2(iterations: 1000));
    expect(await hasher.verify('same', await browser.hash('same')), isTrue);
  });

  test('two accounts do not see each other', () async {
    final app = await start(TestPhone(path: path));
    await app.register('first', 'secret1');
    app.study.updateSubject(app.study.subject(1, 1).copyWith(name: 'Mine'));
    await app.signOut();
    await app.register('second', 'secret1');
    expect(app.study.subject(1, 1).name, isEmpty);
    await app.deleteAccount('secret1');
    expect(app.stage, AppStage.signedOut);
    await app.signIn('first', 'secret1');
    expect(app.study.subject(1, 1).name, 'Mine');
    app.dispose();
  });

  test('a new study record keeps the old one', () async {
    final app = await start(TestPhone(path: path));
    await app.register('user', 'secret1');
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
    await app.register('user', 'secret1');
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
    await app.register('user', 'secret1');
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
    await other.register('newphone', 'secret9');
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
    await app.register('user', 'secret1');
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
    await app.register('user', 'secret1');
    for (var day = 0; day < 14; day++) {
      await app.signOut();
      await app.signIn('user', 'secret1');
      await app.signOut();
      await app.signIn('user', 'secret1');
      phone.now = phone.now.add(const Duration(days: 1));
    }
    expect(await app.snapshots(), hasLength(10));
    app.dispose();
  });

  test('reminders follow the missing results', () async {
    final phone = TestPhone(path: path);
    final app = await start(phone);
    await app.register('user', 'secret1');
    expect(phone.notifications.body, isNull);
    expect(await app.setReminders(true), isTrue);
    expect(phone.notifications.body, contains('8'));
    await app.setReminderInterval(ReminderInterval.daily);
    expect(phone.notifications.interval, ReminderInterval.daily);
    for (var p = 1; p <= 8; p++) {
      app.study.updateSubject(
        app.study
            .subject(1, p)
            .copyWith(rating1: () => 80, rating2: () => 80, exam: () => 80),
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

  test('biometrics and lock', () async {
    final phone = TestPhone(path: path);
    final app = await start(phone);
    await app.register('user', 'secret1');
    expect(await app.biometricAccount(), isNull);
    phone.biometrics.accepts = false;
    expect(await app.setBiometrics(true), isFalse);
    phone.biometrics.accepts = true;
    expect(await app.setBiometrics(true), isTrue);
    app.lockNow();
    expect(app.locked, isTrue);
    expect(await app.unlockWithPassword('wrong'), isFalse);
    expect(app.locked, isTrue);
    expect(await app.unlockWithBiometrics(), isTrue);
    expect(app.locked, isFalse);
    await app.signOut();
    expect(await app.signInWithBiometrics(), isTrue);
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
