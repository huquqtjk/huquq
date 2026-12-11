import 'package:flutter/material.dart';

import '../../api/api_client.dart';
import '../../l10n.dart';
import '../../services/offline_store.dart';
import '../../services/session.dart';
import '../theme.dart';
import '../widgets.dart';
import 'common_screens.dart';

/// Citizen app: bottom navigation with Home, Card, Emergency, Doctors, More.
class PatientShell extends StatefulWidget {
  const PatientShell({super.key, required this.session});
  final Session session;
  @override
  State<PatientShell> createState() => _PatientShellState();
}

class _PatientShellState extends State<PatientShell> {
  int tab = 0;

  @override
  Widget build(BuildContext context) {
    final s = widget.session;
    if (!s.verified) return IdentityPendingScreen(session: s);
    final pages = [
      PatientHome(session: s, onOpen: (i) => setState(() => tab = i)),
      CardScreen(session: s),
      EmergencyScreen(session: s),
      DoctorsAccessScreen(session: s),
      MoreScreen(session: s),
    ];
    final titles = [t('p.nav.home'), t('p.nav.card'), t('p.nav.emergency'), t('p.nav.doctors'), t('nav.more')];
    return Scaffold(
      appBar: AppBar(title: Text(titles[tab]), actions: [
        IconButton(
          tooltip: t('nav.notifications'),
          icon: const Icon(Icons.notifications_outlined),
          onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => NotificationsScreen(session: s))),
        ),
      ]),
      body: Column(children: [
        if (s.offlineMode || !s.online) OfflineStrip(queued: s.queued),
        Expanded(child: pages[tab]),
      ]),
      bottomNavigationBar: NavigationBar(
        selectedIndex: tab,
        onDestinationSelected: (i) => setState(() => tab = i),
        destinations: [
          NavigationDestination(icon: const Icon(Icons.home_outlined), label: t('p.nav.home')),
          NavigationDestination(icon: const Icon(Icons.credit_card), label: t('p.nav.card')),
          NavigationDestination(icon: const Icon(Icons.bolt), label: t('p.nav.emergency')),
          NavigationDestination(icon: const Icon(Icons.people_outline), label: t('p.nav.doctors')),
          NavigationDestination(icon: const Icon(Icons.more_horiz), label: t('nav.more')),
        ],
      ),
    );
  }
}

class OfflineStrip extends StatelessWidget {
  const OfflineStrip({super.key, required this.queued});
  final int queued;
  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        color: TjColors.navy,
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        child: Text('${t('offline.banner')}${queued > 0 ? ' · ${t('sync.queue', {'n': queued})}' : ''}',
            style: const TextStyle(color: Colors.white, fontSize: 13)),
      );
}

class IdentityPendingScreen extends StatelessWidget {
  const IdentityPendingScreen({super.key, required this.session});
  final Session session;
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('TJ MEDICAL'), actions: [IconButton(onPressed: session.logout, icon: const Icon(Icons.logout), tooltip: t('nav.logout'))]),
        body: ListView(padding: const EdgeInsets.all(20), children: [
          Banner2(text: '${t('p.identity.title')}\n${t('p.identity.${session.user?['identity_status'] ?? 'pending'}')}', icon: Icons.shield_outlined),
          const SizedBox(height: 16),
          for (final k in ['p.identity.step1', 'p.identity.step2', 'p.identity.step3'])
            ListTile(leading: const Icon(Icons.check_circle_outline, color: TjColors.blue), title: Text(t(k))),
          if (session.user?['institution'] != null)
            ListTile(leading: const Icon(Icons.local_hospital_outlined), title: Text('${(session.user!['institution'] as Map)['name']}')),
          const SizedBox(height: 12),
          OutlinedButton.icon(
            onPressed: () async {
              await session.unlock(skipBiometric: true);
            },
            icon: const Icon(Icons.refresh),
            label: Text(t('common.refresh')),
          ),
        ]),
      );
}

