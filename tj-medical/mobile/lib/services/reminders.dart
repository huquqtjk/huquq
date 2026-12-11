import 'dart:io';

import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest.dart' as tzdata;
import 'package:timezone/timezone.dart' as tz;

import '../config.dart';

/// Local (on-device) reminders for medications and vaccinations: they fire without internet.
class ReminderNotifications {
  ReminderNotifications._();
  static final instance = ReminderNotifications._();

  final _plugin = FlutterLocalNotificationsPlugin();
  bool _ready = false;

  bool get supported => Platform.isAndroid || Platform.isIOS || Platform.isMacOS || Platform.isLinux;

  Future<void> init() async {
    if (!supported || _ready) return;
    tzdata.initializeTimeZones();
    tz.setLocalLocation(tz.getLocation(AppConfig.timeZone));
    const settings = InitializationSettings(
      android: AndroidInitializationSettings('@mipmap/ic_launcher'),
      iOS: DarwinInitializationSettings(),
      macOS: DarwinInitializationSettings(),
      linux: LinuxInitializationSettings(defaultActionName: 'Open'),
    );
    await _plugin.initialize(settings);
    if (Platform.isAndroid) {
      await _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()?.requestNotificationsPermission();
    }
    _ready = true;
  }

  /// Replace all scheduled reminders with [items] (each: title, times ["08:00", ...], active).
  Future<void> schedule(List<Map<String, dynamic>> items, String channelName) async {
    if (!supported) return;
    await init();
    await _plugin.cancelAll();
    var id = 1;
    final details = NotificationDetails(
      android: AndroidNotificationDetails('tjm_reminders', channelName, importance: Importance.high, priority: Priority.high),
      iOS: const DarwinNotificationDetails(),
      macOS: const DarwinNotificationDetails(),
    );
    for (final r in items) {
      if (r['active'] == false || r['deleted'] == true) continue;
      for (final time in (r['times'] as List? ?? const [])) {
        final parts = time.toString().split(':');
        if (parts.length != 2) continue;
        final h = int.tryParse(parts[0]), m = int.tryParse(parts[1]);
        if (h == null || m == null) continue;
        final now = tz.TZDateTime.now(tz.local);
        var at = tz.TZDateTime(tz.local, now.year, now.month, now.day, h, m);
        if (at.isBefore(now)) at = at.add(const Duration(days: 1));
        await _plugin.zonedSchedule(
          id++,
          'TJ MEDICAL',
          r['title']?.toString() ?? '',
          at,
          details,
          androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
          uiLocalNotificationDateInterpretation: UILocalNotificationDateInterpretation.absoluteTime,
          matchDateTimeComponents: DateTimeComponents.time,
        );
      }
    }
  }

  Future<void> cancelAll() async {
    if (supported && _ready) await _plugin.cancelAll();
  }
}
