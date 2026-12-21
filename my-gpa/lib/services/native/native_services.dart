import '../app_services.dart';
import 'device_files.dart';
import 'device_lock.dart';
import 'encrypted_database.dart';
import 'local_notifications.dart';

AppServices deviceServices() => AppServices(
  database: EncryptedDatabaseOpener(),
  deviceLock: PhoneLockService(),
  notifications: LocalNotificationService(),
  files: DeviceFileService(),
);
