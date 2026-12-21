import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../domain/models.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import 'about_screen.dart';
import 'backup_screen.dart';
import 'grading_screen.dart';
import 'notifications_screen.dart';
import 'profile_screen.dart';
import 'records_screen.dart';
import 'security_screen.dart';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.app;
    final study = context.study;
    final scheme = study.scheme;

    Widget item(IconData icon, String title, {String? subtitle, required VoidCallback onTap}) =>
        ListTile(
          leading: Icon(icon),
          title: Text(title),
          subtitle: subtitle == null ? null : Text(subtitle),
          trailing: const Icon(Icons.chevron_right),
          onTap: onTap,
        );

    return Scaffold(
      appBar: AppBar(title: Text(context.t('tab.settings'))),
      body: PageList(
        children: [
          PanelGroup(
            children: [
              item(
                Icons.person_outline,
                app.account.displayName,
                subtitle: context.t('profile.about'),
                onTap: () => pushPage(context, const ProfileScreen()),
              ),
              ListTile(
                leading: const Icon(Icons.flag_outlined),
                title: Text(context.t('settings.currentSemester')),
                trailing: DropdownButtonHideUnderline(
                  child: DropdownButton<int>(
                    key: const ValueKey('current-semester'),
                    value: study.currentSemester,
                    borderRadius: BorderRadius.circular(12),
                    items: [
                      for (var n = 1; n <= kSemesterCount; n++)
                        DropdownMenuItem(value: n, child: Text('$n')),
                    ],
                    onChanged: (n) => context.readStudy.setCurrentSemester(n!),
                  ),
                ),
              ),
              item(
                Icons.folder_copy_outlined,
                context.t('records.title'),
                subtitle: study.record.title,
                onTap: () => pushPage(context, const RecordsScreen()),
              ),
            ],
          ),
          SectionHeader(context.t('settings.calculation')),
          PanelGroup(
            children: [
              item(
                Icons.rule,
                context.t('grading.title'),
                subtitle: '${context.t('grading.weightsLine', [
                      formatScore(scheme.weightRating1),
                      formatScore(scheme.weightRating2),
                      formatScore(scheme.weightExam),
                    ])}${scheme.confirmed ? '' : '\n${context.t('formula.unconfirmedTitle')}'}',
                onTap: () => pushPage(context, const GradingScreen()),
              ),
            ],
          ),
          SectionHeader(context.t('settings.look')),
          Panel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(context.t('settings.language')),
                const SizedBox(height: 8),
                SegmentedButton<String>(
                  showSelectedIcon: false,
                  segments: const [
                    ButtonSegment(value: 'tg', label: Text('Тоҷикӣ')),
                    ButtonSegment(value: 'ru', label: Text('Русский')),
                  ],
                  selected: {app.locale.languageCode},
                  onSelectionChanged: (v) => app.setLocale(Locale(v.first)),
                ),
                const SizedBox(height: 18),
                Text(context.t('settings.theme')),
                const SizedBox(height: 8),
                SegmentedButton<ThemeMode>(
                  showSelectedIcon: false,
                  segments: [
                    ButtonSegment(
                      value: ThemeMode.system,
                      label: Text(context.t('theme.system'), maxLines: 1),
                    ),
                    ButtonSegment(
                      value: ThemeMode.light,
                      label: Text(context.t('theme.light'), maxLines: 1),
                    ),
                    ButtonSegment(
                      value: ThemeMode.dark,
                      label: Text(context.t('theme.dark'), maxLines: 1),
                    ),
                  ],
                  selected: {app.themeMode},
                  onSelectionChanged: (v) => app.setThemeMode(v.first),
                ),
              ],
            ),
          ),
          SectionHeader(context.t('settings.data')),
          PanelGroup(
            children: [
              item(
                Icons.shield_outlined,
                context.t('backup.title'),
                subtitle: app.lastBackupAt == null
                    ? context.t('backup.never')
                    : context.t('backup.last', [formatDateTime(app.lastBackupAt!)]),
                onTap: () => pushPage(context, const BackupScreen()),
              ),
              item(
                Icons.lock_outline,
                context.t('security.title'),
                subtitle: context.t('security.about'),
                onTap: () => pushPage(context, const SecurityScreen()),
              ),
              item(
                Icons.notifications_outlined,
                context.t('notify.title'),
                subtitle: app.remindersSupported
                    ? context.t(app.remindersOn ? 'notify.on' : 'notify.off')
                    : null,
                onTap: () => pushPage(context, const NotificationsScreen()),
              ),
              item(
                Icons.info_outline,
                context.t('about.title'),
                onTap: () => pushPage(context, const AboutScreen()),
              ),
            ],
          ),
          const SizedBox(height: 18),
          OutlinedButton.icon(
            onPressed: app.signOut,
            icon: const Icon(Icons.logout),
            label: Text(context.t('settings.signOut')),
          ),
        ],
      ),
    );
  }
}
