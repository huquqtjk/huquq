import '../app_services.dart';
import 'device_biometrics.dart';
import 'device_files.dart';
import 'encrypted_database.dart';
import 'local_notifications.dart';

AppServices deviceServices() => AppServices(
      database: EncryptedDatabaseOpener(),
      biometrics: DeviceBiometricService(),
      notifications: LocalNotificationService(),
      files: DeviceFileService(),
    );
