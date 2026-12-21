import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'app_colors.dart';

const String kDisplayFont = 'Montserrat';
const String kBodyFont = 'Fira Sans';

/// Digits of equal width, for columns of numbers.
const List<FontFeature> kTabular = [FontFeature.tabularFigures()];

/// Clear status bar and a navigation bar that continues the page.
SystemUiOverlayStyle systemBars(Brightness brightness) {
  final dark = brightness == Brightness.dark;
  final icons = dark ? Brightness.light : Brightness.dark;
  return SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: icons,
    statusBarBrightness: brightness,
    systemNavigationBarColor: dark ? AppColors.dark.surface : AppColors.light.surface,
    systemNavigationBarIconBrightness: icons,
  );
}

ThemeData buildTheme(Brightness brightness) {
  final dark = brightness == Brightness.dark;
  final c = dark ? AppColors.dark : AppColors.light;

  final scheme = ColorScheme(
    brightness: brightness,
    primary: c.teal,
    onPrimary: c.onTeal,
    primaryContainer: c.tealSoft,
    onPrimaryContainer: c.text,
    secondary: c.blue,
    onSecondary: dark ? AppColors.dark.background : Colors.white,
    secondaryContainer: c.tealSoft,
    onSecondaryContainer: c.text,
    tertiary: c.gold,
    onTertiary: AppColors.light.text,
    error: c.red,
    onError: dark ? AppColors.dark.background : Colors.white,
    errorContainer: c.redSoft,
    onErrorContainer: c.text,
    surface: c.surface,
    onSurface: c.text,
    onSurfaceVariant: c.textMuted,
    surfaceContainerLowest: c.surface,
    surfaceContainerLow: c.surface,
    surfaceContainer: c.surface,
    surfaceContainerHigh: c.surface,
    surfaceContainerHighest: c.surfaceAlt,
    outline: c.line,
    outlineVariant: c.line,
    surfaceTint: Colors.transparent,
  );

  TextStyle display(double size, FontWeight weight, {double height = 1.2}) => TextStyle(
    fontFamily: kDisplayFont,
    fontSize: size,
    fontWeight: weight,
    height: height,
    letterSpacing: 0,
    color: c.text,
  );
  TextStyle body(double size, FontWeight weight, {double height = 1.4, Color? color}) => TextStyle(
    fontFamily: kBodyFont,
    fontSize: size,
    fontWeight: weight,
    height: height,
    letterSpacing: 0,
    color: color ?? c.text,
  );

  final text = TextTheme(
    displayLarge: display(44, FontWeight.w700, height: 1.05),
    displayMedium: display(34, FontWeight.w700, height: 1.1),
    displaySmall: display(28, FontWeight.w700, height: 1.15),
    headlineLarge: display(26, FontWeight.w700),
    headlineMedium: display(22, FontWeight.w700),
    headlineSmall: display(19, FontWeight.w700),
    titleLarge: display(18, FontWeight.w600),
    titleMedium: body(16, FontWeight.w600, height: 1.3),
    titleSmall: body(14, FontWeight.w600, height: 1.3),
    bodyLarge: body(16, FontWeight.w400),
    bodyMedium: body(15, FontWeight.w400),
    bodySmall: body(13, FontWeight.w400, color: c.textMuted),
    labelLarge: body(15, FontWeight.w600, height: 1.2),
    labelMedium: body(13, FontWeight.w500, height: 1.2),
    labelSmall: body(12, FontWeight.w500, height: 1.2, color: c.textMuted),
  );

  OutlineInputBorder border(Color color, [double width = 1]) => OutlineInputBorder(
    borderRadius: BorderRadius.circular(12),
    borderSide: BorderSide(color: color, width: width),
  );

  return ThemeData(
    useMaterial3: true,
    brightness: brightness,
    colorScheme: scheme,
    scaffoldBackgroundColor: c.background,
    fontFamily: kBodyFont,
    textTheme: text,
    dividerTheme: DividerThemeData(color: c.line, thickness: 1, space: 1),
    appBarTheme: AppBarTheme(
      backgroundColor: c.background,
      foregroundColor: c.text,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: text.titleLarge,
      systemOverlayStyle: systemBars(brightness),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: c.surface,
      indicatorColor: c.tealSoft,
      elevation: 0,
      height: 68,
      labelTextStyle: WidgetStateProperty.resolveWith(
        (states) => body(
          12,
          states.contains(WidgetState.selected) ? FontWeight.w600 : FontWeight.w500,
          height: 1.2,
          color: states.contains(WidgetState.selected) ? c.text : c.textMuted,
        ),
      ),
      iconTheme: WidgetStateProperty.resolveWith(
        (states) =>
            IconThemeData(color: states.contains(WidgetState.selected) ? c.teal : c.textMuted),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(64, 50),
        padding: const EdgeInsets.symmetric(horizontal: 20),
        textStyle: text.labelLarge,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(64, 50),
        padding: const EdgeInsets.symmetric(horizontal: 18),
        foregroundColor: c.text,
        textStyle: text.labelLarge,
        side: BorderSide(color: c.line),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        minimumSize: const Size(48, 46),
        textStyle: text.labelLarge,
        foregroundColor: c.teal,
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: c.surfaceAlt,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      labelStyle: body(15, FontWeight.w400, color: c.textMuted),
      hintStyle: body(15, FontWeight.w400, color: c.textMuted),
      helperStyle: body(13, FontWeight.w400, color: c.textMuted),
      errorMaxLines: 3,
      helperMaxLines: 3,
      border: border(c.line),
      enabledBorder: border(c.line),
      focusedBorder: border(c.teal, 2),
      errorBorder: border(c.red),
      focusedErrorBorder: border(c.red, 2),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: c.surface,
      titleTextStyle: text.titleLarge,
      contentTextStyle: text.bodyMedium,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: c.surface,
      modalBackgroundColor: c.surface,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: Navy.field,
      contentTextStyle: body(14, FontWeight.w400, color: Navy.text),
      actionTextColor: Navy.gold,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
    ),
    listTileTheme: ListTileThemeData(
      iconColor: c.textMuted,
      titleTextStyle: body(15, FontWeight.w500, height: 1.3),
      subtitleTextStyle: body(13, FontWeight.w400, color: c.textMuted),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16),
      minVerticalPadding: 12,
    ),
    sliderTheme: SliderThemeData(
      trackHeight: 4,
      activeTrackColor: c.teal,
      inactiveTrackColor: c.line,
      thumbColor: c.teal,
    ),
  );
}
