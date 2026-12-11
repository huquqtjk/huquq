import 'package:flutter/material.dart';

class TjColors {
  static const navy = Color(0xFF0B2A4A);
  static const blue = Color(0xFF1565C0);
  static const blue2 = Color(0xFF1E88E5);
  static const blueSoft = Color(0xFFE8F1FC);
  static const bg = Color(0xFFF3F6FA);
  static const line = Color(0xFFE1E7EF);
  static const muted = Color(0xFF5A6A7E);
  static const green = Color(0xFF2E7D32);
  static const greenSoft = Color(0xFFE6F4E8);
  static const red = Color(0xFFC62828);
  static const redSoft = Color(0xFFFDECEA);
  static const amber = Color(0xFF9A5B00);
  static const amberSoft = Color(0xFFFFF3DF);
}

ThemeData buildTheme() {
  final scheme = ColorScheme.fromSeed(seedColor: TjColors.blue, primary: TjColors.blue, secondary: TjColors.navy,
      error: TjColors.red, surface: Colors.white);
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: TjColors.bg,
    appBarTheme: const AppBarTheme(backgroundColor: Colors.white, foregroundColor: TjColors.navy, elevation: 0,
        surfaceTintColor: Colors.white, titleTextStyle: TextStyle(color: TjColors.navy, fontSize: 19, fontWeight: FontWeight.w700)),
    inputDecorationTheme: InputDecorationTheme(
      filled: true, fillColor: Colors.white,
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
    ),
    filledButtonTheme: FilledButtonThemeData(style: FilledButton.styleFrom(minimumSize: const Size(48, 48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)), textStyle: const TextStyle(fontWeight: FontWeight.w600))),
    outlinedButtonTheme: OutlinedButtonThemeData(style: OutlinedButton.styleFrom(minimumSize: const Size(48, 48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)))),
    navigationBarTheme: const NavigationBarThemeData(backgroundColor: Colors.white, indicatorColor: TjColors.blueSoft),
  );
}
