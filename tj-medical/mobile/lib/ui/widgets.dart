import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../api/api_client.dart';
import '../l10n.dart';
import 'theme.dart';

const sections = ['allergy', 'condition', 'medication', 'lab_result', 'vaccination', 'diagnostic', 'visit', 'surgery', 'hospitalization', 'document'];

const sectionIcons = <String, IconData>{
  'allergy': Icons.warning_amber_rounded,
  'condition': Icons.favorite_border,
  'medication': Icons.medication_outlined,
  'lab_result': Icons.science_outlined,
  'vaccination': Icons.vaccines_outlined,
  'diagnostic': Icons.monitor_heart_outlined,
  'visit': Icons.medical_services_outlined,
  'surgery': Icons.content_cut,
  'hospitalization': Icons.local_hospital_outlined,
  'document': Icons.description_outlined,
};

String formatCard(String n) =>
    n.length == 15 ? '${n.substring(0, 3)} ${n.substring(3, 7)} ${n.substring(7, 11)} ${n.substring(11)}' : n;

class Panel extends StatelessWidget {
  const Panel({super.key, required this.child, this.padding = const EdgeInsets.all(16), this.color, this.borderColor});
  final Widget child;
  final EdgeInsets padding;
  final Color? color;
  final Color? borderColor;

  @override
  Widget build(BuildContext context) => Container(
        padding: padding,
        decoration: BoxDecoration(
          color: color ?? Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: borderColor ?? TjColors.line, width: borderColor == null ? 1 : 2),
        ),
        child: child,
      );
}

class Pill extends StatelessWidget {
  const Pill(this.text, {super.key, this.color = TjColors.muted, this.bg = const Color(0xFFEEF2F7)});
  final String text;
  final Color color;
  final Color bg;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 2),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(99)),
        child: Text(text, style: TextStyle(color: color, fontSize: 12, fontWeight: FontWeight.w600)),
      );
}

Pill severityPill(String? s) {
  final high = s == 'high' || s == 'critical';
  return Pill(t('sev.${s ?? 'low'}'),
      color: high ? TjColors.red : (s == 'moderate' ? TjColors.amber : TjColors.muted),
      bg: high ? TjColors.redSoft : (s == 'moderate' ? TjColors.amberSoft : const Color(0xFFEEF2F7)));
}

class MedCardView extends StatelessWidget {
  const MedCardView({super.key, required this.patient, this.onQr});
  final Json patient;
  final VoidCallback? onQr;

  @override
  Widget build(BuildContext context) {
    final l = L10n.instance;
    final name = [patient['last_name'], patient['first_name'], patient['patronymic']].where((x) => (x ?? '').toString().isNotEmpty).join(' ');
    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        gradient: const LinearGradient(colors: [TjColors.navy, TjColors.blue, TjColors.blue2], begin: Alignment.topLeft, end: Alignment.bottomRight),
        boxShadow: const [BoxShadow(color: Color(0x550B2A4A), blurRadius: 18, offset: Offset(0, 8))],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(children: [
        Padding(
          padding: const EdgeInsets.all(18),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              ClipRRect(borderRadius: BorderRadius.circular(9), child: Image.asset('assets/brand/logo.png', width: 38, height: 38)),
              const SizedBox(width: 10),
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  const Text('TJ MEDICAL', style: TextStyle(color: Colors.white, fontWeight: FontWeight.w800, letterSpacing: .6)),
                  Text(t('card.title'), style: const TextStyle(color: Colors.white70, fontSize: 12)),
                ]),
              ),
              if (onQr != null)
                OutlinedButton.icon(
                  onPressed: onQr,
                  style: OutlinedButton.styleFrom(foregroundColor: Colors.white, side: const BorderSide(color: Colors.white54), minimumSize: const Size(40, 38)),
                  icon: const Icon(Icons.qr_code_2, size: 18),
                  label: const Text('QR'),
                ),
            ]),
            const SizedBox(height: 20),
            Text(name, style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w700)),
            const SizedBox(height: 4),
            Text(formatCard(patient['card_number'] ?? ''),
                semanticsLabel: '${t('card.number')} ${patient['card_number']}',
                style: const TextStyle(color: Colors.white, fontFamily: 'monospace', fontSize: 16, letterSpacing: 2)),
            const SizedBox(height: 12),
            Wrap(spacing: 18, runSpacing: 8, children: [
              _meta(t('card.born'), l.date(patient['birth_date'])),
              _meta(t('card.blood'), (patient['blood_type'] ?? '').toString().isEmpty ? '—' : patient['blood_type']),
              _meta(t('card.institution'), (patient['primary_institution'] as Map?)?['name'] ?? '—'),
            ]),
          ]),
        ),
        Row(children: const [
          Expanded(child: SizedBox(height: 6, child: ColoredBox(color: TjColors.red))),
          Expanded(child: SizedBox(height: 6, child: ColoredBox(color: Colors.white))),
          Expanded(child: SizedBox(height: 6, child: ColoredBox(color: TjColors.green))),
        ]),
      ]),
    );
  }

  Widget _meta(String label, Object value) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: const TextStyle(color: Colors.white70, fontSize: 12)),
        Text('$value', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700)),
      ]);
}

