import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../services/notification_service.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import 'dashboard_screen.dart';
import 'subject_screen.dart';

/// Subjects without results, and the reminder that points at them.
class NotificationsScreen extends StatelessWidget {
  const NotificationsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.app;
    final study = context.study;
    final missing = study.missing;
    final semesters = {for (final r in missing) r.subject.semester};
    return Scaffold(
      appBar: AppBar(title: Text(context.t('notify.title'))),
      body: PageList(
        children: [
          if (!app.remindersSupported)
            Text(context.t('notify.web'), style: Theme.of(context).textTheme.bodySmall)
          else
            PanelGroup(
              children: [
                SwitchListTile(
                  title: Text(context.t('notify.switch')),
                  subtitle: Text(context.t('notify.about')),
                  value: app.remindersOn,
                  onChanged: (on) async {
                    final ok = await context.readApp.setReminders(on);
                    if (!ok && context.mounted) {
                      showMessage(context, context.t('notify.denied'));
                    }
                  },
                ),
                if (app.remindersOn)
                  Padding(
                    padding: const EdgeInsets.all(16),
                    child: SizedBox(
                      width: double.infinity,
                      child: SegmentedButton<ReminderInterval>(
                        showSelectedIcon: false,
                        segments: [
                          ButtonSegment(
                            value: ReminderInterval.daily,
                            label: Text(context.t('notify.daily')),
                          ),
                          ButtonSegment(
                            value: ReminderInterval.weekly,
                            label: Text(context.t('notify.weekly')),
                          ),
                        ],
                        selected: {app.reminderInterval},
                        onSelectionChanged: (v) => app.setReminderInterval(v.first),
                      ),
                    ),
                  ),
              ],
            ),
          if (missing.isEmpty) ...[
            const SizedBox(height: 14),
            EmptyNote(icon: Icons.task_alt, text: context.t('notify.none')),
          ],
          for (final n in semesters) ...[
            SectionHeader(context.t('semester.n', [n])),
            PanelGroup(
              children: [
                for (final r in missing.where((r) => r.subject.semester == n))
                  ListTile(
                    title: Text(subjectName(context, r.subject)),
                    subtitle: Text(missingText(context, study, r.subject)),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () =>
                        pushPage(context, SubjectScreen(semester: n, position: r.subject.position)),
                  ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
