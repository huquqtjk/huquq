import 'dart:convert';

import 'package:cryptography/cryptography.dart';

import '../services/password_hasher.dart';

enum BackupProblem { notABackup, newerVersion, wrongPassword, damaged }

class BackupException implements Exception {
  const BackupException(this.problem);

  final BackupProblem problem;

  @override
  String toString() => 'BackupException($problem)';
}

/// Encrypts a backup with a password (PBKDF2 + AES-256-GCM), so the file is
/// safe to send through a messenger or keep in a cloud drive.
class BackupCodec {
  const BackupCodec({this.kdf = Kdf.portable});

  static const String magic = 'MYGPA-BACKUP';
  static const int formatVersion = 1;
  static const String extension = 'mygpa';

  final Kdf kdf;

  Future<List<int>> encode(Map<String, Object?> payload, String password) async {
    final salt = randomBytes(16);
    final key = await deriveKey(password, salt, kdf);
    final cipher = AesGcm.with256bits();
    final box = await cipher.encrypt(
      utf8.encode(jsonEncode(payload)),
      secretKey: SecretKey(key),
      nonce: randomBytes(cipher.nonceLength),
    );
    return utf8.encode(
      jsonEncode({
        'magic': magic,
        'version': formatVersion,
        'kdf': {
          'name': kdf.kind.name,
          'm': kdf.memoryKiB,
          't': kdf.iterations,
          'p': kdf.parallelism,
          'salt': base64Encode(salt),
        },
        'cipher': 'aes-256-gcm',
        'nonce': base64Encode(box.nonce),
        'mac': base64Encode(box.mac.bytes),
        'data': base64Encode(box.cipherText),
      }),
    );
  }

  Future<Map<String, Object?>> decode(List<int> bytes, String password) async {
    final Map<String, Object?> envelope;
    try {
      envelope = Map<String, Object?>.from(jsonDecode(utf8.decode(bytes)) as Map);
    } catch (_) {
      throw const BackupException(BackupProblem.notABackup);
    }
    if (envelope['magic'] != magic) throw const BackupException(BackupProblem.notABackup);
    final version = envelope['version'];
    if (version is! int || version > formatVersion) {
      throw const BackupException(BackupProblem.newerVersion);
    }
    final List<int> key;
    final SecretBox box;
    try {
      final header = Map<String, Object?>.from(envelope['kdf']! as Map);
      final used = switch (header['name']) {
        'argon2id' => Kdf.argon2id(
          memoryKiB: header['m']! as int,
          iterations: header['t']! as int,
          parallelism: header['p']! as int,
        ),
        'pbkdf2' => Kdf.pbkdf2(iterations: header['t']! as int),
        _ => throw const BackupException(BackupProblem.damaged),
      };
      if (!used.isReasonable) throw const BackupException(BackupProblem.damaged);
      box = SecretBox(
        base64Decode(envelope['data']! as String),
        nonce: base64Decode(envelope['nonce']! as String),
        mac: Mac(base64Decode(envelope['mac']! as String)),
      );
      key = await deriveKey(password, base64Decode(header['salt']! as String), used);
    } on BackupException {
      rethrow;
    } catch (_) {
      throw const BackupException(BackupProblem.damaged);
    }
    final List<int> plain;
    try {
      plain = await AesGcm.with256bits().decrypt(box, secretKey: SecretKey(key));
    } on SecretBoxAuthenticationError {
      throw const BackupException(BackupProblem.wrongPassword);
    }
    try {
      return Map<String, Object?>.from(jsonDecode(utf8.decode(plain)) as Map);
    } catch (_) {
      throw const BackupException(BackupProblem.damaged);
    }
  }
}