String recordDate(Json r) {
  final d = (r['data'] as Map?) ?? {};
  final created = (r['created_at'] ?? '').toString();
  final v = d['date'] ?? d['start'] ?? d['onset'] ?? d['admitted'] ?? r['effective_date'];
  if (v != null && v.toString().isNotEmpty) return v.toString();
  return created.length >= 10 ? created.substring(0, 10) : created;
}

String recordTitle(Json r) {
  final d = (r['data'] as Map?) ?? {};
  switch (r['section']) {
    case 'allergy':
      return '${d['substance']}';
    case 'medication':
      return '${d['name']} · ${d['dose']}';
    case 'lab_result':
      return '${t('lab.${d['group']}')} · ${d['lab_name']}';
    case 'vaccination':
      return '${d['vaccine']}';
    case 'diagnostic':
      return '${t('mod.${d['modality']}')}${d['body_site'] != null ? ' · ${d['body_site']}' : ''}';
    case 'surgery':
      return '${d['procedure']}';
    case 'document':
      return '${d['title']}';
    default:
      return '${d['name'] ?? d['reason'] ?? r['display'] ?? ''}';
  }
}

class RecordTile extends StatelessWidget {
  const RecordTile({super.key, required this.r, this.onHistory});
  final Json r;
  final VoidCallback? onHistory;

  @override
  Widget build(BuildContext context) {
    final l = L10n.instance;
    final d = Map<String, dynamic>.from((r['data'] as Map?) ?? {});
    final err = r['status'] == 'entered_in_error';
    final lines = <Widget>[];
    switch (r['section']) {
      case 'allergy':
        if (d['reaction'] != null) lines.add(Text('${t('f.reaction')}: ${d['reaction']}'));
        break;
      case 'condition':
        lines.add(Wrap(spacing: 6, children: [
          if (r['code'] != null) Pill('${r['code']}', color: TjColors.blue, bg: TjColors.blueSoft),
          Pill(t('cstat.${d['status']}')),
          if (d['chronic'] == true) Pill(t('f.chronic'), color: Colors.white, bg: TjColors.navy),
        ]));
        break;
      case 'medication':
        lines.add(Text('${d['instructions'] ?? ''}'));
        lines.add(Text('${l.date(d['start'])} — ${(d['end'] ?? '').toString().isEmpty ? t('f.ongoing') : l.date(d['end'])}',
            style: const TextStyle(color: TjColors.muted, fontSize: 13)));
        break;
      case 'lab_result':
        for (final it in (d['items'] as List? ?? const [])) {
          final m = it as Map;
          final flag = m['flag'] ?? '';
          lines.add(Row(children: [
            Expanded(child: Text('${m['name']}')),
            Text('${m['value']} ${m['unit'] ?? ''}${flag == 'H' ? ' ↑' : flag == 'L' ? ' ↓' : ''}',
                style: TextStyle(fontWeight: FontWeight.w600, color: flag == 'H' || flag == 'L' ? TjColors.red : null)),
          ]));
        }
        break;
      case 'vaccination':
        lines.add(Text('${t('f.dose')}: ${d['dose'] ?? ''}${d['next_due'] != null ? ' · ${t('f.next_due')}: ${l.date(d['next_due'])}' : ''}'));
        break;
      case 'diagnostic':
        lines.add(Text('${d['conclusion'] ?? ''}'));
        break;
      case 'visit':
        if (d['diagnosis'] != null) lines.add(Text('${t('f.diagnosis')}: ${d['diagnosis']}${d['icd10'] != null ? ' (${d['icd10']})' : ''}'));
        if (d['recommendations'] != null) lines.add(Text('${t('f.recommendations')}: ${d['recommendations']}'));
        if (d['treatment'] != null) lines.add(Text('${t('f.treatment')}: ${d['treatment']}'));
        break;
      case 'hospitalization':
        lines.add(Text('${l.date(d['admitted'])} — ${l.date(d['discharged'])}'));
        break;
    }
    final author = (r['author'] as Map?)?['name'] ?? '';
    final inst = (r['institution'] as Map?)?['name'];
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Text(l.date(recordDate(r)), style: const TextStyle(color: TjColors.muted, fontSize: 13)),
          const Spacer(),
          if (err) Pill(t('rec.entered_in_error'), color: TjColors.red, bg: TjColors.redSoft),
          if ((r['version'] ?? 1) > 1) ...[const SizedBox(width: 4), Pill(t('rec.version', {'v': r['version']}), color: TjColors.amber, bg: TjColors.amberSoft)],
          if ((r['signature'] as Map?)?['content_hash'] != null) ...[
            const SizedBox(width: 4),
            Pill(t('rec.signed'), color: TjColors.green, bg: TjColors.greenSoft),
          ],
        ]),
        const SizedBox(height: 4),
        Row(children: [
          Flexible(
            child: Text(recordTitle(r),
                style: TextStyle(fontWeight: FontWeight.w700, color: TjColors.navy, decoration: err ? TextDecoration.lineThrough : null)),
          ),
          if (r['section'] == 'allergy') ...[const SizedBox(width: 6), severityPill(d['severity'] as String?)],
        ]),
        ...lines.map((w) => Padding(padding: const EdgeInsets.only(top: 3), child: w)),
        const SizedBox(height: 4),
        Text('$author${inst != null ? ' · $inst' : ''} · ${l.dateTime(r['created_at'])}', style: const TextStyle(color: TjColors.muted, fontSize: 12)),
        if ((r['version'] ?? 1) > 1 && onHistory != null)
          TextButton.icon(onPressed: onHistory, icon: const Icon(Icons.history, size: 18), label: Text(t('rec.history'))),
      ]),
    );
  }
}

