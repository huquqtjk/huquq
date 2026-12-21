import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:my_gpa/core/format.dart';
import 'package:my_gpa/core/l10n/framework_localizations.dart';
import 'package:my_gpa/core/l10n/l10n.dart';
import 'package:my_gpa/core/theme/app_theme.dart';
import 'package:my_gpa/state/scopes.dart';
import 'package:my_gpa/ui/screens/dashboard_screen.dart';
import 'package:my_gpa/ui/screens/semesters_screen.dart';
import 'package:my_gpa/ui/screens/settings_screen.dart';
import 'package:my_gpa/ui/screens/stats_screen.dart';
import 'package:my_gpa/ui/widgets/charts.dart';
import 'package:my_gpa/ui/widgets/g_ring.dart';
import 'package:my_gpa/ui/widgets/subject_map.dart';
import 'package:sqflite_common_ffi/sqflite_ffi.dart';

import 'support.dart';

void main() {
  sqfliteFfiInit();
  testWidgets('steps', (tester) async {
    void say(String s) => debugPrint('STEP $s');
    final app = TestPhone().controller();
    await tester.runAsync(() async {
      await app.boot();
      say('boot');
      await app.register('Student', 'secret1');
      say('registered');
      for (final s in demoSubjects()) {
        app.study.updateSubject(s);
      }
      say('updated');
      app.study
        ..setCurrentSemester(5)
        ..setGoal(3.5);
      await app.study.flush();
      say('flushed');
    });
    final study = app.study;
    Future<void> show(String name, Widget w) async {
      say('> $name');
      await tester.pumpWidget(AppScope(
        notifier: app,
        child: StudyScope(
          notifier: study,
          child: MaterialApp(
            key: ValueKey(name),
            theme: buildTheme(Brightness.light),
            locale: L10n.tajik,
            supportedLocales: L10n.supported,
            localizationsDelegates: const [
              L10n.delegate,
              ...tajikFrameworkDelegates,
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            home: Scaffold(body: w),
          ),
        ),
      ));
      say('  pumped $name');
      for (var i = 0; i < 10; i++) {
        await tester.pump(const Duration(milliseconds: 100));
      }
      say('< $name ${tester.takeException()}');
    }

    await show('ring', GRing(gpa: 3.1, max: 4, goal: 3.5));
    await show('map', SubjectMap(study: study, onSemester: (_) {}));
    final values = [for (var n = 1; n <= 8; n++) study.semester(n).gpa];
    await show('chart', SemesterChart(name: 'GPA', values: values, max: 4, format: formatGpa));
    await show('chart goal', SemesterChart(name: 'GPA', values: values, max: 4, goal: 3.5, format: formatGpa));
    await show('chart predicted', SemesterChart(name: 'GPA', values: values, max: 4, predicted: study.forecast!.predictedSemesters, format: formatGpa));
    await show('columns', SemesterChart(name: 'GPA', values: values, max: 100, form: ChartForm.columns, format: formatGpa));
    await show('semesters', const SemestersScreen());
    await show('settings', const SettingsScreen());
    await show('stats', const StatsScreen());
    await show('dashboard', DashboardScreen(onOpenTab: (_) {}));
  });
}
