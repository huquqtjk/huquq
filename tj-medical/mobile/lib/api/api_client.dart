import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;

import '../config.dart';
import '../l10n.dart';
import '../services/secure_store.dart';

typedef Json = Map<String, dynamic>;

class ApiException implements Exception {
  ApiException(this.status, this.code, [this.body = const {}]);
  final int status;
  final String code;
  final Json body;

  String message() {
    final key = 'err.$code';
    final msg = t(key);
    return msg == key ? code : msg;
  }

  @override
  String toString() => 'ApiException($status, $code)';
}

/// No connection (DNS, socket, timeout): the caller falls back to the offline copy.
class NetworkException implements Exception {
  NetworkException(this.cause);
  final Object cause;
  String message() => t('err.network');
  @override
  String toString() => 'NetworkException($cause)';
}

/// HTTP client for the TJ MEDICAL REST API (/api/v1). Access tokens live in memory only;
/// the rotating refresh token is kept in the platform keystore (Keychain / Keystore / DPAPI).
class ApiClient {
  ApiClient(this.store, {http.Client? client}) : _http = client ?? http.Client();

  final SecureStore store;
  final http.Client _http;
  String? _access;
  Future<bool>? _refreshing;
  void Function()? onAuthLost;

  Uri _uri(String path) => Uri.parse('${AppConfig.apiBase}/api/v1$path');

  Map<String, String> _headers({bool json = true}) => {
        if (json) 'Content-Type': 'application/json',
        'Accept-Language': L10n.instance.lang,
        if (_access != null) 'Authorization': 'Bearer $_access',
      };

  Future<http.Response> _send(String method, String path, Object? body) async {
    final req = http.Request(method, _uri(path))..headers.addAll(_headers());
    if (body != null) req.body = jsonEncode(body);
    try {
      final streamed = await _http.send(req).timeout(AppConfig.timeout);
      return await http.Response.fromStream(streamed);
    } on SocketException catch (e) {
      throw NetworkException(e);
    } on TimeoutException catch (e) {
      throw NetworkException(e);
    } on http.ClientException catch (e) {
      throw NetworkException(e);
    } on HandshakeException catch (e) {
      throw NetworkException(e);
    }
  }

  Future<dynamic> request(String method, String path, [Object? body, bool retry = true]) async {
    final res = await _send(method, path, body);
    if (res.statusCode == 204) return null;
    final text = utf8.decode(res.bodyBytes);
    final dynamic data = text.isEmpty ? <String, dynamic>{} : jsonDecode(text);
    if (res.statusCode == 401 && retry && _access != null) {
      final code = data is Map ? data['error'] : null;
      if (code == 'token_expired' && await refresh()) return request(method, path, body, false);
      _access = null;
      onAuthLost?.call();
    }
    if (res.statusCode >= 400) {
      final m = data is Map<String, dynamic> ? data : <String, dynamic>{};
      throw ApiException(res.statusCode, (m['error'] ?? 'error').toString(), m);
    }
    return data;
  }

  Future<Json> getJson(String path) async => Map<String, dynamic>.from(await request('GET', path) as Map);
  Future<List<Json>> getList(String path) async =>
      (await request('GET', path) as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();
  Future<dynamic> post(String path, [Object? body]) => request('POST', path, body ?? {});
  Future<dynamic> patch(String path, Object body) => request('PATCH', path, body);
  Future<dynamic> delete(String path) => request('DELETE', path);

  /// Rotates the refresh token. Returns false when the session is gone (revoked / expired).
  Future<bool> refresh() {
    return _refreshing ??= () async {
      try {
        final token = await store.readRefresh();
        if (token == null) return false;
        final res = await _send('POST', '/auth/refresh', {'refresh': token});
        if (res.statusCode != 200) {
          if (res.statusCode == 401) await store.deleteRefresh();
          return false;
        }
        final data = jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
        _access = data['access'] as String?;
        await store.writeRefresh(data['refresh'] as String);
        return true;
      } finally {
        _refreshing = null;
      }
    }();
  }

  Future<void> saveSession(Json data) async {
    _access = data['access'] as String?;
    final refresh = data['refresh'] as String?;
    if (refresh != null) await store.writeRefresh(refresh);
  }

  Future<void> clearSession() async {
    _access = null;
    await store.deleteRefresh();
  }

  bool get hasAccess => _access != null;
}
