class DeviceLockTexts {
  const DeviceLockTexts({
    required this.title,
    required this.reason,
    required this.cancel,
    required this.lockedOut,
  });

  final String title;
  final String reason;
  final String cancel;
  final String lockedOut;
}

/// The screen lock of the phone itself: Face ID, Touch ID, a fingerprint, or
/// the phone's own code. The app has no password.
abstract class DeviceLockService {
  /// False when the phone has no screen lock, and in a browser.
  Future<bool> isAvailable();
  Future<bool> authenticate(DeviceLockTexts texts);
}
