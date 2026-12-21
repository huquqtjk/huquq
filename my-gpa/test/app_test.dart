import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:my_gpa/app.dart';
import 'package:my_gpa/core/l10n/l10n.dart';
import 'package:my_gpa/domain/models.dart';
import 'package:my_gpa/state/app_controller.dart';
import 'package:my_gpa/ui/screens/about_screen.dart';
import 'package:my_gpa/ui/screens/auth_screen.dart';
import 'package:my_gpa/ui/screens/backup_screen.dart';
import 'package:my_gpa/ui/screens/calculator_screen.dart';
import 'package:my_gpa/ui/screens/goals_screen.dart';
import 'package:my_gpa/ui/screens/grading_screen.dart';
import 'package:my_gpa/ui/screens/home_shell.dart';
import 'package:my_gpa/ui/screens/lock_screen.dart';
import 'package:my_gpa/ui/screens/notifications_screen.dart';
import 'package:my_gpa/ui/screens/profile_screen.dart';
import 'package:my_gpa/ui/screens/records_screen.dart';
import 'package:my_gpa/ui/screens/reports_screen.dart';
import 'package:my_gpa/ui/screens/security_screen.dart';
import 'package:my_gpa/ui/screens/semester_screen.dart';
import 'package:my_gpa/ui/screens/subject_screen.dart';
import 'package:my_gpa/ui/screens/what_if_screen.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import 'support.dart';

