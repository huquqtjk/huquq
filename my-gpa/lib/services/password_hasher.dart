import 'dart:convert';
import 'dart:math';

import 'package:cryptography/cryptography.dart';
import 'package:flutter/foundation.dart';

enum KdfKind { argon2id, pbkdf2 }

/// A password-based key derivation function with its cost.
class Kdf {
  const Kdf.argon2id({required this.memoryKiB, required this.iterations, this.parallelism = 1})
      : kind = KdfKind.argon2id;

  const Kdf.pbkdf2({required this.iterations})
      : kind = KdfKind.pbkdf2,
        memoryKiB = 0,
        parallelism = 1;

  /// Argon2id with the OWASP minimum cost: 19 MiB, 2 passes.
  static const Kdf standard = Kdf.argon2id(memoryKiB: 19456, iterations: 2);

  /// PBKDF2-HMAC-SHA256 with the OWASP cost. Every platform can compute it,
  /// so a backup made on a phone opens in the web version and vice versa.
  static const Kdf portable = Kdf.pbkdf2(iterations: 600000);

  final KdfKind kind;
  final int memoryKiB;
  final int iterations;
  final int parallelism;

  /// Limits for costs read from a file, so that a forged one cannot exhaust
  /// the phone.
  bool get isReasonable =>
      iterations > 0 &&
      memoryKiB <= 262144 &&
      parallelism >= 1 &&
      parallelism <= 8 &&
      iterations <= (kind == KdfKind.argon2id ? 16 : 5000000);
}

List<int> randomBytes(int length) {
  final random = Random.secure();
  return List<int>.generate(length, (_) => random.nextInt(256));
}

typedef _Job = ({String password, List<int> salt, KdfKind kind, int m, int t, int p});

Future<List<int>> _derive(_Job job) async {
  final secret = SecretKey(utf8.encode(job.password));
  final key = switch (job.kind) {
    KdfKind.argon2id => await Argon2id(
        memory: job.m,
        iterations: job.t,
        parallelism: job.p,
        hashLength: 32,
      ).deriveKey(secretKey: secret, nonce: job.salt),
    KdfKind.pbkdf2 => await Pbkdf2(
        macAlgorithm: Hmac.sha256(),
        iterations: job.t,
        bits: 256,
      ).deriveKey(secretKey: secret, nonce: job.salt),
  };
  return key.extractBytes();
}

/// Derives 32 bytes from a password. On phones this runs on a background
/// isolate, so that the interface stays smooth.
Future<List<int>> deriveKey(String password, List<int> salt, Kdf kdf) => compute(
      _derive,
      (
        password: password,
        salt: salt,
        kind: kdf.kind,
        m: kdf.memoryKiB,
        t: kdf.iterations,
        p: kdf.parallelism,
      ),
    );

/// Stores passwords as `kind$m$t$p$salt$hash`. The password itself is never
/// written anywhere.
class PasswordHasher {
  const PasswordHasher({this.kdf = Kdf.standard});

  final Kdf kdf;

  Future<String> hash(String password) async {
    final salt = randomBytes(16);
    final hash = await deriveKey(password, salt, kdf);
    return [
      kdf.kind.name,
      kdf.memoryKiB,
      kdf.iterations,
      kdf.parallelism,
      base64Encode(salt),
      base64Encode(hash),
    ].join(r'$');
  }

  Future<bool> verify(String password, String stored) async {
    final parts = stored.split(r'$');
    if (parts.length != 6) return false;
    final kind = KdfKind.values.asNameMap()[parts[0]];
    if (kind == null) return false;
    final actual = await deriveKey(
      password,
      base64Decode(parts[4]),
      kind == KdfKind.argon2id
          ? Kdf.argon2id(
              memoryKiB: int.parse(parts[1]),
              iterations: int.parse(parts[2]),
              parallelism: int.parse(parts[3]),
            )
          : Kdf.pbkdf2(iterations: int.parse(parts[2])),
    );
    return _constantTimeEquals(actual, base64Decode(parts[5]));
  }

  static bool _constantTimeEquals(List<int> a, List<int> b) {
    if (a.length != b.length) return false;
    var diff = 0;
    for (var i = 0; i < a.length; i++) {
      diff |= a[i] ^ b[i];
    }
    return diff == 0;
  }
}
