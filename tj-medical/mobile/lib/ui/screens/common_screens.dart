import 'package:flutter/material.dart';

import '../../api/api_client.dart';
import '../../config.dart';
import '../../l10n.dart';
import '../../services/session.dart';
import '../theme.dart';
import '../widgets.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key, required this.session});
  final Session session;
  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  late Future<({dynamic data, bool stale, String? savedAt})> rows = _load();
  Future<({dynamic data, bool stale, String? savedAt})> _load() => widget.session.cached('notifications', () => widget.session.api.getList('/notifications'));

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(t('nav.notifications'))),
        body: AsyncView<List>(
          future: rows,
          builder: (context, data, stale, savedAt) => ListView(padding: const EdgeInsets.all(12), children: [
            staleBanner(stale, savedAt),
            if (data.isEmpty) Padding(padding: const EdgeInsets.all(24), child: Center(child: Text(t('notif.empty')))),
            for (final raw in data)
              Builder(builder: (_) {
                final n = Map<String, dynamic>.from(raw as Map);
                final read = n['read'] == true;
                return ListTile(
                  leading: Icon(read ? Icons.notifications_none : Icons.notifications_active, color: read ? TjColors.muted : TjColors.blue),
                  title: Text(t('notif.${n['title']}'), style: TextStyle(fontWeight: read ? FontWeight.w400 : FontWeight.w700)),
                  subtitle: Text('${n['body'] ?? ''}\n${L10n.instance.dateTime(n['created_at'] as String?)}'),
                  isThreeLine: true,
                  onTap: read
                      ? null
                      : () async {
                          try {
                            await widget.session.api.post('/notifications/${n['id']}/read');
                          } on NetworkException {
                            await widget.session.queue({'kind': 'update', 'entity': 'notification_read', 'entity_id': '${n['id']}'});
                          } catch (_) {}
                          setState(() => rows = _load());
                        },
                );
              }),
          ]),
        ),
      );
}

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, required this.session});
  final Session session;
  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  bool bio = false;
  bool bioAvailable = false;
  List<Json> problems = [];
  Future<List<Json>>? devices;

  @override
  void initState() {
    super.initState();
    _init();
  }

  Future<void> _init() async {
    final s = widget.session;
    final b = await s.secure.biometricEnabled();
    final avail = await s.canUseBiometrics();
    final p = await s.problems();
    if (!mounted) return;
    setState(() {
      bio = b;
      bioAvailable = avail;
      problems = p;
      devices = s.api.getList('/auth/devices');
    });
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.session;
    final l = L10n.instance;
    return Scaffold(
      appBar: AppBar(title: Text(t('nav.settings'))),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Text(t('settings.language'), style: const TextStyle(fontWeight: FontWeight.w700)),
        Wrap(spacing: 8, children: [
          for (final e in L10n.languages.entries)
            ChoiceChip(label: Text(e.value), selected: l.lang == e.key, onSelected: (_) async {
              await s.setLanguage(e.key);
              setState(() {});
            }),
        ]),
        const Divider(height: 32),
        if (bioAvailable)
          SwitchListTile(
            contentPadding: EdgeInsets.zero,
            value: bio,
            title: Text(t('m.biometric')),
            subtitle: Text(t('m.biometric_hint')),
            onChanged: (v) async {
              if (v && !await s.authenticateDevice()) return;
              await s.secure.setBiometric(v);
              setState(() => bio = v);
            },
          ),
        ListTile(
          contentPadding: EdgeInsets.zero,
          leading: Icon(s.online ? Icons.cloud_done_outlined : Icons.cloud_off, color: s.online ? TjColors.green : TjColors.amber),
          title: Text(t('settings.offline')),
          subtitle: Text('${t('settings.offline_hint')}\n${t('sync.queue', {'n': s.queued})}'),
          isThreeLine: true,
          trailing: IconButton(
            tooltip: t('sync.now'),
            icon: const Icon(Icons.sync),
            onPressed: () async {
              final n = await s.syncNow();
              final p = await s.problems();
              if (!context.mounted) return;
              setState(() => problems = p);
              showInfo(context, t('sync.done', {'n': n}));
            },
          ),
        ),
        for (final p in problems)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Panel(
              color: TjColors.amberSoft,
              child: Row(children: [
                Expanded(child: Text('${t('sync.${(p['result'] as Map)['status']}')} · ${(p['op'] as Map)['entity']} · ${(p['result'] as Map)['reason'] ?? ''}')),
                TextButton(
                  onPressed: () async {
                    await s.dropProblem((p['op'] as Map)['client_op_id'] as String);
                    final left = await s.problems();
                    setState(() => problems = left);
                  },
                  child: Text(t('sync.keep_server')),
                ),
              ]),
            ),
          ),
        const Divider(height: 32),
        Text(t('settings.devices'), style: const TextStyle(fontWeight: FontWeight.w700)),
        Text(t('settings.devices_hint'), style: const TextStyle(color: TjColors.muted, fontSize: 12)),
        FutureBuilder<List<Json>>(
          future: devices,
          builder: (context, snap) {
            if (!snap.hasData) return const Padding(padding: EdgeInsets.all(12), child: LinearProgressIndicator());
            return Column(children: [
              for (final d in snap.data!)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.devices),
                  title: Text('${d['name']}${d['current'] == true ? ' · ${t('settings.this_device')}' : ''}'),
                  subtitle: Text('${t('settings.last_seen')}: ${l.dateTime(d['last_seen_at'] as String?)}'),
                  trailing: d['active'] == true && d['current'] != true
                      ? TextButton(
                          onPressed: () async {
                            try {
                              await s.api.post('/auth/devices/${d['id']}/revoke');
                              setState(() => devices = s.api.getList('/auth/devices'));
                            } catch (e) {
                              if (context.mounted) showError(context, e);
                            }
                          },
                          child: Text(t('settings.sign_out_device')))
                      : (d['active'] == true ? null : Text(t('settings.signed_out'))),
                ),
            ]);
          },
        ),
        const Divider(height: 32),
        ListTile(contentPadding: EdgeInsets.zero, leading: const Icon(Icons.lock_outline), title: Text(t('settings.mfa_on'))),
        ListTile(contentPadding: EdgeInsets.zero, leading: const Icon(Icons.dns_outlined), title: Text(t('m.server')), subtitle: const Text(AppConfig.apiBase)),
        const SizedBox(height: 12),
        OutlinedButton.icon(onPressed: () async {
          await s.logout();
          if (context.mounted) Navigator.of(context).popUntil((r) => r.isFirst);
        }, icon: const Icon(Icons.logout), label: Text(t('nav.logout'))),
        const SizedBox(height: 16),
        const Text('Developer & Project Initiator: Lakimov Abdurahmon', textAlign: TextAlign.center, style: TextStyle(color: TjColors.muted, fontSize: 12)),
      ]),
    );
  }
}

/// Admin roles work in the web / desktop dashboards.
class AdminInfoScreen extends StatelessWidget {
  const AdminInfoScreen({super.key, required this.session});
  final Session session;
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('TJ MEDICAL'), actions: [IconButton(onPressed: session.logout, icon: const Icon(Icons.logout))]),
        body: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(children: [
            Banner2(text: '${t('role.${session.role}')}: ${t('m.admin_use_web')}', icon: Icons.desktop_windows_outlined),
            const SizedBox(height: 12),
            SelectableText(AppConfig.webBase),
          ]),
        ),
      );
}
