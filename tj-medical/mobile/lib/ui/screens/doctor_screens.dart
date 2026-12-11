import 'dart:io';

import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';

import '../../api/api_client.dart';
import '../../l10n.dart';
import '../../services/session.dart';
import '../theme.dart';
import '../widgets.dart';
import 'common_screens.dart';
import 'patient_screens.dart' show showHistory, OfflineStrip;

/// Doctor application: patients with access, search, QR scan, patient card, adding signed records.
class DoctorShell extends StatefulWidget {
  const DoctorShell({super.key, required this.session});
  final Session session;
  @override
  State<DoctorShell> createState() => _DoctorShellState();
}

class _DoctorShellState extends State<DoctorShell> {
  late Future<List<Json>> mine = widget.session.api.getList('/doctor/patients');
  final q = TextEditingController();
  final bd = TextEditingController();
  List<Json>? found;

  @override
  Widget build(BuildContext context) {
    final s = widget.session;
    final doc = (s.user?['doctor'] as Map?) ?? {};
    if (doc['license_valid'] != true) {
      return Scaffold(
        appBar: AppBar(title: const Text('TJ MEDICAL')),
        body: Padding(padding: const EdgeInsets.all(16), child: Banner2(text: t('d.license_invalid'), icon: Icons.error_outline, color: TjColors.red, bg: TjColors.redSoft)),
      );
    }
    return Scaffold(
      appBar: AppBar(title: Text(t('d.nav.patients')), actions: [
        IconButton(icon: const Icon(Icons.notifications_outlined), tooltip: t('nav.notifications'),
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => NotificationsScreen(session: s)))),
        IconButton(icon: const Icon(Icons.tune), tooltip: t('nav.settings'),
            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => SettingsScreen(session: s)))),
      ]),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _scan(context),
        icon: const Icon(Icons.qr_code_scanner),
        label: Text(t('m.scan')),
      ),
      body: Column(children: [
        if (s.offlineMode || !s.online) OfflineStrip(queued: s.queued),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () async => setState(() => mine = s.api.getList('/doctor/patients')),
            child: ListView(padding: const EdgeInsets.all(16), children: [
              Text(t('d.welcome', {'name': s.user?['first_name'] ?? ''}), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700, color: TjColors.navy)),
              Text('${doc['specialty'] ?? ''} · ${(doc['institution'] as Map?)?['name'] ?? ''}', style: const TextStyle(color: TjColors.muted)),
              const SizedBox(height: 12),
              Panel(
                child: Column(children: [
                  TextField(controller: q, decoration: InputDecoration(labelText: t('d.search.q'), helperText: t('d.search.hint'))),
                  const SizedBox(height: 8),
                  TextField(
                    controller: bd,
                    readOnly: true,
                    decoration: InputDecoration(labelText: t('d.search.bd'), suffixIcon: const Icon(Icons.calendar_month)),
                    onTap: () async {
                      final d = await showDatePicker(context: context, firstDate: DateTime(1900), lastDate: DateTime.now(), initialDate: DateTime(1980));
                      if (d != null) bd.text = d.toIso8601String().substring(0, 10);
                    },
                  ),
                  const SizedBox(height: 8),
                  Align(
                    alignment: Alignment.centerRight,
                    child: FilledButton.icon(
                      onPressed: () async {
                        try {
                          final r = await s.api.getList('/doctor/search?q=${Uri.encodeQueryComponent(q.text.trim())}&birth_date=${bd.text}');
                          setState(() => found = r);
                        } catch (e) {
                          if (context.mounted) showError(context, e);
                        }
                      },
                      icon: const Icon(Icons.search),
                      label: Text(t('common.search')),
                    ),
                  ),
                  if (found != null) ...[
                    if (found!.isEmpty) Text(t('d.search.none')),
                    for (final p in found!)
                      ListTile(
                        title: Text('${p['name']}'),
                        subtitle: Text('${L10n.instance.date(p['birth_date'] as String?)} · ${p['card_masked']}'),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => _open(context, p['id'] as int),
                      ),
                  ],
                  Text(t('d.search.privacy'), style: const TextStyle(color: TjColors.muted, fontSize: 12)),
                ]),
              ),
              const SizedBox(height: 16),
              Text(t('d.my_patients'), style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 16, color: TjColors.navy)),
              FutureBuilder<List<Json>>(
                future: mine,
                builder: (context, snap) {
                  if (snap.hasError) return Banner2(text: snap.error is ApiException ? (snap.error as ApiException).message() : t('err.network'), icon: Icons.wifi_off);
                  if (!snap.hasData) return const Padding(padding: EdgeInsets.all(16), child: LinearProgressIndicator());
                  if (snap.data!.isEmpty) return Padding(padding: const EdgeInsets.all(16), child: Text(t('d.no_patients')));
                  return Column(children: [
                    for (final p in snap.data!)
                      ListTile(
                        title: Text('${p['name']}'),
                        subtitle: Text('${formatCard(p['card_number'] as String)} · ${t('grant.${(p['grant'] as Map?)?['reason']}')}'),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => _open(context, p['id'] as int),
                      ),
                  ]);
                },
              ),
            ]),
          ),
        ),
      ]),
    );
  }

  void _open(BuildContext context, int id) =>
      Navigator.push(context, MaterialPageRoute(builder: (_) => PatientCardScreen(session: widget.session, patientId: id)));

  Future<void> _scan(BuildContext context) async {
    final s = widget.session;
    String? token;
    final canCamera = Platform.isAndroid || Platform.isIOS || Platform.isMacOS;
    if (canCamera) {
      token = await Navigator.push<String>(context, MaterialPageRoute(builder: (_) => const _ScannerPage()));
    }
    if (token == null && context.mounted) {
      final c = TextEditingController();
      token = await showDialog<String>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text(t('d.nav.scan')),
          content: TextField(controller: c, decoration: InputDecoration(labelText: t('d.token'))),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx), child: Text(t('common.cancel'))),
            FilledButton(onPressed: () => Navigator.pop(ctx, c.text.trim()), child: Text(t('d.open'))),
          ],
        ),
      );
    }
    if (token == null || token.isEmpty) return;
    try {
      final r = Map<String, dynamic>.from(await s.api.post('/doctor/redeem', {'token': token}) as Map);
      if (!context.mounted) return;
      if (r['purpose'] == 'emergency_view') {
        final e = Map<String, dynamic>.from(r['emergency'] as Map);
        await showDialog<void>(
          context: context,
          builder: (_) => AlertDialog(
            title: Text(t('p.em.title')),
            content: Text('${e['name']}\n${t('card.blood')}: ${e['blood_type']}\n${t('sec.allergy')}: '
                '${(e['allergies'] as List).map((a) => (a as Map)['data']['substance']).join(', ')}'),
          ),
        );
      } else {
        showInfo(context, t('d.qr_ok'));
        _open(context, (r['patient'] as Map)['id'] as int);
      }
    } catch (e) {
      if (context.mounted) showError(context, e);
    }
  }
}

