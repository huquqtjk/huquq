import 'package:sqflite_common/sqlite_api.dart';

/// Settings that are needed before anyone signs in (language, theme, ...).
class AppSettingsRepository {
  AppSettingsRepository(this.db);

  final Database db;

  Future<Map<String, String>> all() async {
    final rows = await db.query('app_settings');
    return {for (final r in rows) r['key']! as String: r['value']! as String};
  }

  Future<void> set(String key, String value) => db.insert(
        'app_settings',
        {'key': key, 'value': value},
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
}
