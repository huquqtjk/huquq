import 'biometric_service.dart';
import 'database_opener.dart';
import 'file_service.dart';
import 'notification_service.dart';
import 'password_hasher.dart';

/// Everything the app needs from the device, in one place. Tests pass fakes;
/// `deviceServices()` gives the real ones for Android, iOS or the web.
class AppServices {
  const AppServices({
    required this.database,
    required this.biometrics,
    required this.notifications,
    required this.files,
    this.passwordKdf = Kdf.standard,
    this.backupKdf = Kdf.portable,
    this.clock = DateTime.now,
  });

  final DatabaseOpener database;
  final BiometricService biometrics;
  final NotificationService notifications;
  final FileService files;

  /// Protects account passwords on this device.
  final Kdf passwordKdf;

  /// Protects backup files, which must open on every platform.
  final Kdf backupKdf;
  final DateTime Function() clock;
}
