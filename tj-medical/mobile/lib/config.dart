/// Build-time configuration. Pass the server address when building, e.g.
///   flutter run --dart-define=API_BASE=https://tjmedical.example.tj
///   flutter build apk --release --dart-define=API_BASE=https://tjmedical.example.tj
class AppConfig {
  static const String apiBase = String.fromEnvironment('API_BASE', defaultValue: 'http://10.0.2.2:8080');
  static const String webBase = String.fromEnvironment('WEB_BASE', defaultValue: apiBase);
  static const Duration timeout = Duration(seconds: 20);
  static const String timeZone = 'Asia/Dushanbe';
}
