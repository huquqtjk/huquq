import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Secrets in the OS keystore: the refresh token, the key of the encrypted offline database,
/// and user preferences that must not leak (biometric unlock flag).
class SecureStore {
  SecureStore() : _s = const FlutterSecureStorage(aOptions: AndroidOptions(encryptedSharedPreferences: true));
  final FlutterSecureStorage _s;

  static const _refresh = 'tjm_refresh';
  static const _dbKey = 'tjm_db_key';
  static const _bio = 'tjm_biometric';
  static const _user = 'tjm_last_user';

  Future<String?> readRefresh() => _s.read(key: _refresh);
  Future<void> writeRefresh(String v) => _s.write(key: _refresh, value: v);
  Future<void> deleteRefresh() => _s.delete(key: _refresh);

  Future<List<int>?> readDbKey() async {
    final v = await _s.read(key: _dbKey);
    return v == null ? null : base64Decode(v);
  }

  Future<void> writeDbKey(List<int> key) => _s.write(key: _dbKey, value: base64Encode(key));
  Future<void> deleteDbKey() => _s.delete(key: _dbKey);

  Future<bool> biometricEnabled() async => (await _s.read(key: _bio)) == '1';
  Future<void> setBiometric(bool on) => on ? _s.write(key: _bio, value: '1') : _s.delete(key: _bio);

  Future<String?> lastUserJson() => _s.read(key: _user);
  Future<void> setLastUserJson(String? v) => v == null ? _s.delete(key: _user) : _s.write(key: _user, value: v);
}
