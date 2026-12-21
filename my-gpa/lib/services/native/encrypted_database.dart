import 'dart:io';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:sqflite_common/sqlite_api.dart';
import 'package:sqflite_sqlcipher/sqflite.dart' as cipher;

import '../../data/schema.dart' as schema;
import '../database_opener.dart';
import '../password_hasher.dart';

/// SQLite encrypted with SQLCipher. The random 256-bit key never leaves the
/// Android Keystore / iOS Keychain.
class EncryptedDatabaseOpener implements DatabaseOpener {
  EncryptedDatabaseOpener();

  static const String _keyName = 'mygpa.db.key.v1';
  static const FlutterSecureStorage _storage = FlutterSecureStorage(
    aOptions: AndroidOptions(encryptedSharedPreferences: true),
    iOptions: IOSOptions(accessibility: KeychainAccessibility.first_unlock_this_device),
  );

  @override
  bool get isEncrypted => true;

  Future<String> _path() async {
    final dir = await getApplicationSupportDirectory();
    await dir.create(recursive: true);
    return p.join(dir.path, schema.databaseFileName);
  }

  @override
  Future<Database> open() async {
    final path = await _path();
    var key = await _storage.read(key: _keyName);
    if (key == null) {
      if (await File(path).exists()) {
        // Creating a new key here would lock the old data away silently.
        throw StateError('The database exists, but its key is missing');
      }
      key = randomBytes(32).map((b) => b.toRadixString(16).padLeft(2, '0')).join();
      await _storage.write(key: _keyName, value: key);
    }
    return cipher.openDatabase(
      path,
      password: key,
      version: schema.schemaVersion,
      onConfigure: schema.configure,
      onCreate: schema.create,
      onUpgrade: schema.upgrade,
    );
  }

  @override
  Future<void> setAside() async {
    final path = await _path();
    final stamp = DateTime.now().millisecondsSinceEpoch;
    for (final suffix in ['', '-journal', '-wal', '-shm']) {
      final file = File('$path$suffix');
      if (await file.exists()) await file.rename('$path.$stamp.old$suffix');
    }
    await _storage.delete(key: _keyName);
  }
}
