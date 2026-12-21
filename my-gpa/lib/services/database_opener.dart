import 'package:sqflite_common/sqlite_api.dart';

/// Opens the app database. Tests replace it with an in-memory version.
abstract class DatabaseOpener {
  /// Whether the file is encrypted (SQLCipher on Android and iOS).
  bool get isEncrypted;

  Future<Database> open();

  /// Moves an unreadable database aside, so that the app can start again.
  /// The old file is kept, never deleted.
  Future<void> setAside();
}
