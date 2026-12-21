// Renders the main pages to PNG files, for the README and for visual checks:
//   flutter test --update-goldens tool/screens/screens_test.dart
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:my_gpa/app.dart';
import 'package:my_gpa/core/l10n/l10n.dart';
import 'package:my_gpa/state/app_controller.dart';
import 'package:my_gpa/ui/screens/backup_screen.dart';
import 'package:my_gpa/ui/screens/calculator_screen.dart';
import 'package:my_gpa/ui/screens/goals_screen.dart';
import 'package:my_gpa/ui/screens/grading_screen.dart';
import 'package:my_gpa/ui/screens/notifications_screen.dart';
import 'package:my_gpa/ui/screens/reports_screen.dart';
import 'package:my_gpa/ui/screens/security_screen.dart';
import 'package:my_gpa/ui/screens/semester_screen.dart';
import 'package:my_gpa/ui/screens/subject_screen.dart';
import 'package:my_gpa/ui/screens/what_if_screen.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import '../../test/support.dart';

void main() {
  sqfliteFfiInit();
  setUpAll(loadAppFonts);

  Future<void> settle(WidgetTester tester) async {
    for (var i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  Future<void> shoot(WidgetTester tester, String name) async {
    // Images decode outside the fake clock.
    await tester.runAsync(() async {
      for (final e in find.byType(Image).evaluate()) {
        await precacheImage((e.widget as Image).image, e);
      }
    });
    await settle(tester);
    await expectLater(find.byType(MaterialApp), matchesGoldenFile('out/$name.png'));
  }

  for (final (mode, locale, suffix) in [
    (ThemeMode.light, L10n.tajik, 'light'),
    (ThemeMode.dark, L10n.russian, 'dark'),
  ]) {
    testWidgets('pages, $suffix', (tester) async {
      debugDisableShadows = false;
      // Futures cached by an earlier test belong to its clock, which has stopped.
      rootBundle.clear();
      imageCache.clear();
      tester.view.physicalSize = const Size(780, 1688);
      tester.view.devicePixelRatio = 2;
      tester.view.padding = const FakeViewPadding(top: 88, bottom: 48);
      tester.view.viewPadding = const FakeViewPadding(top: 88, bottom: 48);
      addTearDown(tester.view.reset);
      late AppController app;
      await tester.runAsync(() async {
        app = TestPhone().controller();
        await app.boot();
        await app.setLocale(locale);
        await app.setThemeMode(mode);
      });
      await tester.pumpWidget(MyGpaApp(controller: app));
      await settle(tester);
      await shoot(tester, '${suffix}_01_account');
      await tester.runAsync(() async {
        await app.register('Student', 'secret1');
        for (final s in demoSubjects()) {
          app.study.updateSubject(s);
        }
        app.study
          ..setCurrentSemester(5)
          ..setGoal(3.5);
        await app.study.flush();
      });
      await settle(tester);

      await shoot(tester, '${suffix}_02_home');
      await tester.drag(find.byType(ListView).first, const Offset(0, -560));
      await shoot(tester, '${suffix}_03_home_bottom');

      for (final (icon, name) in [
        (Icons.menu_book_outlined, '04_semesters'),
        (Icons.insights_outlined, '05_stats'),
        (Icons.calculate_outlined, '07_tools'),
        (Icons.settings_outlined, '08_settings'),
      ]) {
        await tester.tap(
          find.descendant(of: find.byType(NavigationBar), matching: find.byIcon(icon)),
        );
        await settle(tester);
        await shoot(tester, '${suffix}_$name');
        if (name == '05_stats') {
          await tester.drag(find.byType(ListView).last, const Offset(0, -640));
          await shoot(tester, '${suffix}_06_stats_bottom');
        }
      }
      for (final (page, name) in const [
        (SemesterScreen(number: 4), '09_semester'),
        (SubjectScreen(semester: 5, position: 2), '10_subject'),
        (CalculatorScreen(), '11_calculator'),
        (WhatIfScreen(), '12_what_if'),
        (GoalsScreen(), '13_goal'),
        (GradingScreen(), '14_grading'),
        (BackupScreen(), '15_backup'),
        (SecurityScreen(), '16_security'),
        (NotificationsScreen(), '17_notifications'),
        (ReportsScreen(), '18_reports'),
      ]) {
        final navigator = tester.state<NavigatorState>(find.byType(Navigator).first)
          ..push(MaterialPageRoute<void>(builder: (_) => page));
        await settle(tester);
        await shoot(tester, '${suffix}_$name');
        navigator.pop();
        await settle(tester);
      }
      debugDisableShadows = true;
      app.dispose();
    });
  }
}