Future<({dynamic data, bool stale, String? savedAt})> loadCard(Session s) =>
    s.cached('card', () => s.api.getJson('/me/card?lang=${L10n.instance.lang}'));

class PatientHome extends StatefulWidget {
  const PatientHome({super.key, required this.session, required this.onOpen});
  final Session session;
  final void Function(int tab) onOpen;
  @override
  State<PatientHome> createState() => _PatientHomeState();
}

class _PatientHomeState extends State<PatientHome> {
  late Future<({dynamic data, bool stale, String? savedAt})> card = loadCard(widget.session);

  @override
  Widget build(BuildContext context) {
    final s = widget.session;
    final h = DateTime.now().hour;
    final greet = t(h < 12 ? 'p.hello_morning' : h < 18 ? 'p.hello_day' : 'p.hello_evening');
    return RefreshIndicator(
      onRefresh: () async {
        setState(() => card = loadCard(s));
        await s.syncNow();
      },
      child: AsyncView<Map<String, dynamic>>(
        future: card,
        builder: (context, data, stale, savedAt) {
          final recs = (data['records'] as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();
          int count(String sec) => recs.where((r) => r['section'] == sec && r['status'] != 'entered_in_error').length;
          final critical = recs.where((r) => r['section'] == 'allergy' && ['high', 'critical'].contains((r['data'] as Map)['severity'])).toList();
          final tiles = <(IconData, String, int?, VoidCallback)>[
            (Icons.favorite_border, t('p.tile.history'), count('condition') + count('visit'), () => _openSection(context, ['condition', 'visit', 'surgery', 'hospitalization'], t('p.tile.history'), recs)),
            (Icons.monitor_heart_outlined, t('sec.diagnostic'), count('diagnostic'), () => _openSection(context, ['diagnostic'], t('sec.diagnostic'), recs)),
            (Icons.science_outlined, t('sec.lab_result'), count('lab_result'), () => _openSection(context, ['lab_result'], t('sec.lab_result'), recs)),
            (Icons.medication_outlined, t('sec.medication'), count('medication'), () => _openSection(context, ['medication'], t('sec.medication'), recs)),
            (Icons.warning_amber_rounded, t('sec.allergy'), count('allergy'), () => _openSection(context, ['allergy'], t('sec.allergy'), recs)),
            (Icons.people_outline, t('p.nav.doctors'), null, () => widget.onOpen(3)),
            (Icons.description_outlined, t('sec.document'), count('document'), () => _openSection(context, ['document'], t('sec.document'), recs)),
            (Icons.alarm, t('p.nav.reminders'), null, () => Navigator.push(context, MaterialPageRoute(builder: (_) => RemindersScreen(session: s)))),
            (Icons.notifications_outlined, t('nav.notifications'), null, () => Navigator.push(context, MaterialPageRoute(builder: (_) => NotificationsScreen(session: s)))),
            (Icons.tune, t('nav.settings'), null, () => Navigator.push(context, MaterialPageRoute(builder: (_) => SettingsScreen(session: s)))),
          ];
          return ListView(padding: const EdgeInsets.all(16), children: [
            staleBanner(stale, savedAt),
            Text('$greet, ${s.user?['first_name'] ?? ''}!', style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: TjColors.navy)),
            const SizedBox(height: 4),
            Text(t('p.hello_sub'), style: const TextStyle(color: TjColors.muted)),
            const SizedBox(height: 16),
            MedCardView(patient: Map<String, dynamic>.from(data['patient'] as Map), onQr: () => showShareQr(context, s, 'doctor_access')),
            const SizedBox(height: 12),
            if (critical.isNotEmpty)
              Panel(
                color: TjColors.redSoft,
                borderColor: TjColors.red,
                child: Row(children: [
                  const Icon(Icons.warning_amber_rounded, color: TjColors.red),
                  const SizedBox(width: 10),
                  Expanded(child: Text('${t('p.critical_allergies')}: ${critical.map((r) => (r['data'] as Map)['substance']).join(', ')}',
                      style: const TextStyle(color: TjColors.red, fontWeight: FontWeight.w700))),
                ]),
              ),
            const SizedBox(height: 12),
            GridView.count(
              crossAxisCount: MediaQuery.of(context).size.width > 700 ? 4 : 2,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: 10,
              crossAxisSpacing: 10,
              childAspectRatio: 1.6,
              children: [
                for (final (icon, label, n, onTap) in tiles)
                  InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: onTap,
                    child: Panel(
                      padding: const EdgeInsets.all(12),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
                        Icon(icon, color: icon == Icons.warning_amber_rounded ? TjColors.red : TjColors.blue),
                        Text(label, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontWeight: FontWeight.w700, color: TjColors.navy)),
                        if (n != null) Text(t('p.records_n', {'n': n}), style: const TextStyle(color: TjColors.muted, fontSize: 12)),
                      ]),
                    ),
                  ),
              ],
            ),
          ]);
        },
      ),
    );
  }

  void _openSection(BuildContext context, List<String> secs, String title, List<Json> recs) {
    Navigator.push(context, MaterialPageRoute(builder: (_) => RecordsListScreen(title: title, records: recs.where((r) => secs.contains(r['section'])).toList(), session: widget.session)));
  }
}

