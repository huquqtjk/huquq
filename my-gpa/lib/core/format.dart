/// Number and date formatting shared by the screens and the reports.
library;

/// GPA with two decimals: `3.67`.
String formatGpa(double? value) => value == null ? '–' : value.toStringAsFixed(2);

/// Score without useless zeros: `85`, `85.5`, `85.25`.
String formatScore(double? value) {
  if (value == null) return '–';
  var text = value.toStringAsFixed(2);
  if (text.contains('.')) {
    text = text.replaceFirst(RegExp(r'0+$'), '').replaceFirst(RegExp(r'\.$'), '');
  }
  return text;
}

String formatPercent(double fraction) => '${(fraction * 100).round()}%';

String formatDate(DateTime d) => '${_two(d.day)}.${_two(d.month)}.${d.year}';

String formatDateTime(DateTime d) => '${formatDate(d)}, ${_two(d.hour)}:${_two(d.minute)}';

/// `2026-12-21`, for file names.
String fileDate(DateTime d) => '${d.year}-${_two(d.month)}-${_two(d.day)}';

String _two(int v) => v.toString().padLeft(2, '0');

/// Reads a number typed with a comma or a point. Null when it is not a number.
double? parseNumber(String text) {
  // "85," is what the field holds while a decimal is being typed.
  final clean = text.trim().replaceAll(',', '.').replaceFirst(RegExp(r'\.$'), '');
  final value = double.tryParse(clean);
  return value == null || value.isNaN || value.isInfinite ? null : value;
}
