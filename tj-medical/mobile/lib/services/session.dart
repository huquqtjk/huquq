import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:local_auth/local_auth.dart';

import '../api/api_client.dart';
import '../l10n.dart';
import 'offline_store.dart';
import 'reminders.dart';
import 'secure_store.dart';

enum Phase { loading, signedOut, locked, signedIn }

/// Application state: who is signed in, connectivity, offline cache and synchronisation.
class Session extends ChangeNotifier {
  Session() {
    api = ApiClient(secure)..onAuthLost = _onAuthLost;
    offline = OfflineStore(secure);
  }

  final SecureStore secure = SecureStore();
  late final ApiClient api;
  late final OfflineStore offline;
  final LocalAuthentication _localAuth = LocalAuthentication();

  Phase phase = Phase.loading;
  Json? user;
  bool online = true;
  bool offlineMode = false; // showing cached data because the server is unreachable
  int queued = 0;
  StreamSubscription<List<ConnectivityResult>>? _conn;

  String get role => (user?['role'] ?? '') as String;
  bool get verified => user?['identity_status'] == 'verified';

  Future<void> start() async {
    await offline.init();
    _conn = Connectivity().onConnectivityChanged.listen((r) {
      final now = !r.contains(ConnectivityResult.none);
      if (now != online) {
        online = now;
        notifyListeners();
        if (online) unawaited(syncNow());
      }
    });
    final hasSession = (await secure.readRefresh()) != null;
    phase = hasSession ? Phase.locked : Phase.signedOut;
    notifyListeners();
    if (hasSession && !await secure.biometricEnabled()) await unlock(skipBiometric: true);
  }

  @override
  void dispose() {
    _conn?.cancel();
    super.dispose();
  }

  /// Device biometrics only re-open an account that was already verified with password + SMS.
  Future<bool> unlock({bool skipBiometric = false}) async {
    if (!skipBiometric && await secure.biometricEnabled()) {
      final ok = await authenticateDevice();
      if (!ok) return false;
    }
    try {
      if (await api.refresh()) {
        user = await api.getJson('/auth/me');
        await secure.setLastUserJson(jsonEncode(user));
        offlineMode = false;
        _applyLang();
        phase = Phase.signedIn;
        notifyListeners();
        unawaited(syncNow());
        return true;
      }
      phase = Phase.signedOut;
      notifyListeners();
      return false;
    } on NetworkException {
      final last = await secure.lastUserJson();
      if (last == null) return false;
      user = Map<String, dynamic>.from(jsonDecode(last) as Map);
      offlineMode = true;
      online = false;
      phase = Phase.signedIn;
      notifyListeners();
      return true;
    }
  }

  Future<bool> authenticateDevice() async {
    try {
      if (!(await _localAuth.isDeviceSupported())) return true; // no secure hardware: password session only
      return await _localAuth.authenticate(
        localizedReason: t('m.lock_hint'),
        options: const AuthenticationOptions(biometricOnly: false, stickyAuth: true),
      );
    } catch (_) {
      return false;
    }
  }

  Future<bool> canUseBiometrics() async {
    if (!(Platform.isAndroid || Platform.isIOS || Platform.isWindows || Platform.isMacOS)) return false;
    try {
      return await _localAuth.isDeviceSupported();
    } catch (_) {
      return false;
    }
  }

  Future<Json> login(String username, String password, {required bool staff}) async {
    try {
      final res = await api.post('/auth/login', {
        'username': username,
        'password': password,
        'portal': staff ? 'staff' : 'citizen',
        'device_name': _deviceName(),
        'platform': Platform.operatingSystem,
        'client': 'app',
      });
      return Map<String, dynamic>.from(res as Map);
    } on ApiException catch (e) {
      if (e.status == 403 && e.body['phone_unverified'] == true) return e.body; // finish SMS confirmation first
      rethrow;
    }
  }