class RecordsListScreen extends StatelessWidget {
  const RecordsListScreen({super.key, required this.title, required this.records, required this.session});
  final String title;
  final List<Json> records;
  final Session session;
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(title)),
        body: records.isEmpty
            ? Center(child: Text(t('p.no_records')))
            : ListView.separated(
                padding: const EdgeInsets.all(16),
                itemCount: records.length,
                separatorBuilder: (_, __) => const Divider(),
                itemBuilder: (_, i) => RecordTile(r: records[i], onHistory: () => showHistory(context, session, records[i]['id'] as String)),
              ),
      );
}

Future<void> showHistory(BuildContext context, Session s, String groupId) async {
  try {
    final versions = (await s.api.request('GET', '/records/$groupId/history') as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();
    if (!context.mounted) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (_) => DraggableScrollableSheet(
        expand: false,
        initialChildSize: .7,
        builder: (_, ctrl) => ListView(controller: ctrl, padding: const EdgeInsets.all(16), children: [
          Text(t('rec.history'), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
          for (final v in versions) ...[
            const Divider(),
            Text('${t('rec.version', {'v': v['version']})}${v['is_current'] == true ? ' · ${t('rec.current')}' : ''}', style: const TextStyle(fontWeight: FontWeight.w700)),
            if ((v['change_reason'] ?? '').toString().isNotEmpty) Text('${t('rec.reason')}: ${v['change_reason']}'),
            RecordTile(r: v),
          ],
        ]),
      ),
    );
  } catch (e) {
    if (context.mounted) showError(context, e);
  }
}

class CardScreen extends StatefulWidget {
  const CardScreen({super.key, required this.session});
  final Session session;
  @override
  State<CardScreen> createState() => _CardScreenState();
}

class _CardScreenState extends State<CardScreen> {
  late Future<({dynamic data, bool stale, String? savedAt})> card = loadCard(widget.session);
  @override
  Widget build(BuildContext context) => AsyncView<Map<String, dynamic>>(
        future: card,
        builder: (context, data, stale, savedAt) {
          final recs = (data['records'] as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();
          return DefaultTabController(
            length: sections.length,
            child: Column(children: [
              if (stale) Padding(padding: const EdgeInsets.fromLTRB(16, 12, 16, 0), child: staleBanner(stale, savedAt)),
              TabBar(
                isScrollable: true,
                tabAlignment: TabAlignment.start,
                tabs: [for (final s in sections) Tab(text: '${t('sec.$s')} (${recs.where((r) => r['section'] == s).length})')],
              ),
              Expanded(
                child: TabBarView(children: [
                  for (final sec in sections)
                    Builder(builder: (context) {
                      final rows = recs.where((r) => r['section'] == sec).toList();
                      if (rows.isEmpty) return Center(child: Text(t('p.no_records')));
                      return ListView.separated(
                        padding: const EdgeInsets.all(16),
                        itemCount: rows.length,
                        separatorBuilder: (_, __) => const Divider(),
                        itemBuilder: (_, i) => RecordTile(r: rows[i], onHistory: () => showHistory(context, widget.session, rows[i]['id'] as String)),
                      );
                    }),
                ]),
              ),
            ]),
          );
        },
      );
}

Future<void> showShareQr(BuildContext context, Session s, String purpose) async {
  try {
    final tok = Map<String, dynamic>.from(await s.api.post('/me/share-tokens', {'purpose': purpose, 'hours': 24}) as Map);
    if (!context.mounted) return;
    await showDialog<void>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(purpose == 'doctor_access' ? t('p.qr.title') : t('p.qr.emergency_title')),
        content: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            QrBox(data: tok['url'] as String),
            const SizedBox(height: 10),
            Text(t('p.qr.valid_until', {'t': L10n.instance.dateTime(tok['expires_at'] as String?)})),
            const SizedBox(height: 6),
            SelectableText('${t('p.qr.manual')}: ${tok['token']}', style: const TextStyle(fontFamily: 'monospace', fontSize: 12)),
            const SizedBox(height: 8),
            Text(t('p.qr.safe'), style: const TextStyle(color: TjColors.muted, fontSize: 12)),
          ]),
        ),
        actions: [TextButton(onPressed: () => Navigator.pop(context), child: Text(t('common.close')))],
      ),
    );
  } catch (e) {
    if (context.mounted) showError(context, e);
  }
}

