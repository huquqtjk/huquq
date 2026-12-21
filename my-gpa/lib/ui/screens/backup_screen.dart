import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../data/auth_repository.dart';
import '../../data/backup_codec.dart';
import '../../data/backup_repository.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import '../widgets/export.dart';
import '../widgets/fields.dart';
import 'auth_screen.dart';

/// Backup file, restore, and automatic restore points.
class BackupScreen extends StatefulWidget {
  const BackupScreen({super.key});

  @override
  State<BackupScreen> createState() => _BackupScreenState();
}

class _BackupScreenState extends State<BackupScreen> {
  List<SnapshotInfo>? _snapshots;
  bool _busy = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_snapshots == null) _refresh();
  }

  Future<void> _refresh() async {
    final list = await context.readApp.snapshots();
    if (mounted) setState(() => _snapshots = list);
  }

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _create() => _run(() async {
        final app = context.readApp;
        final password = await showFormSheet<String>(
          context,
          (context) => const _PasswordForm(creating: true),
        );
        if (password == null) return;
        final file = await app.createBackup(password);
        if (!mounted) return;
        if (await offerExport(context, file)) await app.markBackupDone();
      });

  static String _problemKey(BackupProblem p) => switch (p) {
        BackupProblem.notABackup => 'backup.notABackup',
        BackupProblem.newerVersion => 'backup.newerVersion',
        BackupProblem.wrongPassword => 'backup.wrongPassword',
        BackupProblem.damaged => 'backup.damaged',
      };

  Future<void> _restore() => _run(() async {
        final app = context.readApp;
        final List<int>? bytes;
        try {
          bytes = await app.services.files.pick();
        } catch (_) {
          if (mounted) showMessage(context, context.t('backup.cannotOpen'));
          return;
        }
        if (bytes == null || !mounted) return;
        final password = await showFormSheet<String>(
          context,
          (context) => const _PasswordForm(creating: false),
        );
        if (password == null) return;
        try {
          final payload = await app.readBackup(bytes, password);
          final preview = app.previewBackup(payload);
          if (!mounted) return;
          final yes = await confirm(
            context,
            title: context.t('backup.confirmTitle'),
            text: context.t('backup.confirmText', [
              preview.owner,
              preview.exportedAt == null ? '–' : formatDateTime(preview.exportedAt!),
              preview.filledSubjects,
            ]),
            yes: context.t('backup.restore'),
          );
          if (!yes) return;
          await app.restoreBackup(payload);
          if (!mounted) return;
          showMessage(context, context.t('backup.restored'));
          await _refresh();
        } on BackupException catch (e) {
          if (mounted) showMessage(context, context.t(_problemKey(e.problem)));
        }
      });

  Future<void> _restoreSnapshot(SnapshotInfo s) => _run(() async {
        final app = context.readApp;
        final yes = await confirm(
          context,
          title: context.t('backup.confirmTitle'),
          text: context.t('backup.snapshotText', [formatDateTime(s.createdAt)]),
          yes: context.t('backup.restore'),
        );
        if (!yes) return;
        await app.restoreSnapshot(s.id);
        if (!mounted) return;
        showMessage(context, context.t('backup.restored'));
        await _refresh();
      });

  @override
  Widget build(BuildContext context) {
    final app = context.app;
    final text = Theme.of(context).textTheme;
    final snapshots = _snapshots ?? const <SnapshotInfo>[];
    return Scaffold(
      appBar: AppBar(title: Text(context.t('backup.title'))),
      body: PageList(
        children: [
          Panel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(context.t('backup.fileTitle'), style: text.titleMedium),
                const SizedBox(height: 4),
                Text(context.t('backup.fileText'), style: text.bodySmall),
                const SizedBox(height: 4),
                Text(
                  app.lastBackupAt == null
                      ? context.t('backup.never')
                      : context.t('backup.last', [formatDateTime(app.lastBackupAt!)]),
                  style: text.labelMedium,
                ),
                const SizedBox(height: 14),
                FilledButton.icon(
                  onPressed: _busy ? null : _create,
                  icon: const Icon(Icons.save_alt),
                  label: Text(context.t('backup.create')),
                ),
                const SizedBox(height: 10),
                OutlinedButton.icon(
                  onPressed: _busy ? null : _restore,
                  icon: const Icon(Icons.settings_backup_restore),
                  label: Text(context.t('backup.restoreFile')),
                ),
                if (_busy)
                  const Padding(
                    padding: EdgeInsets.only(top: 14),
                    child: LinearProgressIndicator(),
                  ),
              ],
            ),
          ),
          SectionHeader(context.t('backup.transfer')),
          Panel(child: Text(context.t('backup.transferText'))),
          SectionHeader(context.t('backup.points'), note: context.t('backup.pointsNote')),
          if (snapshots.isEmpty)
            EmptyNote(icon: Icons.history, text: context.t('backup.noPoints'))
          else
            PanelGroup(
              children: [
                for (final s in snapshots)
                  ListTile(
                    title: Text(formatDateTime(s.createdAt)),
                    subtitle: Text(
                      context.t(s.reason == 'daily' ? 'backup.daily' : 'backup.beforeRestore'),
                    ),
                    trailing: TextButton(
                      onPressed: _busy ? null : () => _restoreSnapshot(s),
                      child: Text(context.t('backup.restore')),
                    ),
                  ),
              ],
            ),
        ],
      ),
    );
  }
}

class _PasswordForm extends StatefulWidget {
  const _PasswordForm({required this.creating});

  final bool creating;

  @override
  State<_PasswordForm> createState() => _PasswordFormState();
}

class _PasswordFormState extends State<_PasswordForm> {
  final _password = TextEditingController();
  final _repeat = TextEditingController();
  String? _error, _repeatError;

  @override
  void dispose() {
    _password.dispose();
    _repeat.dispose();
    super.dispose();
  }

  void _submit() {
    setState(() {
      _error = _repeatError = null;
      if (widget.creating) {
        if (_password.text.length < AuthRepository.minPassword) {
          _error = context.t('auth.passwordShort', [AuthRepository.minPassword]);
        } else if (_password.text != _repeat.text) {
          _repeatError = context.t('auth.mismatch');
        }
      }
    });
    if (_error == null && _repeatError == null) Navigator.pop(context, _password.text);
  }

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            context.t(widget.creating ? 'backup.newPassword' : 'backup.askPassword'),
            style: Theme.of(context).textTheme.headlineSmall,
          ),
          const SizedBox(height: 8),
          Text(context.t(widget.creating ? 'backup.newPasswordText' : 'backup.askPasswordText')),
          const SizedBox(height: 16),
          PasswordField(
            controller: _password,
            label: context.t('backup.password'),
            error: _error,
            isNew: widget.creating,
            autofocus: true,
            action: widget.creating ? TextInputAction.next : TextInputAction.done,
            onSubmitted: widget.creating ? null : _submit,
          ),
          if (widget.creating) ...[
            const SizedBox(height: 12),
            PasswordField(
              controller: _repeat,
              label: context.t('auth.repeat'),
              error: _repeatError,
              isNew: true,
              action: TextInputAction.done,
              onSubmitted: _submit,
            ),
          ],
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _submit,
            child: Text(context.t(widget.creating ? 'backup.create' : 'common.continue')),
          ),
        ],
      );
}
