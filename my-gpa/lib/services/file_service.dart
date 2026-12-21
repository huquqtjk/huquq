import 'dart:typed_data';
import 'dart:ui' show Rect;

/// A finished document that can be saved, shared or printed.
class ExportFile {
  const ExportFile({required this.name, required this.mimeType, required this.bytes});

  static const String pdf = 'application/pdf';
  static const String xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  static const String binary = 'application/octet-stream';

  final String name;
  final String mimeType;
  final Uint8List bytes;
}

abstract class FileService {
  /// Whether [save] opens a "save to" dialog of its own (Android). On iOS the
  /// share sheet already contains "Save to Files".
  bool get canSaveDirectly;

  /// Returns false when the student closed the dialog.
  Future<bool> save(ExportFile file);
  Future<void> share(ExportFile file, {Rect? origin});
  Future<void> printPdf(ExportFile file);

  /// Lets the student choose a file. Null when nothing was chosen.
  Future<Uint8List?> pick();
}