class EmergencyScreen extends StatelessWidget {
  const EmergencyScreen({super.key, required this.session});
  final Session session;
  @override
  Widget build(BuildContext context) => AsyncView<Map<String, dynamic>>(
        future: session.cached('emergency', () => session.api.getJson('/me/emergency?lang=${L10n.instance.lang}')),
        builder: (context, e, stale, savedAt) {
          List<Json> list(String k) => (e[k] as List).map((x) => Map<String, dynamic>.from(x as Map)).toList();
          final contact = Map<String, dynamic>.from(e['emergency_contact'] as Map);
          return ListView(padding: const EdgeInsets.all(16), children: [
            staleBanner(stale, savedAt),
            Panel(
              color: TjColors.redSoft,
              borderColor: TjColors.red,
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Row(children: [
                  const Icon(Icons.bolt, color: TjColors.red),
                  const SizedBox(width: 6),
                  Expanded(child: Text(t('p.em.title'), style: const TextStyle(color: TjColors.red, fontSize: 20, fontWeight: FontWeight.w800))),
                  Pill('${e['blood_type'] ?? '—'}', color: TjColors.red, bg: Colors.white),
                ]),
                const SizedBox(height: 10),
                Text('${e['name']}', style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 17)),
                Text('${t('card.born')}: ${L10n.instance.date(e['birth_date'] as String?)} · ${formatCard(e['card_number'] as String)}'),
                Text('${t('f.emergency_contact')}: ${contact['name'] ?? '—'} ${contact['phone'] ?? ''}'),
              ]),
            ),
            const SizedBox(height: 12),
            _block(t('sec.allergy'), list('allergies').map((r) => Row(children: [
                  Expanded(child: Text('${(r['data'] as Map)['substance']}', style: const TextStyle(fontWeight: FontWeight.w700))),
                  severityPill((r['data'] as Map)['severity'] as String?),
                ]))),
            _block(t('p.em.conditions'), list('conditions').map((r) => Text('${(r['data'] as Map)['name']}${r['code'] != null ? ' (${r['code']})' : ''}'))),
            _block(t('p.em.medications'), list('medications').map((r) => Text('${(r['data'] as Map)['name']} ${(r['data'] as Map)['dose']}'))),
            const SizedBox(height: 8),
            FilledButton.icon(onPressed: () => showShareQr(context, session, 'emergency_view'), icon: const Icon(Icons.qr_code_2), label: Text(t('p.em.show_qr'))),
            const SizedBox(height: 8),
            Text(t('p.em.qr_hint'), style: const TextStyle(color: TjColors.muted, fontSize: 12)),
          ]);
        },
      );

  Widget _block(String title, Iterable<Widget> rows) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Panel(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.w700, color: TjColors.navy, fontSize: 16)),
            const SizedBox(height: 6),
            if (rows.isEmpty) const Text('—') else ...rows.map((w) => Padding(padding: const EdgeInsets.symmetric(vertical: 3), child: w)),
          ]),
        ),
      );
}

