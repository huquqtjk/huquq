import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../services/file_service.dart';
import '../../state/scopes.dart';
import 'common.dart';

/// Lets the student save a file on the phone or send it with another app.
/// Returns true when the file was saved or handed over.
Future<bool> offerExport(BuildContext context, ExportFile file) async {
  final files = context.readApp.services.files;
  var save = false;
  if (files.canSaveDirectly) {
    final choice = await showModalBottomSheet<bool>(
      context: context,
      builder: (context) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Text(file.name, style: Theme.of(context).textTheme.titleMedium),
            ),
            const SizedBox(height: 8),
            ListTile(
              leading: const Icon(Icons.download_outlined),
              title: Text(context.t('export.save')),
              subtitle: Text(context.t('export.saveAbout')),
              onTap: () => Navigator.pop(context, true),
            ),
            ListTile(
              leading: const Icon(Icons.share_outlined),
              title: Text(context.t('export.share')),
              subtitle: Text(context.t('export.shareAbout')),
              onTap: () => Navigator.pop(context, false),
            ),
            const SizedBox(height: 8),
          ],
        ),
      ),
    );
    if (choice == null || !context.mounted) return false;
    save = choice;
  }
  try {
    if (save) {
      final done = await files.save(file);
      if (done && context.mounted) showMessage(context, context.t('export.saved', [file.name]));
      return done;
    }
    // iPads place the share sheet next to this rectangle.
    final box = context.findRenderObject() as RenderBox?;
    final origin = box == null || !box.hasSize
        ? null
        : Rect.fromCenter(
            center: box.localToGlobal(box.size.center(Offset.zero)),
            width: 1,
            height: 1,
          );
    await files.share(file, origin: origin);
    return true;
  } catch (_) {
    if (context.mounted) showMessage(context, context.t('export.failed'));
    return false;
  }
}
