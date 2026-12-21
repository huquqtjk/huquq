import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';

class SecurityScreen extends StatelessWidget {
  const SecurityScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.app;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('security.title'))),
      body: PageList(
        children: [
          PanelGroup(
            children: [
              SwitchListTile(
                secondary: const Icon(Icons.fingerprint),
                title: Text(context.t('security.lock')),
                subtitle: Text(
                  context.t(app.deviceLockAvailable ? 'security.lockAbout' : 'security.lockMissing'),
                ),
                value: app.account.lockEnabled,
                onChanged: app.deviceLockAvailable || app.account.lockEnabled
                    ? (on) async {
                        final ok = await context.readApp.setLock(on);
                        if (!ok && context.mounted) {
                          showMessage(context, context.t('security.lockFailed'));
                        }
                      }
                    : null,
              ),
              if (app.account.lockEnabled) ...[
                ListTile(
                  leading: const Icon(Icons.timer_outlined),
                  title: Text(context.t('security.autoLock')),
                  trailing: DropdownButtonHideUnderline(
                    child: DropdownButton<int>(
                      value: app.autoLockSeconds,
                      borderRadius: BorderRadius.circular(12),
                      items: [
                        for (final (seconds, key) in const [
                          (0, 'autoLock.now'),
                          (30, 'autoLock.30s'),
                          (120, 'autoLock.2m'),
                          (600, 'autoLock.10m'),
                          (-1, 'autoLock.never'),
                        ])
                          DropdownMenuItem(value: seconds, child: Text(context.t(key))),
                      ],
                      onChanged: (v) => app.setAutoLock(v!),
                    ),
                  ),
                ),
                ListTile(
                  leading: const Icon(Icons.lock_outline),
                  title: Text(context.t('security.lockNow')),
                  onTap: app.lockNow,
                ),
              ],
            ],
          ),
          const SizedBox(height: 14),
          Text(
            context.t(app.isEncrypted ? 'security.note' : 'security.noteWeb'),
            style: Theme.of(context).textTheme.bodySmall,
          ),
          const SizedBox(height: 28),
          TextButton.icon(
            style: TextButton.styleFrom(foregroundColor: context.colors.red),
            onPressed: () async {
              final app = context.readApp;
              final yes = await confirm(
                context,
                title: context.t('security.deleteTitle', [app.account.username]),
                text: context.t('security.deleteText'),
                yes: context.t('security.deleteYes'),
                destructive: true,
              );
              if (yes) await app.deleteAccount();
            },
            icon: const Icon(Icons.delete_outline),
            label: Text(context.t('security.delete')),
          ),
        ],
      ),
    );
  }
}
