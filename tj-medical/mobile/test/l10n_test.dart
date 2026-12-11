import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:tj_medical/ui/widgets.dart';

void main() {
  test('TJ, RU and EN dictionaries have identical keys and no empty strings', () {
    final dicts = {
      for (final l in ['tj', 'ru', 'en']) l: Map<String, dynamic>.from(jsonDecode(File('assets/i18n/$l.json').readAsStringSync()) as Map)
    };
    final keys = dicts['en']!.keys.toSet();
    for (final entry in dicts.entries) {
      expect(entry.value.keys.toSet(), keys, reason: '${entry.key} keys differ');
      for (final v in entry.value.values) {
        expect((v as String).trim(), isNotEmpty);
      }
    }
    // Tajik letters are used (literary orthography), not Russian substitutes
    expect(dicts['tj']!['card.title'], contains('ӣ'));
  });

  test('card number formatting', () {
    expect(formatCard('TJM482109375512'), 'TJM 4821 0937 5512');
    expect(formatCard('short'), 'short');
  });

  test('record date falls back safely', () {
    expect(recordDate({'data': {'date': '2026-01-02'}}), '2026-01-02');
    expect(recordDate({'data': <String, dynamic>{}, 'created_at': '2026-03-04T10:00:00Z'}), '2026-03-04');
    expect(recordDate({'data': <String, dynamic>{}, 'created_at': ''}), '');
  });
}
