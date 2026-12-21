import 'dart:typed_data';
import 'dart:ui' show Rect;

import 'package:file_selector/file_selector.dart';
import 'package:printing/printing.dart';
import 'package:share_plus/share_plus.dart';
import 'package:sqflite_common/sqlite_api.dart';
import 'package:sqflite_common_ffi_web/sqflite_ffi_web.dart';

import '../../data/schema.dart' as schema;
import '../app_services.dart';
import '../biometric_service.dart';
import '../database_opener.dart';
import '../file_service.dart';
import '../notification_service.dart';
import '../password_hasher.dart';

/// The installable web version (iPhone without the App Store, computers).
AppServices deviceServices() => AppServices(
      database: BrowserDatabaseOpener(),
      biometrics: NoBiometrics(),
      notifications: NoNotifications(),
      files: BrowserFileService(),
      // Web Crypto runs PBKDF2 natively; Argon2 has no browser support.
      passwordKdf: Kdf.portable,
    );

/// The same SQLite, compiled to WebAssembly and stored in IndexedDB.
class BrowserDatabaseOpener implements DatabaseOpener {
  String _name = schema.databaseFileName;

  @override
  bool get isEncrypted => false;

  @override
  Future<Database> open() => databaseFactoryFfiWebNoWebWorker.openDatabase(
        _name,
        options: OpenDatabaseOptions(
          version: schema.schemaVersion,
          onConfigure: schema.configure,
          onCreate: schema.create,
          onUpgrade: schema.upgrade,
        ),
      );

  @override
  Future<void> setAside() async => _name = 'recovered_${schema.databaseFileName}';
}

class NoBiometrics implements BiometricService {
  @override
  Future<bool> isAvailable() async => false;

  @override
  Future<bool> authenticate(BiometricTexts texts) async => false;
}

class NoNotifications implements NotificationService {
  @override
  bool get isSupported => false;

  @override
  Future<bool> requestPermission() async => false;

  @override
  Future<void> scheduleReminder({
    required String title,
    required String body,
    required String channelName,
    required ReminderInterval interval,
  }) async {}

  @override
  Future<void> cancelReminder() async {}
}

class BrowserFileService implements FileService {
  XFile _xfile(ExportFile file) =>
      XFile.fromData(file.bytes, name: file.name, mimeType: file.mimeType);

  @override
  bool get canSaveDirectly => true;

  @override
  Future<bool> save(ExportFile file) async {
    await _xfile(file).saveTo(file.name);
    return true;
  }

  @override
  Future<void> share(ExportFile file, {Rect? origin}) async {
    await Share.shareXFiles([_xfile(file)], fileNameOverrides: [file.name]);
  }

  @override
  Future<void> printPdf(ExportFile file) =>
      Printing.layoutPdf(onLayout: (_) async => file.bytes, name: file.name);

  @override
  Future<Uint8List?> pick() async => (await openFile())?.readAsBytes();
}
