import 'dart:convert';
import 'dart:typed_data';
import 'dart:ui';

import 'package:flutter/services.dart';
import 'package:my_gpa/data/schema.dart' as schema;
import 'package:my_gpa/domain/models.dart';
import 'package:my_gpa/services/app_services.dart';
import 'package:my_gpa/services/biometric_service.dart';
import 'package:my_gpa/services/database_opener.dart';
import 'package:my_gpa/services/file_service.dart';
import 'package:my_gpa/services/notification_service.dart';
import 'package:my_gpa/services/password_hasher.dart';
import 'package:my_gpa/state/app_controller.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

/// Fast hashing for tests; the format is the same as in the app.
const Kdf fastKdf = Kdf.argon2id(memoryKiB: 64, iterations: 1);
const Kdf fastBackupKdf = Kdf.pbkdf2(iterations: 10);

Future<Database> openTestDatabase([String path = inMemoryDatabasePath]) =>
    databaseFactoryFfiNoIsolate.openDatabase(
      path,
      options: OpenDatabaseOptions(
        version: schema.schemaVersion,
        onConfigure: schema.configure,
        onCreate: schema.create,
        onUpgrade: schema.upgrade,
        singleInstance: false,
      ),
    );

class FakeDatabase implements DatabaseOpener {
  FakeDatabase([this.path = inMemoryDatabasePath]);

  final String path;
  bool broken = false;

  @override
  bool get isEncrypted => true;

  @override
  Future<Database> open() async {
    if (broken) throw StateError('broken');
    return openTestDatabase(path);
  }

  @override
  Future<void> setAside() async => broken = false;
}

class FakeBiometrics implements BiometricService {
  bool available = true;
  bool accepts = true;
  int asked = 0;

  @override
  Future<bool> isAvailable() async => available;

  @override
  Future<bool> authenticate(BiometricTexts texts) async {
    asked++;
    return accepts;
  }
}

class FakeNotifications implements NotificationService {
  @override
  bool get isSupported => true;

  bool allowed = true;
  String? body;
  ReminderInterval? interval;

  @override
  Future<bool> requestPermission() async => allowed;

  @override
  Future<void> scheduleReminder({
    required String title,
    required String body,
    required String channelName,
    required ReminderInterval interval,
  }) async {
    this.body = body;
    this.interval = interval;
  }

  @override
  Future<void> cancelReminder() async => body = null;
}

class FakeFiles implements FileService {
  ExportFile? shared;
  ExportFile? printed;
  Uint8List? toPick;

  @override
  bool get canSaveDirectly => false;

  @override
  Future<bool> save(ExportFile file) async => true;

  @override
  Future<void> share(ExportFile file, {Rect? origin}) async => shared = file;

  @override
  Future<void> printPdf(ExportFile file) async => printed = file;

  @override
  Future<Uint8List?> pick() async => toPick;
}

class TestPhone {
  TestPhone({String path = inMemoryDatabasePath, DateTime? now})
    : database = FakeDatabase(path),
      now = now ?? DateTime(2026, 12, 21, 18, 30);

  final FakeDatabase database;
  final FakeBiometrics biometrics = FakeBiometrics();
  final FakeNotifications notifications = FakeNotifications();
  final FakeFiles files = FakeFiles();
  DateTime now;

  AppController controller() => AppController(
    AppServices(
      database: database,
      biometrics: biometrics,
      notifications: notifications,
      files: files,
      passwordKdf: fastKdf,
      backupKdf: fastBackupKdf,
      clock: () => now,
    ),
  );
}

/// Loads the real fonts, so that screenshots show text instead of boxes.
Future<void> loadAppFonts() async {
  final manifest = jsonDecode(await rootBundle.loadString('FontManifest.json')) as List;
  for (final family in manifest) {
    final loader = FontLoader((family as Map)['family'] as String);
    for (final font in family['fonts'] as List) {
      loader.addFont(rootBundle.load((font as Map)['asset'] as String));
    }
    await loader.load();
  }
}

const List<List<String>> demoNames = [
  [
    'Назарияи давлат ва ҳуқуқ',
    'Таърихи халқи тоҷик',
    'Забони тоҷикӣ',
    'Фалсафа',
    'Забони англисӣ',
    'Технологияи иттилоотӣ',
    'Ҳуқуқи конститутсионӣ',
    'Мантиқ',
  ],
  [
    'Таърихи давлат ва ҳуқуқ',
    'Ҳуқуқи маъмурӣ',
    'Забони русӣ',
    'Сиёсатшиносӣ',
    'Ҳуқуқи римӣ',
    'Иқтисодиёт',
    'Мақомоти ҳифзи ҳуқуқ',
    'Тарбияи ҷисмонӣ',
  ],
  [
    'Ҳуқуқи гражданӣ 1',
    'Ҳуқуқи ҷиноятӣ 1',
    'Ҳуқуқи меҳнатӣ',
    'Ҳуқуқи молиявӣ',
    'Ҳуқуқи оилавӣ',
    'Ҳуқуқи байналмилалӣ',
    'Криминология',
    'Омори ҳуқуқӣ',
  ],
  [
    'Ҳуқуқи гражданӣ 2',
    'Ҳуқуқи ҷиноятӣ 2',
    'Ҳуқуқи замин',
    'Ҳуқуқи андоз',
    'Ҳуқуқи экологӣ',
    'Ҳуқуқи инсон',
    'Тибби судӣ',
    'Равоншиносии ҳуқуқӣ',
  ],
  ['Мурофиаи гражданӣ', 'Мурофиаи ҷиноятӣ', 'Криминалистика', 'Ҳуқуқи соҳибкорӣ', '', '', '', ''],
];

/// Four finished semesters and a fifth in progress, for screenshots and for
/// report samples. The app itself never contains sample data.
List<Subject> demoSubjects() {
  const base = [74.0, 78.0, 81.0, 86.0];
  const spread = [14.0, 6.0, -4.0, 9.0, -12.0, 3.0, 11.0, -7.0];
  return [
    for (final blank in Subject.blankSet())
      if (blank.semester <= 4)
        blank.copyWith(
          name: demoNames[blank.semester - 1][blank.position - 1],
          credits: const [4, 3, 3, 5, 4, 2, 5, 3][blank.position - 1].toDouble(),
          rating1: () => (base[blank.semester - 1] + spread[blank.position - 1]).clamp(0.0, 100.0),
          rating2: () => (base[blank.semester - 1] + spread[8 - blank.position]).clamp(0.0, 100.0),
          exam: () => blank.semester == 2 && blank.position == 5
              ? 20
              : (base[blank.semester - 1] + spread[blank.position - 1] + 1).clamp(0.0, 100.0),
        )
      else if (blank.semester == 5 && blank.position <= 4)
        blank.copyWith(
          name: demoNames[4][blank.position - 1],
          credits: 4,
          rating1: () => const [88.0, 92.0, 79.0, 90.0][blank.position - 1],
          rating2: blank.position <= 3 ? () => const [91.0, 87.0, 84.0][blank.position - 1] : null,
          exam: blank.position == 1 ? () => 93 : null,
        )
      else
        blank,
  ];
}
