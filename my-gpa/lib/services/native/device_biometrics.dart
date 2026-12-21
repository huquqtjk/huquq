import 'package:flutter/services.dart';
import 'package:local_auth/local_auth.dart';
import 'package:local_auth_android/local_auth_android.dart';
import 'package:local_auth_darwin/local_auth_darwin.dart';

import '../biometric_service.dart';

/// Face ID, Touch ID, or the Android fingerprint / face prompt.
class DeviceBiometricService implements BiometricService {
  final LocalAuthentication _auth = LocalAuthentication();

  @override
  Future<bool> isAvailable() async {
    try {
      if (!await _auth.isDeviceSupported() || !await _auth.canCheckBiometrics) return false;
      return (await _auth.getAvailableBiometrics()).isNotEmpty;
    } on PlatformException {
      return false;
    }
  }

  @override
  Future<bool> authenticate(BiometricTexts texts) async {
    try {
      return await _auth.authenticate(
        localizedReason: texts.reason,
        authMessages: [
          AndroidAuthMessages(
            signInTitle: texts.title,
            biometricHint: '',
            cancelButton: texts.cancel,
          ),
          IOSAuthMessages(cancelButton: texts.cancel, lockOut: texts.lockedOut),
        ],
        options: const AuthenticationOptions(biometricOnly: true, stickyAuth: true),
      );
    } on PlatformException {
      return false;
    }
  }
}