class DoctorsAccessScreen extends StatefulWidget {
  const DoctorsAccessScreen({super.key, required this.session});
  final Session session;
  @override
  State<DoctorsAccessScreen> createState() => _DoctorsAccessScreenState();
}

class _DoctorsAccessScreenState extends State<DoctorsAccessScreen> {
  late Future<({dynamic data, bool stale, String? savedAt})> grants = _load();
  Future<({dynamic data, bool stale, String? savedAt})> _load() => widget.session.cached('grants', () => widget.session.api.getList('/me/access'));

  @override
  Widget build(BuildContext context) {
    final s = widget.session;
    final l = L10n.instance;
    return AsyncView<List>(
      future: grants,
      builder: (context, data, stale, savedAt) {
        final rows = data.map((e) => Map<String, dynamic>.from(e as Map)).toList();
        final live = rows.where((g) => g['live'] == true).toList();
        return ListView(padding: const EdgeInsets.all(16), children: [
          staleBanner(stale, savedAt),
          Text(t('p.access.explain'), style: const TextStyle(color: TjColors.muted)),
          const SizedBox(height: 12),
          Row(children: [
            Expanded(child: FilledButton.icon(onPressed: () => _grant(context), icon: const Icon(Icons.person_add_alt), label: Text(t('p.access.grant')))),
            const SizedBox(width: 8),
            OutlinedButton.icon(onPressed: () => showShareQr(context, s, 'doctor_access'), icon: const Icon(Icons.qr_code_2), label: Text(t('p.qr.short'))),
          ]),
          const SizedBox(height: 16),
          Text(t('p.access.active'), style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: TjColors.navy)),
          if (live.isEmpty) Padding(padding: const EdgeInsets.all(16), child: Text(t('p.access.none'))),
          for (final g in live)
            Card(
              margin: const EdgeInsets.only(top: 8),
              child: ListTile(
                title: Text('${(g['grantee'] as Map?)?['name'] ?? ''}'),
                subtitle: Text('${t('grant.${g['reason']}')} · ${g['expires_at'] != null ? t('p.access.until', {'t': l.dateTime(g['expires_at'] as String?)}) : t('p.access.no_expiry')}'),
                trailing: TextButton(
                  style: TextButton.styleFrom(foregroundColor: TjColors.red),
                  onPressed: stale
                      ? null
                      : () async {
                          try {
                            await s.api.post('/me/access/${g['id']}/revoke');
                            if (context.mounted) showInfo(context, t('p.access.revoked'));
                            setState(() => grants = _load());
                          } catch (e) {
                            if (context.mounted) showError(context, e);
                          }
                        },
                  child: Text(t('p.access.revoke')),
                ),
              ),
            ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => AccessLogScreen(session: s))),
            icon: const Icon(Icons.history),
            label: Text(t('p.access.log')),
          ),
        ]);
      },
    );
  }

  Future<void> _grant(BuildContext context) async {
    final s = widget.session;
    final q = TextEditingController();
    List<Json> docs = [];
    Json? pick;
    var hours = 72;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(builder: (ctx, setSheet) {
        Future<void> search() async {
          try {
            docs = await s.api.getList('/doctors?q=${Uri.encodeQueryComponent(q.text)}');
            setSheet(() {});
          } catch (e) {
            if (ctx.mounted) showError(ctx, e);
          }
        }

        return Padding(
          padding: EdgeInsets.only(left: 16, right: 16, top: 16, bottom: MediaQuery.of(ctx).viewInsets.bottom + 16),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(t('p.access.grant'), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            if (pick == null) ...[
              TextField(controller: q, decoration: InputDecoration(labelText: t('p.access.find_doctor'), suffixIcon: IconButton(icon: const Icon(Icons.search), onPressed: search)), onSubmitted: (_) => search()),
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 320),
                child: ListView(shrinkWrap: true, children: [
                  for (final d in docs)
                    ListTile(title: Text('${d['name']}'), subtitle: Text('${d['specialty']} · ${(d['institution'] as Map)['name']}'), onTap: () => setSheet(() => pick = d)),
                ]),
              ),
            ] else ...[
              ListTile(leading: const Icon(Icons.person), title: Text('${pick!['name']}'), subtitle: Text('${pick!['specialty']}')),
              DropdownButtonFormField<int>(
                value: hours,
                decoration: InputDecoration(labelText: t('p.access.duration')),
                items: [for (final h in [24, 72, 168, 720, 8760]) DropdownMenuItem(value: h, child: Text(t('dur.$h')))],
                onChanged: (v) => setSheet(() => hours = v ?? 72),
              ),
              const SizedBox(height: 12),
              FilledButton(
                onPressed: () async {
                  try {
                    await s.api.post('/me/access', {'doctor_user_id': pick!['user_id'], 'hours': hours});
                    if (ctx.mounted) Navigator.pop(ctx);
                    if (context.mounted) showInfo(context, t('p.access.granted'));
                    setState(() => grants = _load());
                  } catch (e) {
                    if (ctx.mounted) showError(ctx, e);
                  }
                },
                child: Text(t('p.access.confirm')),
              ),
            ],
          ]),
        );
      }),
    );
  }
}

