import 'dart:io';

import 'package:file_selector/file_selector.dart';
import 'package:flutter/services.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';
import 'package:printing/printing.dart';
import 'package:share_plus/share_plus.dart';

import '../file_service.dart';

class DeviceFileService implements FileService {
  static const MethodChannel _channel = MethodChannel('tj.huquq.mygpa/files');

  @override
  bool get canSaveDirectly => Platform.isAndroid;

  Future<String> _writeTemp(ExportFile file) async {
    final dir = Directory(p.join((await getTemporaryDirectory()).path, 'export'));
    if (await dir.exists()) await dir.delete(recursive: true);
    await dir.create(recursive: true);
    final path = p.join(dir.path, file.name);
    await File(path).writeAsBytes(file.bytes, flush: true);
    return path;
  }

  @override
  Future<bool> save(ExportFile file) async {
    final path = await _writeTemp(file);
    final saved = await _channel.invokeMethod<bool>('save', {
      'path': path,
      'name': file.name,
      'mime': file.mimeType,
    });
    return saved ?? false;
  }

  @override
  Future<void> share(ExportFile file, {Rect? origin}) async {
    final path = await _writeTemp(file);
    await Share.shareXFiles(
      [XFile(path, mimeType: file.mimeType, name: file.name)],
      subject: file.name,
      sharePositionOrigin: origin,
    );
  }

  @override
  Future<void> printPdf(ExportFile file) =>
      Printing.layoutPdf(onLayout: (_) async => file.bytes, name: file.name);

  @override
  Future<Uint8List?> pick() async {
    final file = await openFile(
      acceptedTypeGroups: const [
        XTypeGroup(
          label: 'MY GPA',
          mimeTypes: ['application/octet-stream', 'application/json', '*/*'],
          uniformTypeIdentifiers: ['public.data'],
        ),
      ],
    );
    return file?.readAsBytes();
  }
}
