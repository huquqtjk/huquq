class BiometricTexts {
  const BiometricTexts({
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

abstract class BiometricService {
  Future<bool> isAvailable();
  Future<bool> authenticate(BiometricTexts texts);
}
