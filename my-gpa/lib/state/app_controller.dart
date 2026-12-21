import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:sqflite_common/sqlite_api.dart';

import '../core/format.dart';
import '../core/l10n/l10n.dart';
import '../data/app_settings_repository.dart';
import '../data/auth_repository.dart';
import '../data/backup_codec.dart';
import '../data/backup_repository.dart';
import '../data/study_repository.dart';
import '../domain/models.dart';
import '../services/app_services.dart';
import '../services/biometric_service.dart';
import '../services/file_service.dart';
import '../services/notification_service.dart';
import '../services/password_hasher.dart';
import 'study_controller.dart';

enum AppStage { booting, failed, signedOut, signedIn }

/// Session, preferences and everything that is not a grade.
class AppController extends ChangeNotifier with WidgetsBindingObserver {
  AppController(this.services) : study = StudyController();

  final AppServices services;
  final StudyController study;

  Database? _db;
  late AppSettingsRepository _settings;
  late StudyRepository _studyRepository;
  late AuthRepository _auth;
  late BackupRepository _backups;

  AppStage _stage = AppStage.booting;
  bool _locked = false;
  UserAccount? _user;
  Locale _locale = L10n.tajik;
  ThemeMode _themeMode = ThemeMode.system;
  int _autoLockSeconds = 120;
  String? _lastUsername;
  bool _hasAccounts = false;
  bool _biometricsAvailable = false;
  bool _remindersOn = false;
  ReminderInterval _reminderInterval = ReminderInterval.weekly;
  DateTime? _lastBackupAt;
  DateTime? _hiddenAt;
  String? _reminderSignature;

  AppStage get stage => _stage;
  bool get locked => _locked;
  UserAccount? get user => _user;

  /// Never null, so that screens which fade out during sign-out stay valid.
  UserAccount get account => _user ?? const UserAccount(id: -1, username: '');
  Locale get locale => _locale;
  L10n get l10n => L10n(_locale);
  ThemeMode get themeMode => _themeMode;

  /// Seconds in the background before the app locks; -1 means never.
  int get autoLockSeconds => _autoLockSeconds;
  String? get lastUsername => _lastUsername;
  bool get hasAccounts => _hasAccounts;
  bool get biometricsAvailable => _biometricsAvailable;
  bool get remindersOn => _remindersOn;
  bool get remindersSupported => services.notifications.isSupported;
  bool get isEncrypted => services.database.isEncrypted;
  ReminderInterval get reminderInterval => _reminderInterval;
  DateTime? get lastBackupAt => _lastBackupAt;

  // --- start ---------------------------------------------------------------

  Future<void> boot() async {
    WidgetsBinding.instance.addObserver(this);
    study.addListener(_onStudyChanged);
    await _openDatabase();
  }

  Future<void> _openDatabase() async {
    _stage = AppStage.booting;
    notifyListeners();
    try {
      final db = await services.database.open();
      _db = db;
      _settings = AppSettingsRepository(db);
      _studyRepository = StudyRepository(db, clock: services.clock);
      _auth = AuthRepository(
        db,
        _studyRepository,
        _settings,
        hasher: PasswordHasher(kdf: services.passwordKdf),
        clock: services.clock,
      );
      _backups = BackupRepository(db, _studyRepository, clock: services.clock);

      final values = await _settings.all();
      _locale = values['language'] == 'ru' ? L10n.russian : L10n.tajik;
      _themeMode = ThemeMode.values.firstWhere(
        (m) => m.name == values['theme'],
        orElse: () => ThemeMode.system,
      );
      _autoLockSeconds = int.tryParse(values['autoLock'] ?? '') ?? 120;
      _lastUsername = values['lastUsername'];
      _hasAccounts = await _auth.hasAccounts();
      _biometricsAvailable = await services.biometrics.isAvailable();
      _stage = AppStage.signedOut;
    } catch (error, stack) {
      FlutterError.reportError(
        FlutterErrorDetails(exception: error, stack: stack, library: 'database'),
      );
      _stage = AppStage.failed;
    }
    notifyListeners();
  }

  Future<void> retryBoot() => _openDatabase();

  /// Keeps the unreadable file and starts with a new database.
  Future<void> startFresh() async {
    await services.database.setAside();
    await _openDatabase();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    study.removeListener(_onStudyChanged);
    // The last changes are written before the database closes.
    final db = _db;
    if (db != null) unawaited(study.flush().then((_) => db.close()));
    study.dispose();
    super.dispose();
  }

