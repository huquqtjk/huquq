enum ReminderInterval { daily, weekly }

abstract class NotificationService {
  /// False in the web version: a closed web page cannot remind anyone.
  bool get isSupported;

  /// Asks the system for permission. False means the student declined.
  Future<bool> requestPermission();

  Future<void> scheduleReminder({
    required String title,
    required String body,
    required String channelName,
    required ReminderInterval interval,
  });

  Future<void> cancelReminder();
}
