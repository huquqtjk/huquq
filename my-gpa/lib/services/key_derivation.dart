import 'dart:convert';
import 'dart:math';

import 'package:cryptography/cryptography.dart';
import 'package:flutter/foundation.dart';

/// PBKDF2-HMAC-SHA256 rounds for backup files (the OWASP recommendation).
/// Every platform can compute it, so a backup made on Android opens on an
/// iPhone and vice versa.
const int kBackupIterations = 600000;

List<int> randomBytes(int length) {
  final random = Random.secure();
  return List<int>.generate(length, (_) => random.nextInt(256));
}

typedef _Job = ({String password, List<int> salt, int iterations});

Future<List<int>> _derive(_Job job) async {
  final key = await Pbkdf2(
    macAlgorithm: Hmac.sha256(),
    iterations: job.iterations,
    bits: 256,
  ).deriveKey(secretKey: SecretKey(utf8.encode(job.password)), nonce: job.salt);
  return key.extractBytes();
}

/// Derives 32 bytes from a password. On phones this runs on a background
/// isolate, so that the interface stays smooth.
Future<List<int>> deriveKey(String password, List<int> salt, int iterations) =>
    compute(_derive, (password: password, salt: salt, iterations: iterations));