  // --- session -------------------------------------------------------------

  Future<void> register(String username, String password) async {
    final user = await _auth.register(username, password, recordTitle: l10n('records.firstTitle'));
    await _enter(user);
  }

  Future<void> signIn(String username, String password) async =>
      _enter(await _auth.signIn(username, password));

  /// The account that may open with biometrics on the sign-in screen.
  Future<UserAccount?> biometricAccount() async {
    final name = _lastUsername;
    if (name == null || !_biometricsAvailable) return null;
    final account = await _auth.byUsername(name);
    return account != null && account.biometricEnabled ? account : null;
  }

  Future<bool> signInWithBiometrics() async {
    final account = await biometricAccount();
    if (account == null || !await _askBiometrics()) return false;
    await _enter(account);
    return true;
  }

  Future<void> _enter(UserAccount user) async {
    final prefs = await _studyRepository.userSettings(user.id);
    _applyUserPrefs(prefs);
    await study.load(_studyRepository, user);
    _user = user;
    _hasAccounts = true;
    _lastUsername = user.username;
    _locked = false;
    _stage = AppStage.signedIn;
    await _settings.set('lastUsername', user.username);
    notifyListeners();
    await _backups.takeDailySnapshot(user.id);
    await _syncReminder();
  }

  void _applyUserPrefs(Map<String, String> prefs) {
    _remindersOn = prefs['reminders'] == '1';
    _reminderInterval = prefs['reminderInterval'] == 'daily'
        ? ReminderInterval.daily
        : ReminderInterval.weekly;
    final backup = int.tryParse(prefs['lastBackup'] ?? '');
    _lastBackupAt = backup == null ? null : DateTime.fromMillisecondsSinceEpoch(backup);
    _reminderSignature = null;
  }

  Future<void> signOut() async {
    await study.flush();
    if (_remindersOn) await _guardNotifications(services.notifications.cancelReminder);
    _user = null;
    _locked = false;
    _stage = AppStage.signedOut;
    notifyListeners();
    await study.clear();
  }

  Future<void> changePassword(String current, String next) =>
      _auth.changePassword(_user!.id, current, next);

  /// Throws [AuthException] when the password is wrong.
  Future<void> deleteAccount(String password) async {
    final id = _user!.id;
    if (!await _auth.verifyPassword(id, password)) {
      throw const AuthException(AuthProblem.wrongCredentials);
    }
    await signOut();
    await _auth.deleteAccount(id);
    _hasAccounts = await _auth.hasAccounts();
    _lastUsername = null;
    await _settings.set('lastUsername', '');
    notifyListeners();
  }

  Future<void> updateProfile({
    String? fullName,
    String? university,
    String? faculty,
    String? specialty,
  }) async {
    final next = _user!.copyWith(
      fullName: fullName,
      university: university,
      faculty: faculty,
      specialty: specialty,
    );
    await _auth.updateProfile(next);
    _user = next;
    notifyListeners();
  }

  // --- lock ----------------------------------------------------------------

  Future<bool> _askBiometrics() => services.biometrics.authenticate(
    BiometricTexts(
      title: l10n('app.name'),
      reason: l10n('lock.reason'),
      cancel: l10n('common.cancel'),
      lockedOut: l10n('lock.lockedOut'),
    ),
  );

  /// Turns biometric entry on (after a successful check) or off.
  Future<bool> setBiometrics(bool on) async {
    if (on && !await _askBiometrics()) return false;
    final next = _user!.copyWith(biometricEnabled: on);
    await _auth.updateProfile(next);
    _user = next;
    notifyListeners();
    return true;
  }

  Future<bool> unlockWithBiometrics() async {
    if (_user?.biometricEnabled != true || !await _askBiometrics()) return false;
    _unlock();
    return true;
  }

  Future<bool> unlockWithPassword(String password) async {
    if (!await _auth.verifyPassword(_user!.id, password)) return false;
    _unlock();
    return true;
  }

  void _unlock() {
    _locked = false;
    _hiddenAt = null;
    notifyListeners();
  }