  Future<void> verifyOtp(String challengeId, String code) async {
    final data = Map<String, dynamic>.from(await api.post('/auth/login/verify', {'challenge_id': challengeId, 'code': code}) as Map);
    await api.saveSession(data);
    user = Map<String, dynamic>.from(data['user'] as Map);
    await secure.setLastUserJson(jsonEncode(user));
    _applyLang();
    offlineMode = false;
    phase = Phase.signedIn;
    notifyListeners();
    unawaited(syncNow());
  }

  Future<void> logout() async {
    try {
      await api.post('/auth/logout');
    } catch (_) {/* offline: local wipe still happens */}
    await _wipeLocal();
  }

  Future<void> _wipeLocal() async {
    await api.clearSession();
    await offline.wipe();
    await secure.setLastUserJson(null);
    await secure.setBiometric(false);
    await ReminderNotifications.instance.cancelAll();
    user = null;
    phase = Phase.signedOut;
    notifyListeners();
  }

  void _onAuthLost() {
    // the device was signed out remotely or the session expired: remove local medical data
    unawaited(_wipeLocal());
  }

  void _applyLang() {
    final l = user?['language'] as String?;
    if (l != null) L10n.instance.setLang(l);
  }

  Future<void> setLanguage(String code) async {
    L10n.instance.setLang(code);
    try {
      await api.patch('/auth/me', {'language': code});
    } catch (_) {}
  }

  /// Online: fetch and store an encrypted copy. Offline: return the stored copy (stale=true).
  Future<({dynamic data, bool stale, String? savedAt})> cached(String name, Future<dynamic> Function() loader) async {
    try {
      final v = await loader();
      await offline.save(name, v);
      if (offlineMode) {
        offlineMode = false;
        notifyListeners();
      }
      return (data: v, stale: false, savedAt: null);
    } on NetworkException {
      final snap = await offline.load(name);
      if (snap == null) rethrow;
      if (!offlineMode) {
        offlineMode = true;
        notifyListeners();
      }
      return (data: snap.value, stale: true, savedAt: snap.savedAt);
    }
  }

  /// Queue a write made without connection; it is pushed by [syncNow].
  Future<void> queue(Map<String, dynamic> op) async {
    await offline.enqueue({'client_op_id': OfflineStore.newId(), ...op});
    queued = (await offline.outbox()).where((i) => i['result'] == null).length;
    notifyListeners();
  }

  Future<List<Map<String, dynamic>>> problems() async => (await offline.outbox()).where((i) => i['result'] != null).toList();

  Future<int> syncNow() async {
    if (phase != Phase.signedIn) return 0;
    final items = await offline.outbox();
    final pending = items.where((i) => i['result'] == null).toList();
    var sent = 0;
    if (pending.isNotEmpty) {
      try {
        final res = Map<String, dynamic>.from(await api.post('/sync/push', {'ops': pending.map((i) => i['op']).toList()}) as Map);
        final byId = {for (final r in (res['results'] as List)) (r as Map)['client_op_id']: Map<String, dynamic>.from(r)};
        final remaining = <Map<String, dynamic>>[];
        for (final item in items) {
          final r = byId[(item['op'] as Map)['client_op_id']];
          if (r != null && (r['status'] == 'applied' || r['status'] == 'duplicate')) {
            sent++;
            continue;
          }
          remaining.add(r == null ? item : {...item, 'result': r});
        }
        await offline.setOutbox(remaining);
      } on NetworkException {
        return 0;
      } on ApiException {
        return 0;
      }
    }
    queued = (await offline.outbox()).where((i) => i['result'] == null).length;
    if (role == 'citizen' && verified) {
      try {
        final rem = await api.getList('/me/reminders');
        await offline.save('reminders', rem);
        await ReminderNotifications.instance.schedule(rem, t('p.nav.reminders'));
      } catch (_) {}
    }
    notifyListeners();
    return sent;
  }

  Future<void> dropProblem(String clientOpId) async {
    final items = await offline.outbox();
    await offline.setOutbox(items.where((i) => (i['op'] as Map)['client_op_id'] != clientOpId).toList());
    notifyListeners();
  }

  static String _deviceName() {
    final os = Platform.operatingSystem;
    final host = Platform.localHostname;
    return 'TJ MEDICAL app · $os${host.isEmpty ? '' : ' · $host'}';
  }
}
