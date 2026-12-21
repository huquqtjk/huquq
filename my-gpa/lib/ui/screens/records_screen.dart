import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/models.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import 'auth_screen.dart';

/// Study records: start again without losing the earlier results.
class RecordsScreen extends StatelessWidget {
  const RecordsScreen({super.key});

  Future<void> _create(BuildContext context) async {
    final study = context.readStudy;
    final title = await showFormSheet<String>(
      context,
      (context) => _TitleForm(
        title: context.t('records.new'),
        text: context.t('records.newText'),
        initial: context.t('records.nextTitle', [study.records.length + 1]),
        button: context.t('records.start'),
      ),
    );
    if (title == null) return;
    await study.startNewRecord(title);
    if (context.mounted) showMessage(context, context.t('records.started', [title]));
  }

  Future<void> _rename(BuildContext context, StudyRecord r) async {
    final study = context.readStudy;
    final title = await showFormSheet<String>(
      context,
      (context) => _TitleForm(
        title: context.t('records.rename'),
        initial: r.title,
        button: context.t('common.save'),
      ),
    );
    if (title != null) study.renameRecord(r.id, title);
  }

  Future<void> _delete(BuildContext context, StudyRecord r) async {
    final study = context.readStudy;
    final yes = await confirm(
      context,
      title: context.t('records.deleteTitle', [r.title]),
      text: context.t('records.deleteText'),
      yes: context.t('common.delete'),
      destructive: true,
    );
    if (yes) await study.deleteRecord(r.id);
  }

  @override
  Widget build(BuildContext context) {
    final study = context.study;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('records.title'))),
      body: PageList(
        children: [
          Text(context.t('records.about'), style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 14),
          PanelGroup(
            children: [
              for (final r in study.records)
                ListTile(
                  leading: Icon(
                    r.id == study.record.id ? Icons.folder_open : Icons.folder_outlined,
                    color: r.id == study.record.id ? context.colors.teal : null,
                  ),
                  title: Text(r.title),
                  subtitle: Text(
                    r.id == study.record.id
                        ? context.t('records.active', [formatDate(r.createdAt)])
                        : context.t('records.archived', [formatDate(r.createdAt)]),
                  ),
                  onTap: r.id == study.record.id
                      ? null
                      : () async {
                          await study.openRecord(r.id);
                          if (context.mounted) {
                            showMessage(context, context.t('records.opened', [r.title]));
                          }
                        },
                  trailing: PopupMenuButton<String>(
                    onSelected: (v) => v == 'rename' ? _rename(context, r) : _delete(context, r),
                    itemBuilder: (context) => [
                      PopupMenuItem(value: 'rename', child: Text(context.t('records.rename'))),
                      if (r.id != study.record.id)
                        PopupMenuItem(value: 'delete', child: Text(context.t('common.delete'))),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            onPressed: () => _create(context),
            icon: const Icon(Icons.add),
            label: Text(context.t('records.new')),
          ),
        ],
      ),
    );
  }
}

class _TitleForm extends StatefulWidget {
  const _TitleForm({
    required this.title,
    required this.initial,
    required this.button,
    this.text,
  });

  final String title;
  final String? text;
  final String initial;
  final String button;

  @override
  State<_TitleForm> createState() => _TitleFormState();
}

class _TitleFormState extends State<_TitleForm> {
  late final _controller = TextEditingController(text: widget.initial);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _submit() {
    final value = _controller.text.trim();
    if (value.isNotEmpty) Navigator.pop(context, value);
  }

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(widget.title, style: Theme.of(context).textTheme.headlineSmall),
          if (widget.text != null) ...[const SizedBox(height: 8), Text(widget.text!)],
          const SizedBox(height: 16),
          TextField(
            controller: _controller,
            autofocus: true,
            inputFormatters: [LengthLimitingTextInputFormatter(60)],
            decoration: InputDecoration(labelText: context.t('records.name')),
            onSubmitted: (_) => _submit(),
          ),
          const SizedBox(height: 16),
          FilledButton(onPressed: _submit, child: Text(widget.button)),
        ],
      );
}