  void lockNow() {
    if (_stage != AppStage.signedIn || _locked) return;
    _locked = true;
    notifyListeners();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.paused) {
      _hiddenAt = services.clock();
    } else if (state == AppLifecycleState.resumed) {
      final since = _hiddenAt;
      _hiddenAt = null;
      if (since == null || _autoLockSeconds < 0) return;
      if (services.clock().difference(since).inSeconds >= _autoLockSeconds) lockNow();
    }
  }

  // --- preferences ---------------------------------------------------------

  Future<void> setLocale(Locale locale) async {
    _locale = locale;
    notifyListeners();
    await _settings.set('language', locale.languageCode);
    await _syncReminder();
  }

  Future<void> setThemeMode(ThemeMode mode) async {
    _themeMode = mode;
    notifyListeners();
    await _settings.set('theme', mode.name);
  }

  Future<void> setAutoLock(int seconds) async {
    _autoLockSeconds = seconds;
    notifyListeners();
    await _settings.set('autoLock', '$seconds');
  }

  /// Returns false when the system did not allow notifications.
  Future<bool> setReminders(bool on) async {
    if (on && !await _guardNotifications(services.notifications.requestPermission)) return false;
    _remindersOn = on;
    notifyListeners();
    await _studyRepository.setUserSetting(_user!.id, 'reminders', on ? '1' : '0');
    if (!on) {
      _reminderSignature = null;
      await _guardNotifications(services.notifications.cancelReminder);
    }
    await _syncReminder();
    return true;
  }

  Future<void> setReminderInterval(ReminderInterval interval) async {
    _reminderInterval = interval;
    notifyListeners();
    await _studyRepository.setUserSetting(_user!.id, 'reminderInterval', interval.name);
    await _syncReminder();
  }

  void _onStudyChanged() => unawaited(_syncReminder());

  /// Keeps the scheduled reminder in step with the subjects that still need
  /// results. With nothing missing, no reminder is shown.
  Future<void> _syncReminder() async {
    if (_user == null || !_remindersOn || !study.isLoaded) return;
    final count = study.missing.length;
    final semester = study.currentSemester;
    final signature = '$count/$semester/${_locale.languageCode}/${_reminderInterval.name}';
    if (signature == _reminderSignature) return;
    _reminderSignature = signature;
    final text = l10n;
    await _guardNotifications(
      () => count == 0
          ? services.notifications.cancelReminder()
          : services.notifications.scheduleReminder(
              title: text('reminder.title'),
              body: text('reminder.body', [count, semester]),
              channelName: text('reminder.channel'),
              interval: _reminderInterval,
            ),
    );
  }

  /// A phone without notification support must not break saving grades.
  Future<bool> _guardNotifications(Future<Object?> Function() action) async {
    try {
      final result = await action();
      return result is bool ? result : true;
    } catch (error, stack) {
      FlutterError.reportError(
        FlutterErrorDetails(exception: error, stack: stack, library: 'notifications'),
      );
      return false;
    }
  }

  // --- backup --------------------------------------------------------------

  Future<ExportFile> createBackup(String password) async {
    await study.flush();
    final payload = await _backups.exportUser(_user!.id);
    final bytes = await BackupCodec(kdf: services.backupKdf).encode(payload, password);
    return ExportFile(
      name: 'MyGPA_${fileDate(services.clock())}.${BackupCodec.extension}',
      mimeType: ExportFile.binary,
      bytes: Uint8List.fromList(bytes),
    );
  }

  Future<void> markBackupDone() async {
    final now = services.clock();
    _lastBackupAt = now;
    notifyListeners();
    await _studyRepository.setUserSetting(_user!.id, 'lastBackup', '${now.millisecondsSinceEpoch}');
  }

  Future<Map<String, Object?>> readBackup(List<int> bytes, String password) =>
      BackupCodec(kdf: services.backupKdf).decode(bytes, password);

  BackupPreview previewBackup(Map<String, Object?> payload) => _backups.preview(payload);

  Future<void> restoreBackup(Map<String, Object?> payload) async {
    await study.flush();
    await _backups.importUser(_user!.id, payload);
    await _reload();
  }

  Future<List<SnapshotInfo>> snapshots() => _backups.snapshots(_user!.id);

  Future<void> restoreSnapshot(int id) async {
    await study.flush();
    await _backups.restoreSnapshot(_user!.id, id);
    await _reload();
  }

  Future<void> _reload() async {
    final user = (await _auth.byId(_user!.id))!;
    _applyUserPrefs(await _studyRepository.userSettings(user.id));
    _user = user;
    await study.load(_studyRepository, user);
    notifyListeners();
  }
}
