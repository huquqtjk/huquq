// Runs inside the real app on a phone or emulator: real SQLCipher database,
// real key store, real password hashing.
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:my_gpa/app.dart';
import 'package:my_gpa/data/schema.dart';
import 'package:my_gpa/domain/models.dart';
import 'package:my_gpa/services/device_services.dart';
import 'package:my_gpa/services/notification_service.dart';
import 'package:my_gpa/state/app_controller.dart';
import 'package:my_gpa/ui/screens/home_shell.dart';
import 'package:path_provider/path_provider.dart';

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  Future<void> waitFor(WidgetTester tester, Finder finder) async {
    for (var i = 0; i < 150; i++) {
      await tester.pump(const Duration(milliseconds: 200));
      if (finder.evaluate().isNotEmpty) return;
    }
    fail('Not found: $finder');
  }

  testWidgets('account, 64 subjects, encrypted file, restart', (tester) async {
    var app = AppController(deviceServices());
    await tester.pumpWidget(MyGpaApp(controller: app));
    await app.boot();
    await waitFor(tester, find.byKey(const ValueKey('username')));
    await tester.enterText(find.byKey(const ValueKey('username')), 'Фирдавс');
    await tester.enterText(find.byKey(const ValueKey('password')), 'secret1');
    await tester.enterText(find.byKey(const ValueKey('repeat')), 'secret1');
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byKey(const ValueKey('submit')));
    await tester.pumpAndSettle();
    final clock = Stopwatch()..start();
    await tester.tap(find.byKey(const ValueKey('submit')));
    await waitFor(tester, find.byType(HomeShell));
    debugPrint('Account created in ${clock.elapsedMilliseconds} ms');

    for (final b in Subject.blankSet()) {
      app.study.updateSubject(
        b.copyWith(
          name: 'Фан ${b.semester}.${b.position}',
          rating1: () => 80,
          rating2: () => 90,
          exam: () => 95,
        ),
      );
    }
    await app.study.flush();
    await tester.pumpAndSettle();
    expect(app.study.overall.gpa, closeTo(3.67, 1e-9));
    expect(app.study.overall.passed, 64);

    // The file on disk must not be a readable SQLite database.
    final folder = await getApplicationSupportDirectory();
    final bytes = await File('${folder.path}/$databaseFileName').readAsBytes();
    expect(String.fromCharCodes(bytes.take(15)), isNot('SQLite format 3'));

    // Start again with new objects, as after closing the app.
    await app.signOut();
    await tester.pumpAndSettle();
    await tester.pumpWidget(const SizedBox());
    app.dispose();
    app = AppController(deviceServices());
    await tester.pumpWidget(MyGpaApp(controller: app));
    await app.boot();
    await waitFor(tester, find.byKey(const ValueKey('password')));
    await tester.enterText(find.byKey(const ValueKey('password')), 'secret1');
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byKey(const ValueKey('submit')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const ValueKey('submit')));
    await waitFor(tester, find.byType(HomeShell));
    expect(app.study.overall.passed, 64);
    expect(app.study.subject(8, 8).name, 'Фан 8.8');

    clock
      ..reset()
      ..start();
    // The reminder really reaches the alarm service of the phone.
    final plugin = FlutterLocalNotificationsPlugin();
    await app.services.notifications.scheduleReminder(
      title: 'MY GPA',
      body: 'test',
      channelName: 'test',
      interval: ReminderInterval.weekly,
    );
    expect(await plugin.pendingNotificationRequests(), hasLength(1));
    await app.services.notifications.cancelReminder();
    expect(await plugin.pendingNotificationRequests(), isEmpty);

    final backup = await app.createBackup('filepass');
    debugPrint('Backup created in ${clock.elapsedMilliseconds} ms');
    final payload = await app.readBackup(backup.bytes, 'filepass');
    expect(app.previewBackup(payload).filledSubjects, 64);
  });
}