class AccessLogScreen extends StatelessWidget {
  const AccessLogScreen({super.key, required this.session});
  final Session session;
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(t('p.access.log'))),
        body: AsyncView<List>(
          future: session.cached('access_log', () => session.api.getList('/me/access-log')),
          builder: (context, data, stale, savedAt) => ListView(padding: const EdgeInsets.all(16), children: [
            staleBanner(stale, savedAt),
            Text(t('p.access.log_hint'), style: const TextStyle(color: TjColors.muted)),
            if (data.isEmpty) Padding(padding: const EdgeInsets.all(16), child: Text(t('p.access.log_empty'))),
            for (final raw in data)
              Builder(builder: (_) {
                final e = Map<String, dynamic>.from(raw as Map);
                return ListTile(
                  title: Text('${e['actor']} — ${t('act.${e['action']}')}'),
                  subtitle: Text('${L10n.instance.dateTime(e['at'] as String?)} · ${t('role.${e['role']}')}'),
                );
              }),
          ]),
        ),
      );
}

class RemindersScreen extends StatefulWidget {
  const RemindersScreen({super.key, required this.session});
  final Session session;
  @override
  State<RemindersScreen> createState() => _RemindersScreenState();
}

class _RemindersScreenState extends State<RemindersScreen> {
  late Future<({dynamic data, bool stale, String? savedAt})> rows = _load();
  Future<({dynamic data, bool stale, String? savedAt})> _load() => widget.session.cached('reminders', () => widget.session.api.getList('/me/reminders'));
  final title = TextEditingController();
  TimeOfDay time = const TimeOfDay(hour: 8, minute: 0);

  String _fmt(TimeOfDay t) => '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}';

