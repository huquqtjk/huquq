import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';

import '../notification_service.dart';

/// Reminders are scheduled on the phone itself and need no internet.
class LocalNotificationService implements NotificationService {
  static const int _reminderId = 1001;

  final FlutterLocalNotificationsPlugin _plugin = FlutterLocalNotificationsPlugin();
  bool _ready = false;

  @override
  bool get isSupported => true;

  Future<void> _init() async {
    if (_ready) return;
    await _plugin.initialize(
      const InitializationSettings(
        android: AndroidInitializationSettings('ic_stat_mygpa'),
        iOS: DarwinInitializationSettings(
          requestAlertPermission: false,
          requestBadgePermission: false,
          requestSoundPermission: false,
        ),
      ),
    );
    _ready = true;
  }

  @override
  Future<bool> requestPermission() async {
    await _init();
    if (defaultTargetPlatform == TargetPlatform.iOS) {
      return await _plugin
              .resolvePlatformSpecificImplementation<IOSFlutterLocalNotificationsPlugin>()
              ?.requestPermissions(alert: true, badge: true, sound: true) ??
          false;
    }
    return await _plugin
            .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
            ?.requestNotificationsPermission() ??
        false;
  }

  @override
  Future<void> scheduleReminder({
    required String title,
    required String body,
    required String channelName,
    required ReminderInterval interval,
  }) async {
    await _init();
    await _plugin.cancel(_reminderId);
    await _plugin.periodicallyShow(
      _reminderId,
      title,
      body,
      interval == ReminderInterval.daily ? RepeatInterval.daily : RepeatInterval.weekly,
      NotificationDetails(
        android: AndroidNotificationDetails(
          'missing_results',
          channelName,
          styleInformation: BigTextStyleInformation(body),
        ),
        iOS: const DarwinNotificationDetails(),
      ),
      androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
    );
  }

  @override
  Future<void> cancelReminder() async {
    await _init();
    await _plugin.cancel(_reminderId);
  }
}
