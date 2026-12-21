import 'package:flutter/material.dart';

/// Color tokens taken from the MY GPA emblem: navy field, teal metal and a
/// gold tassel. Gold is reserved for goals and unfinished work.
class AppColors {
  const AppColors({
    required this.background,
    required this.surface,
    required this.surfaceAlt,
    required this.line,
    required this.text,
    required this.textMuted,
    required this.teal,
    required this.onTeal,
    required this.tealSoft,
    required this.blue,
    required this.gold,
    required this.goldText,
    required this.goldSoft,
    required this.red,
    required this.redSoft,
  });

  final Color background;
  final Color surface;
  final Color surfaceAlt;
  final Color line;
  final Color text;
  final Color textMuted;
  final Color teal;
  final Color onTeal;
  final Color tealSoft;
  final Color blue;

  /// Gold for marks; [goldText] is the readable step for words.
  final Color gold;
  final Color goldText;
  final Color goldSoft;
  final Color red;
  final Color redSoft;

  static const AppColors light = AppColors(
    background: Color(0xFFEDF2F5),
    surface: Color(0xFFFFFFFF),
    surfaceAlt: Color(0xFFF3F7F9),
    line: Color(0xFFD5E0E6),
    text: Color(0xFF07202F),
    textMuted: Color(0xFF4B6472),
    teal: Color(0xFF0B7A84),
    onTeal: Color(0xFFFFFFFF),
    tealSoft: Color(0xFFD9EEF0),
    blue: Color(0xFF14527E),
    gold: Color(0xFFD9962B),
    goldText: Color(0xFF8A5A0C),
    goldSoft: Color(0xFFFBEFD8),
    red: Color(0xFFBE3339),
    redSoft: Color(0xFFFAE3E3),
  );

  static const AppColors dark = AppColors(
    background: Color(0xFF04121B),
    surface: Color(0xFF0A202D),
    surfaceAlt: Color(0xFF102C3B),
    line: Color(0xFF1B3D4F),
    text: Color(0xFFE9F3F5),
    textMuted: Color(0xFF94AEBA),
    teal: Color(0xFF4FC1C6),
    onTeal: Color(0xFF04222A),
    tealSoft: Color(0xFF123F4A),
    blue: Color(0xFF6DB3E3),
    gold: Color(0xFFF0B95B),
    goldText: Color(0xFFF3C678),
    goldSoft: Color(0xFF3A2F17),
    red: Color(0xFFF07C7C),
    redSoft: Color(0xFF45222A),
  );
}

/// The navy field of the emblem. It looks the same in both themes.
abstract final class Navy {
  static const Color deep = Color(0xFF04141F);
  static const Color field = Color(0xFF08263A);
  static const Color line = Color(0xFF1F4D61);
  static const Color text = Color(0xFFF2F8F9);
  static const Color textMuted = Color(0xFFA9C3CD);
  static const Color teal = Color(0xFF63CBD0);
  static const Color tealDeep = Color(0xFF1C7480);
  static const Color gold = Color(0xFFF3BE64);
}

extension AppColorsContext on BuildContext {
  AppColors get colors =>
      Theme.of(this).brightness == Brightness.dark ? AppColors.dark : AppColors.light;
}