  Future<void> _add() async {
    final s = widget.session;
    if (title.text.trim().isEmpty) return;
    final body = {'title': title.text.trim(), 'times': [_fmt(time)], 'kind': 'medication'};
    try {
      await s.api.post('/me/reminders', body);
    } on NetworkException {
      await s.queue({'kind': 'create', 'entity': 'reminder', 'entity_id': OfflineStore.newId(), 'payload': body});
      if (mounted) showInfo(context, t('sync.queued'));
    } catch (e) {
      if (mounted) showError(context, e);
      return;
    }
    title.clear();
    setState(() => rows = _load());
    await s.syncNow();
  }

  Future<void> _toggle(Json r) async {
    final s = widget.session;
    try {
      await s.api.patch('/me/reminders/${r['id']}', {'active': !(r['active'] == true)});
    } on NetworkException {
      await s.queue({
        'kind': 'update', 'entity': 'reminder', 'entity_id': r['id'], 'base_version': r['version'],
        'payload': {'active': !(r['active'] == true)},
        'base_snapshot': {'title': r['title'], 'times': r['times'], 'active': r['active']},
      });
      if (mounted) showInfo(context, t('sync.queued'));
    }
    setState(() => rows = _load());
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(t('p.nav.reminders'))),
        body: AsyncView<List>(
          future: rows,
          builder: (context, data, stale, savedAt) => ListView(padding: const EdgeInsets.all(16), children: [
            staleBanner(stale, savedAt),
            Panel(
              child: Column(children: [
                TextField(controller: title, decoration: InputDecoration(labelText: t('p.rem.what'), hintText: t('p.rem.placeholder'))),
                const SizedBox(height: 8),
                Row(children: [
                  OutlinedButton.icon(
                    onPressed: () async {
                      final v = await showTimePicker(context: context, initialTime: time);
                      if (v != null) setState(() => time = v);
                    },
                    icon: const Icon(Icons.schedule),
                    label: Text(_fmt(time)),
                  ),
                  const Spacer(),
                  FilledButton.icon(onPressed: _add, icon: const Icon(Icons.add), label: Text(t('common.add'))),
                ]),
              ]),
            ),
            const SizedBox(height: 12),
            if (data.isEmpty) Padding(padding: const EdgeInsets.all(16), child: Text(t('p.no_reminders'))),
            for (final raw in data)
              Builder(builder: (_) {
                final r = Map<String, dynamic>.from(raw as Map);
                return SwitchListTile(
                  value: r['active'] == true,
                  onChanged: (_) => _toggle(r),
                  title: Text('${r['title']}'),
                  subtitle: Text('${(r['times'] as List).join(' · ')} · ${t('remk.${r['kind']}')}'),
                );
              }),
            Text(t('p.rem.note'), style: const TextStyle(color: TjColors.muted, fontSize: 12)),
          ]),
        ),
      );
}

class MoreScreen extends StatelessWidget {
  const MoreScreen({super.key, required this.session});
  final Session session;
  @override
  Widget build(BuildContext context) {
    void open(Widget w) => Navigator.push(context, MaterialPageRoute(builder: (_) => w));
    return ListView(children: [
      ListTile(leading: const Icon(Icons.alarm), title: Text(t('p.nav.reminders')), onTap: () => open(RemindersScreen(session: session))),
      ListTile(leading: const Icon(Icons.calendar_month), title: Text(t('p.nav.appointments')), onTap: () => open(AppointmentsScreen(session: session))),
      ListTile(leading: const Icon(Icons.notifications_outlined), title: Text(t('nav.notifications')), onTap: () => open(NotificationsScreen(session: session))),
      ListTile(leading: const Icon(Icons.history), title: Text(t('p.access.log')), onTap: () => open(AccessLogScreen(session: session))),
      ListTile(leading: const Icon(Icons.tune), title: Text(t('nav.settings')), onTap: () => open(SettingsScreen(session: session))),
      const Divider(),
      ListTile(leading: const Icon(Icons.logout), title: Text(t('nav.logout')), onTap: session.logout),
    ]);
  }
}