class _ScannerPage extends StatefulWidget {
  const _ScannerPage();
  @override
  State<_ScannerPage> createState() => _ScannerPageState();
}

class _ScannerPageState extends State<_ScannerPage> {
  bool done = false;
  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(t('m.scan'))),
        body: MobileScanner(
          onDetect: (capture) {
            if (done) return;
            final v = capture.barcodes.isNotEmpty ? capture.barcodes.first.rawValue : null;
            if (v != null) {
              done = true;
              Navigator.pop(context, v);
            }
          },
        ),
      );
}

class PatientCardScreen extends StatefulWidget {
  const PatientCardScreen({super.key, required this.session, required this.patientId});
  final Session session;
  final int patientId;
  @override
  State<PatientCardScreen> createState() => _PatientCardScreenState();
}

class _PatientCardScreenState extends State<PatientCardScreen> {
  Json? card;
  ApiException? error;
  Object? other;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final c = await widget.session.api.getJson('/doctor/patients/${widget.patientId}/card?lang=${L10n.instance.lang}');
      setState(() {
        card = c;
        error = null;
      });
    } on ApiException catch (e) {
      setState(() => error = e);
    } catch (e) {
      setState(() => other = e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.session;
    if (error?.code == 'no_access') return _noAccess(context);
    if (error != null || other != null) {
      return Scaffold(appBar: AppBar(), body: Padding(padding: const EdgeInsets.all(16), child: Banner2(text: error?.message() ?? t('err.network'), icon: Icons.error_outline, color: TjColors.red, bg: TjColors.redSoft)));
    }
    if (card == null) return Scaffold(appBar: AppBar(), body: const Center(child: CircularProgressIndicator()));
    final p = Map<String, dynamic>.from(card!['patient'] as Map);
    final access = Map<String, dynamic>.from(card!['access'] as Map);
    final secs = sections.where((x) => (access['sections'] as List).contains(x)).toList();
    final writable = (access['writable'] as List).cast<String>();
    final recs = (card!['records'] as List).map((e) => Map<String, dynamic>.from(e as Map)).toList();
    final critical = recs.where((r) => r['section'] == 'allergy' && ['high', 'critical'].contains((r['data'] as Map)['severity']));
    return DefaultTabController(
      length: secs.length,
      child: Scaffold(
        appBar: AppBar(
          title: Text('${p['last_name']} ${p['first_name']}'),
          bottom: TabBar(isScrollable: true, tabAlignment: TabAlignment.start, tabs: [for (final x in secs) Tab(text: t('sec.$x'))]),
        ),
        floatingActionButton: writable.contains('visit')
            ? FloatingActionButton.extended(
                onPressed: () => _addVisit(context),
                icon: const Icon(Icons.medical_services_outlined),
                label: Text(t('d.add_visit')),
              )
            : null,
        body: Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Column(children: [
              Text('${L10n.instance.date(p['birth_date'] as String?)} · ${formatCard(p['card_number'] as String)} · ${t('card.blood')}: ${p['blood_type'] ?? '—'}'),
              if (critical.isNotEmpty) ...[
                const SizedBox(height: 8),
                Banner2(text: '${t('p.critical_allergies')}: ${critical.map((r) => (r['data'] as Map)['substance']).join(', ')}', icon: Icons.warning_amber, color: TjColors.red, bg: TjColors.redSoft),
              ],
              if ((access['reason'] as String).contains('emergency')) ...[
                const SizedBox(height: 8),
                Banner2(text: t('d.emergency_scope'), icon: Icons.bolt, color: TjColors.amber, bg: TjColors.amberSoft),
              ],
            ]),
          ),
          Expanded(
            child: TabBarView(children: [
              for (final x in secs)
                Builder(builder: (context) {
                  final rows = recs.where((r) => r['section'] == x).toList();
                  if (rows.isEmpty) return Center(child: Text(t('p.no_records')));
                  return ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: rows.length,
                    separatorBuilder: (_, __) => const Divider(),
                    itemBuilder: (_, i) => RecordTile(r: rows[i], onHistory: () => showHistory(context, s, rows[i]['id'] as String)),
                  );
                }),
            ]),
          ),
        ]),
      ),
    );
  }

  Widget _noAccess(BuildContext context) {
    final s = widget.session;
    final reason = TextEditingController();
    final just = TextEditingController();
    final p = (error!.body['patient'] as Map?) ?? {};
    return Scaffold(
      appBar: AppBar(title: Text(t('d.card_title'))),
      body: ListView(padding: const EdgeInsets.all(16), children: [
        Banner2(text: '${t('d.no_access')}\n${p['name'] ?? ''} · ${p['card_masked'] ?? ''}', icon: Icons.lock_outline, color: TjColors.amber, bg: TjColors.amberSoft),
        const SizedBox(height: 16),
        Text(t('d.request_access'), style: const TextStyle(fontWeight: FontWeight.w700)),
        Text(t('d.request_hint'), style: const TextStyle(color: TjColors.muted)),
        TextField(controller: reason, decoration: InputDecoration(labelText: t('d.reason'))),
        const SizedBox(height: 8),
        FilledButton(
          onPressed: () async {
            try {
              await s.api.post('/doctor/patients/${widget.patientId}/request-access', {'reason': reason.text.trim(), 'hours': 72});
              if (context.mounted) showInfo(context, t('d.request_sent'));
            } catch (e) {
              if (context.mounted) showError(context, e);
            }
          },
          child: Text(t('d.send_request')),
        ),
        const Divider(height: 32),
        Text(t('d.emergency_access'), style: const TextStyle(fontWeight: FontWeight.w700, color: TjColors.red)),
        const SizedBox(height: 6),
        Banner2(text: t('d.emergency_warning'), icon: Icons.bolt, color: TjColors.red, bg: TjColors.redSoft),
        TextField(controller: just, maxLines: 3, decoration: InputDecoration(labelText: t('d.justification'), helperText: t('d.justification_hint'))),
        const SizedBox(height: 8),
        FilledButton(
          style: FilledButton.styleFrom(backgroundColor: TjColors.red),
          onPressed: () async {
            try {
              await s.api.post('/doctor/patients/${widget.patientId}/emergency-access', {'justification': just.text.trim()});
              if (context.mounted) showInfo(context, t('d.emergency_granted'));
              setState(() => error = null);
              await _load();
            } catch (e) {
              if (context.mounted) showError(context, e);
            }
          },
          child: Text(t('d.open_emergency')),
        ),
      ]),
    );
  }

  Future<void> _addVisit(BuildContext context) async {
    final s = widget.session;
    final reason = TextEditingController();
    final diagnosis = TextEditingController();
    final icd = TextEditingController();
    final rec = TextEditingController();
    final today = DateTime.now().toIso8601String().substring(0, 10);
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (ctx) => Padding(
        padding: EdgeInsets.only(left: 16, right: 16, top: 16, bottom: MediaQuery.of(ctx).viewInsets.bottom + 16),
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Text(t('d.add_visit'), style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w700)),
            TextField(controller: reason, decoration: InputDecoration(labelText: t('f.reason'))),
            TextField(controller: diagnosis, decoration: InputDecoration(labelText: t('f.diagnosis'))),
            TextField(controller: icd, textCapitalization: TextCapitalization.characters, decoration: InputDecoration(labelText: t('f.icd10'), helperText: t('d.icd10_hint'))),
            TextField(controller: rec, maxLines: 2, decoration: InputDecoration(labelText: t('f.recommendations'))),
            const SizedBox(height: 8),
            Banner2(text: t('d.sign_note'), icon: Icons.verified_user_outlined),
            const SizedBox(height: 8),
            FilledButton(
              onPressed: () async {
                final data = {
                  'date': today,
                  'reason': reason.text.trim(),
                  if (diagnosis.text.trim().isNotEmpty) 'diagnosis': diagnosis.text.trim(),
                  if (icd.text.trim().isNotEmpty) 'icd10': icd.text.trim().toUpperCase(),
                  if (rec.text.trim().isNotEmpty) 'recommendations': rec.text.trim(),
                };
                final code = icd.text.trim().isEmpty ? null : icd.text.trim().toUpperCase();
                try {
                  await s.api.post('/doctor/patients/${widget.patientId}/records', {'section': 'visit', 'data': data, 'code': code});
                  if (ctx.mounted) showInfo(ctx, t('d.saved_signed'));
                } on NetworkException {
                  await s.queue({'kind': 'create', 'entity': 'record', 'payload': {'patient_id': widget.patientId, 'section': 'visit', 'data': data, 'code': code}});
                  if (ctx.mounted) showInfo(ctx, t('sync.queued'));
                } catch (e) {
                  if (ctx.mounted) showError(ctx, e);
                  return;
                }
                if (ctx.mounted) Navigator.pop(ctx);
                await _load();
              },
              child: Text(t('d.save_sign')),
            ),
          ]),
        ),
      ),
    );
  }
}
