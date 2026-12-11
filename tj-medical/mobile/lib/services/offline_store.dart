import 'dart:convert';
import 'dart:math';

import 'package:hive_ce_flutter/hive_flutter.dart';

import 'secure_store.dart';

/// Encrypted local database (Hive + AES-256). The 256-bit key is generated on the device and
/// kept only in the OS keystore. Logging out or losing access deletes both data and key.
class OfflineStore {
  OfflineStore(this.secure);
  final SecureStore secure;
  Box<String>? _box;

  static const _boxName = 'tjm_secure_v1';

  Future<void> init() async {
    await Hive.initFlutter('tjmedical');
  }

  Future<Box<String>> _open() async {
    if (_box != null && _box!.isOpen) return _box!;
    var key = await secure.readDbKey();
    if (key == null) {
      key = Hive.generateSecureKey();
      await secure.writeDbKey(key);
    }
    _box = await Hive.openBox<String>(_boxName, encryptionCipher: HiveAesCipher(key));
    return _box!;
  }

  Future<void> save(String name, Object value) async {
    final box = await _open();
    await box.put('snap:$name', jsonEncode({'savedAt': DateTime.now().toUtc().toIso8601String(), 'value': value}));
  }

  Future<({dynamic value, String savedAt})?> load(String name) async {
    final box = await _open();
    final raw = box.get('snap:$name');
    if (raw == null) return null;
    final m = jsonDecode(raw) as Map<String, dynamic>;
    return (value: m['value'], savedAt: m['savedAt'] as String);
  }

  // ---- outbox of operations made offline (pushed by SyncService)
  Future<List<Map<String, dynamic>>> outbox() async {
    final box = await _open();
    final raw = box.get('outbox');
    if (raw == null) return [];
    return (jsonDecode(raw) as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();
  }

  Future<void> setOutbox(List<Map<String, dynamic>> items) async {
    final box = await _open();
    await box.put('outbox', jsonEncode(items));
  }

  Future<void> enqueue(Map<String, dynamic> op) async {
    final items = await outbox();
    items.add({'op': op, 'queuedAt': DateTime.now().toUtc().toIso8601String()});
    await setOutbox(items);
  }

  Future<void> wipe() async {
    if (_box != null && _box!.isOpen) await _box!.close();
    _box = null;
    if (await Hive.boxExists(_boxName)) await Hive.deleteBoxFromDisk(_boxName);
    await secure.deleteDbKey();
  }

  static String newId() {
    final r = Random.secure();
    final b = List<int>.generate(16, (_) => r.nextInt(256));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    final h = b.map((x) => x.toRadixString(16).padLeft(2, '0')).join();
    return '${h.substring(0, 8)}-${h.substring(8, 12)}-${h.substring(12, 16)}-${h.substring(16, 20)}-${h.substring(20)}';
  }
}
