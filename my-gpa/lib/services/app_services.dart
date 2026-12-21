import 'database_opener.dart';
import 'device_lock_service.dart';
import 'file_service.dart';
import 'key_derivation.dart';
import 'notification_service.dart';

/// Everything the app needs from the device, in one place. Tests pass fakes;
/// `deviceServices()` gives the real ones for Android, iOS or the web.
class AppServices {
  const AppServices({
    required this.database,
    required this.deviceLock,
    required this.notifications,
    required this.files,
    this.backupIterations = kBackupIterations,
    this.clock = DateTime.now,
  });

  final DatabaseOpener database;
  final DeviceLockService deviceLock;
  final NotificationService notifications;
  final FileService files;

  /// Cost of the key that protects a backup file.
  final int backupIterations;
  final DateTime Function() clock;
}