class Banner2 extends StatelessWidget {
  const Banner2({super.key, required this.text, this.icon = Icons.info_outline, this.color = TjColors.blue, this.bg = TjColors.blueSoft});
  final String text;
  final IconData icon;
  final Color color;
  final Color bg;

  @override
  Widget build(BuildContext context) => Container(
        width: double.infinity,
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Icon(icon, color: color, size: 20),
          const SizedBox(width: 10),
          Expanded(child: Text(text, style: TextStyle(color: color))),
        ]),
      );
}

class QrBox extends StatelessWidget {
  const QrBox({super.key, required this.data, this.size = 220});
  final String data;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(14), border: Border.all(color: TjColors.line)),
        child: QrImageView(data: data, size: size, eyeStyle: const QrEyeStyle(eyeShape: QrEyeShape.square, color: TjColors.navy),
            dataModuleStyle: const QrDataModuleStyle(dataModuleShape: QrDataModuleShape.square, color: TjColors.navy)),
      );
}

/// Loads data through Session.cached and shows spinner / error / offline banner.
class AsyncView<T> extends StatelessWidget {
  const AsyncView({super.key, required this.future, required this.builder});
  final Future<({dynamic data, bool stale, String? savedAt})> future;
  final Widget Function(BuildContext context, T data, bool stale, String? savedAt) builder;

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<({dynamic data, bool stale, String? savedAt})>(
      future: future,
      builder: (context, snap) {
        if (snap.connectionState != ConnectionState.done) return const Center(child: Padding(padding: EdgeInsets.all(32), child: CircularProgressIndicator()));
        if (snap.hasError) {
          final e = snap.error;
          final msg = e is ApiException ? e.message() : e is NetworkException ? e.message() : '$e';
          return Padding(padding: const EdgeInsets.all(16), child: Banner2(text: msg, icon: Icons.error_outline, color: TjColors.red, bg: TjColors.redSoft));
        }
        final r = snap.data!;
        return builder(context, r.data as T, r.stale, r.savedAt);
      },
    );
  }
}

Widget staleBanner(bool stale, String? savedAt) => stale
    ? Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Banner2(text: t('offline.cached', {'at': L10n.instance.dateTime(savedAt)}), icon: Icons.wifi_off, color: TjColors.amber, bg: TjColors.amberSoft),
      )
    : const SizedBox.shrink();

void showError(BuildContext context, Object e) {
  final msg = e is ApiException ? e.message() : e is NetworkException ? e.message() : '$e';
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
}

void showInfo(BuildContext context, String msg) => ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