void main() {
  sqfliteFfiInit();
  setUpAll(loadAppFonts);

  void useScreen(WidgetTester tester, Size size) {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
  }

  Future<void> settle(WidgetTester tester) async {
    for (var i = 0; i < 12; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }
  }

  /// Runs an action whose handlers need real time (password hashing).
  Future<void> really(WidgetTester tester, Future<void> Function() action) async {
    await tester.runAsync(() async {
      await action();
      await Future<void>.delayed(const Duration(milliseconds: 900));
    });
    await settle(tester);
  }

  Future<AppController> open(
    WidgetTester tester, {
    TestPhone? phone,
    bool signedIn = true,
    bool demo = false,
    Locale locale = L10n.tajik,
  }) async {
    late AppController app;
    // Created in real time: a queue that starts on the fake clock never runs
    // while the test waits for real work.
    await tester.runAsync(() async {
      app = (phone ?? TestPhone()).controller();
      await app.boot();
      await app.setLocale(locale);
      if (signedIn) {
        await app.register('Student', 'secret1');
        if (demo) {
          for (final s in demoSubjects()) {
            app.study.updateSubject(s);
          }
          app.study
            ..setCurrentSemester(5)
            ..setGoal(3.5);
          await app.study.flush();
        }
      }
    });
    await tester.pumpWidget(MyGpaApp(controller: app));
    await settle(tester);
    addTearDown(app.dispose);
    return app;
  }

  void push(WidgetTester tester, Widget page) {
    tester
        .state<NavigatorState>(find.byType(Navigator).first)
        .push(MaterialPageRoute<void>(builder: (_) => page));
  }

  testWidgets('create an account, enter scores, see the GPA', (tester) async {
    useScreen(tester, const Size(390, 844));
    final app = await open(tester, signedIn: false);
    expect(find.byType(AuthScreen), findsOneWidget);
    await tester.enterText(find.byKey(const ValueKey('username')), 'Фирдавс');
    await tester.enterText(find.byKey(const ValueKey('password')), 'secret1');
    await tester.enterText(find.byKey(const ValueKey('repeat')), 'secret2');
    await tester.ensureVisible(find.byKey(const ValueKey('submit')));
    await tester.tap(find.byKey(const ValueKey('submit')));
    await settle(tester);
    expect(find.text('Рамзҳо мувофиқ нестанд'), findsOneWidget);

    // "Next" walks through the three fields.
    bool focused(String key) => tester
        .state<EditableTextState>(
          find.descendant(of: find.byKey(ValueKey(key)), matching: find.byType(EditableText)),
        )
        .widget
        .focusNode
        .hasFocus;
    await tester.showKeyboard(find.byKey(const ValueKey('username')));
    for (final key in ['username', 'password', 'repeat']) {
      expect(focused(key), isTrue, reason: key);
      if (key != 'repeat') await tester.testTextInput.receiveAction(TextInputAction.next);
      await settle(tester);
    }
    await tester.enterText(find.byKey(const ValueKey('repeat')), 'secret1');
    await tester.ensureVisible(find.byKey(const ValueKey('submit')));
    await really(tester, () => tester.tap(find.byKey(const ValueKey('submit'))));
    expect(find.byType(HomeShell), findsOneWidget);

    await tester.tap(find.text('Семестрҳо').last);
    await settle(tester);
    await tester.tap(find.text('Семестри 1'));
    await settle(tester);
    await tester.tap(find.text('Фани 1'));
    await settle(tester);

    String live(String key) => tester.widget<Text>(find.byKey(ValueKey('live-$key'))).data!;

    await tester.enterText(find.byKey(const ValueKey('subject-name')), 'Мантиқ');
    await tester.enterText(find.byKey(const ValueKey('r1-1-1')), '80');
    await settle(tester);
    expect(live('total'), '20');
    await tester.enterText(find.byKey(const ValueKey('r2-1-1')), '90');
    await settle(tester);
    expect(live('letter'), '–');
    expect(find.textContaining('на кам аз 15 бал'), findsOneWidget);
    await tester.enterText(find.byKey(const ValueKey('exam-1-1')), '101');
    await settle(tester);
    expect(live('gpa'), '–');
    expect(find.text('Аз 0 то 100'), findsOneWidget);
    await tester.enterText(find.byKey(const ValueKey('exam-1-1')), '92,5');
    await settle(tester);
    expect(live('total'), '88.75');
    expect(live('letter'), 'B+');
    expect(live('gpa'), '3.33');

    await tester.tap(find.byTooltip('Зиёд кардани кредит'));
    await settle(tester);
    expect(app.study.subject(1, 1).credits, 4);

    await tester.ensureVisible(find.byKey(const ValueKey('next-subject')));
    await tester.tap(find.byKey(const ValueKey('next-subject')));
    await settle(tester);
    for (final field in ['r1', 'r2', 'exam']) {
      await tester.enterText(find.byKey(ValueKey('$field-1-2')), '70');
    }
    await settle(tester);
    expect(live('gpa'), '2.33');

    await tester.tap(find.byType(BackButton));
    await settle(tester);
    // (4 x 3.33 + 3 x 2.33) / 7 = 2.901
    expect(tester.widget<Text>(find.byKey(const ValueKey('semester-gpa'))).data, '2.90');
    expect(find.text('Мантиқ'), findsOneWidget);
  });

  testWidgets('sign out and back in', (tester) async {
    useScreen(tester, const Size(390, 844));
    final app = await open(tester);
    push(tester, const SecurityScreen());
    await settle(tester);
    await really(tester, app.signOut);
    expect(find.byType(AuthScreen), findsOneWidget);
    expect(find.byType(SecurityScreen), findsNothing);
    await tester.enterText(find.byKey(const ValueKey('password')), 'wrong!!');
    await really(tester, () => tester.tap(find.byKey(const ValueKey('submit'))));
    expect(find.text('Номи корбар ё рамз нодуруст аст'), findsOneWidget);
    await tester.enterText(find.byKey(const ValueKey('password')), 'secret1');
    await really(tester, () => tester.tap(find.byKey(const ValueKey('submit'))));
    expect(find.byType(HomeShell), findsOneWidget);
  });

  testWidgets('the lock covers the page and gives it back', (tester) async {
    useScreen(tester, const Size(390, 844));
    final app = await open(tester);
    push(tester, const GoalsScreen());
    await settle(tester);
    app.lockNow();
    await settle(tester);
    expect(find.byType(LockScreen), findsOneWidget);
    await tester.enterText(find.byKey(const ValueKey('unlock-password')), 'secret1');
    await really(tester, () => tester.tap(find.text('Кушодан')));
    expect(find.byType(LockScreen), findsNothing);
    expect(find.byType(GoalsScreen), findsOneWidget);
  });

  testWidgets('the app locks after time in the background', (tester) async {
    useScreen(tester, const Size(390, 844));
    final phone = TestPhone();
    final app = await open(tester, phone: phone);
    for (final (minutes, locked) in [(1, false), (3, true)]) {
      for (final state in [
        AppLifecycleState.inactive,
        AppLifecycleState.hidden,
        AppLifecycleState.paused,
      ]) {
        tester.binding.handleAppLifecycleStateChanged(state);
      }
      phone.now = phone.now.add(Duration(minutes: minutes));
      for (final state in [
        AppLifecycleState.hidden,
        AppLifecycleState.inactive,
        AppLifecycleState.resumed,
      ]) {
        tester.binding.handleAppLifecycleStateChanged(state);
      }
      expect(app.locked, locked, reason: '$minutes min');
    }
    await settle(tester);
  });

  testWidgets('changing the weights recalculates everything', (tester) async {
    useScreen(tester, const Size(390, 900));
    final app = await open(tester);
    app.study.updateSubject(
      app.study.subject(1, 1).copyWith(rating1: () => 100, rating2: () => 100, exam: () => 50),
    );
    push(tester, const GradingScreen());
    await settle(tester);
    FilledButton save() => tester.widget<FilledButton>(find.byKey(const ValueKey('save-grading')));
    expect(app.study.overall.averageScore, 75);
    await tester.enterText(find.byKey(const ValueKey('score.exam-0')), '40');
    await settle(tester);
    expect(save().onPressed, isNull); // 25 + 25 + 40 = 90
    await tester.tap(find.text('30 + 30 + 40'));
    await settle(tester);
    expect(save().onPressed, isNotNull);
    await tester.tap(find.byKey(const ValueKey('save-grading')));
    await settle(tester);
    expect(app.study.scheme.confirmed, isTrue);
    expect(app.study.overall.averageScore, 80);
  });

  testWidgets('calculator and what-if do not touch saved results', (tester) async {
    useScreen(tester, const Size(390, 900));
    final app = await open(tester, demo: true);
    final before = app.study.overall.gpa;
    push(tester, const CalculatorScreen());
    await settle(tester);
    await tester.enterText(find.byKey(const ValueKey('calc-score-1')), '95');
    await tester.enterText(find.byKey(const ValueKey('calc-score-2')), '80');
    await settle(tester);
    expect(tester.widget<Text>(find.byKey(const ValueKey('calc-gpa'))).data, '3.50');
    await tester.tap(find.byType(BackButton));
    await settle(tester);
    push(tester, const WhatIfScreen());
    await settle(tester);
    final shown = tester.widget<Text>(find.byKey(const ValueKey('whatif-gpa'))).data;
    await tester.drag(find.byType(Slider).at(1), const Offset(300, 0));
    await settle(tester);
    expect(tester.widget<Text>(find.byKey(const ValueKey('whatif-gpa'))).data, isNot(shown));
    expect(app.study.overall.gpa, before);
  });

  // --- every page, in both languages, on small and large screens -----------

  List<(String, Widget)> pages() => const [
    ('semester', SemesterScreen(number: 5)),
    ('subject', SubjectScreen(semester: 5, position: 2)),
    ('calculator', CalculatorScreen()),
    ('what-if', WhatIfScreen()),
    ('goals', GoalsScreen()),
    ('reports', ReportsScreen()),
    ('backup', BackupScreen()),
    ('profile', ProfileScreen()),
    ('grading', GradingScreen()),
    ('security', SecurityScreen()),
    ('records', RecordsScreen()),
    ('notifications', NotificationsScreen()),
    ('about', AboutScreen()),
  ];

  Iterable<String> texts(WidgetTester tester) sync* {
    for (final t in tester.widgetList<RichText>(find.byType(RichText, skipOffstage: false))) {
      yield t.text.toPlainText();
    }
  }

  Future<void> scrollThrough(WidgetTester tester, void Function() check) async {
    check();
    final lists = find.byType(ListView);
    if (lists.evaluate().isEmpty) return;
    for (var i = 0; i < 6; i++) {
      await tester.drag(lists.last, const Offset(0, -420), warnIfMissed: false);
      await tester.pump(const Duration(milliseconds: 400));
      check();
    }
  }

  for (final locale in L10n.supported) {
    for (final (size, scale) in [
      (const Size(320, 568), 1.0),
      (const Size(360, 780), 1.3),
      (const Size(430, 932), 1.0),
      (const Size(1024, 1366), 1.0),
    ]) {
      testWidgets('all pages fit: ${locale.languageCode}, $size, x$scale', (tester) async {
        useScreen(tester, size);
        tester.platformDispatcher.textScaleFactorTestValue = scale;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        final app = await open(tester, demo: true, locale: locale);
        // Names typed by the student are not part of the translation.
        for (var i = 0; i < kSubjectCount; i++) {
          final s = app.study.subjects[i];
          app.study.updateSubject(s.copyWith(name: ''));
        }
        app.study.renameRecord(app.study.record.id, 'Test');
        final wrong = locale == L10n.russian ? RegExp('[ғӣқӯҳҷ]') : RegExp('[щыь]');
        const languageNames = {'Тоҷикӣ', 'Русский'};
        void check() {
          for (final t in texts(tester)) {
            if (languageNames.contains(t)) continue;
            expect(wrong.hasMatch(t), isFalse, reason: t);
          }
        }

        await settle(tester);
        for (final icon in [
          Icons.menu_book_outlined,
          Icons.insights_outlined,
          Icons.calculate_outlined,
          Icons.settings_outlined,
          Icons.home_outlined,
        ]) {
          await scrollThrough(tester, check);
          await tester.tap(
            find.descendant(of: find.byType(NavigationBar), matching: find.byIcon(icon)),
          );
          await settle(tester);
        }
        for (final (_, page) in pages()) {
          push(tester, page);
          await settle(tester);
          await scrollThrough(tester, check);
          tester.state<NavigatorState>(find.byType(Navigator).first).pop();
          await settle(tester);
        }
      });
    }
  }

  testWidgets('a new account has no empty or broken pages', (tester) async {
    useScreen(tester, const Size(360, 780));
    await open(tester);
    for (final (_, page) in pages()) {
      push(tester, page);
      await settle(tester);
      tester.state<NavigatorState>(find.byType(Navigator).first).pop();
      await settle(tester);
    }
  });
}
