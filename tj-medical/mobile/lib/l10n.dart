import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// TJ / RU / EN strings, shared with the web app (assets/i18n/*.json are copied from web/src/i18n).
class L10n extends ChangeNotifier {
  L10n._();
  static final L10n instance = L10n._();

  static const languages = {'tj': 'Тоҷикӣ', 'ru': 'Русский', 'en': 'English'};
  final Map<String, Map<String, String>> _dicts = {};
  String _lang = 'tj';

  String get lang => _lang;

  Future<void> load() async {
    for (final code in languages.keys) {
      final raw = await rootBundle.loadString('assets/i18n/$code.json');
      _dicts[code] = Map<String, String>.from(jsonDecode(raw) as Map);
    }
  }

  void setLang(String code) {
    if (!languages.containsKey(code) || code == _lang) return;
    _lang = code;
    notifyListeners();
  }

  String t(String key, [Map<String, Object?> vars = const {}]) {
    var s = _dicts[_lang]?[key] ?? _dicts['en']?[key] ?? key;
    vars.forEach((k, v) => s = s.replaceAll('{$k}', '$v'));
    return s;
  }

  /// "2026-12-11" or ISO datetime -> "11.12.2026"
  String date(String? iso) {
    if (iso == null || iso.isEmpty) return '—';
    final d = DateTime.tryParse(iso);
    if (d == null) return iso;
    final l = iso.length <= 10 ? d : d.toLocal();
    return '${_pad2(l.day)}.${_pad2(l.month)}.${l.year}';
  }

  String dateTime(String? iso) {
    if (iso == null || iso.isEmpty) return '—';
    final d = DateTime.tryParse(iso)?.toLocal();
    if (d == null) return iso;
    return '${_pad2(d.day)}.${_pad2(d.month)}.${d.year} ${_pad2(d.hour)}:${_pad2(d.minute)}';
  }

  static String _pad2(int n) => n.toString().padLeft(2, '0');
}

String t(String key, [Map<String, Object?> vars = const {}]) => L10n.instance.t(key, vars);
