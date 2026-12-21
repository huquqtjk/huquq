import 'package:flutter/services.dart';
import 'package:local_auth/local_auth.dart';
import 'package:local_auth_android/local_auth_android.dart';
import 'package:local_auth_darwin/local_auth_darwin.dart';

import '../device_lock_service.dart';

class PhoneLockService implements DeviceLockService {
  final LocalAuthentication _auth = LocalAuthentication();

  @override
  Future<bool> isAvailable() async {
    try {
      return await _auth.isDeviceSupported();
    } on PlatformException {
      return false;
    }
  }

  @override
  Future<bool> authenticate(DeviceLockTexts texts) async {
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
        // The phone's own code is the fallback when a face or finger fails.
        options: const AuthenticationOptions(biometricOnly: false, stickyAuth: true),
      );
    } on PlatformException {
      return false;
    }
  }
}