class AppointmentsScreen extends StatefulWidget {
  const AppointmentsScreen({super.key, required this.session});
  final Session session;
  @override
  State<AppointmentsScreen> createState() => _AppointmentsScreenState();
}

class _AppointmentsScreenState extends State<AppointmentsScreen> {
  late Future<({dynamic data, bool stale, String? savedAt})> rows = _load();
  Future<({dynamic data, bool stale, String? savedAt})> _load() =>
      widget.session.cached('appointments', () => widget.session.api.getList('/me/appointments?lang=${L10n.instance.lang}'));

  Future<void> _new() async {
    final s = widget.session;
    List<Json> insts = [];
    try {
      insts = await s.api.getList('/institutions');
    } catch (e) {
      if (mounted) showError(context, e);
      return;
    }
    if (!mounted) return;
    int? inst;
    DateTime? date;
    final reason = TextEditingController();
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Padding(
          padding: EdgeInsets.only(left: 16, right: 16, top: 16, bottom: MediaQuery.of(ctx).viewInsets.bottom + 16),
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(t('p.appt.new'), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
            DropdownButtonFormField<int>(
              value: inst,
              isExpanded: true,
              decoration: InputDecoration(labelText: t('p.appt.institution')),
              items: [for (final i in insts) DropdownMenuItem(value: i['id'] as int, child: Text('${i['name']}', overflow: TextOverflow.ellipsis))],
              onChanged: (v) => setSheet(() => inst = v),
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: () async {
                final d = await showDatePicker(context: ctx, firstDate: DateTime.now(), lastDate: DateTime.now().add(const Duration(days: 180)), initialDate: DateTime.now().add(const Duration(days: 1)));
                if (d != null) setSheet(() => date = d);
              },
              icon: const Icon(Icons.calendar_month),
              label: Text(date == null ? t('p.appt.date') : L10n.instance.date(date!.toIso8601String().substring(0, 10))),
            ),
            const SizedBox(height: 8),
            TextField(controller: reason, decoration: InputDecoration(labelText: t('p.appt.reason'))),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: () async {
                if (inst == null || date == null || reason.text.trim().isEmpty) return;
                final body = {'institution_id': inst, 'preferred_date': date!.toIso8601String().substring(0, 10), 'reason': reason.text.trim()};
                try {
                  await s.api.post('/me/appointments', body);
                } on NetworkException {
                  await s.queue({'kind': 'create', 'entity': 'appointment', 'payload': body});
                } catch (e) {
                  if (ctx.mounted) showError(ctx, e);
                  return;
                }
                if (ctx.mounted) Navigator.pop(ctx);
                setState(() => rows = _load());
              },
              child: Text(t('p.appt.send')),
            ),
          ]),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(t('p.nav.appointments'))),
        floatingActionButton: FloatingActionButton.extended(onPressed: _new, icon: const Icon(Icons.add), label: Text(t('p.appt.new'))),
        body: AsyncView<List>(
          future: rows,
          builder: (context, data, stale, savedAt) => ListView(padding: const EdgeInsets.all(16), children: [
            staleBanner(stale, savedAt),
            if (data.isEmpty) Padding(padding: const EdgeInsets.all(16), child: Text(t('p.appt.none'))),
            for (final raw in data)
              Builder(builder: (_) {
                final a = Map<String, dynamic>.from(raw as Map);
                return ListTile(
                  leading: const Icon(Icons.event),
                  title: Text('${L10n.instance.date(a['preferred_date'] as String?)} ${a['preferred_time'] ?? ''} · ${t('appt.${a['status']}')}'),
                  subtitle: Text('${(a['institution'] as Map)['name']} · ${a['reason']}'),
                );
              }),
          ]),
        ),
      );
}
