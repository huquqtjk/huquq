import 'package:flutter_test/flutter_test.dart';
import 'package:my_gpa/core/format.dart';
import 'package:my_gpa/core/l10n/l10n.dart';
import 'package:my_gpa/core/l10n/strings.dart';

void main() {
  test('every text exists in Tajik and Russian', () {
    strings.forEach((key, row) {
      expect(row, hasLength(2), reason: key);
      expect(row[0].trim(), isNotEmpty, reason: key);
      expect(row[1].trim(), isNotEmpty, reason: key);
    });
  });

  test('both languages use the same placeholders', () {
    final slot = RegExp(r'\{\d\}');
    strings.forEach((key, row) {
      Set<String> slots(String s) => slot.allMatches(s).map((m) => m[0]!).toSet();
      expect(slots(row[0]), slots(row[1]), reason: key);
    });
  });

  test('Russian texts contain no Tajik letters', () {
    final tajik = RegExp('[ғӣқӯҳҷҒӢҚӮҲҶ]');
    strings.forEach((key, row) => expect(tajik.hasMatch(row[1]), isFalse, reason: key));
  });

  test('Tajik texts contain no letters that the Tajik alphabet lacks', () {
    final foreign = RegExp('[щыьЩЫЬ]');
    strings.forEach((key, row) => expect(foreign.hasMatch(row[0]), isFalse, reason: key));
  });

  test('Tajik is the default and arguments are filled in', () {
    expect(const L10n(L10n.tajik)('semester.n', [3]), 'Семестри 3');
    expect(const L10n(L10n.russian)('semester.n', [3]), 'Семестр 3');
  });

  test('numbers are read with a comma or a point', () {
    expect(parseNumber('85,5'), 85.5);
    expect(parseNumber('85.'), 85);
    expect(parseNumber(''), isNull);
    expect(parseNumber('abc'), isNull);
    expect(formatScore(85), '85');
    expect(formatScore(85.5), '85.5');
    expect(formatScore(100), '100');
    expect(formatScore(0), '0');
    expect(formatGpa(3.666), '3.67');
  });
}
