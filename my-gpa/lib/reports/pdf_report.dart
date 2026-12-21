import 'dart:typed_data';

import 'package:pdf/pdf.dart';
import 'package:pdf/widgets.dart' as pw;

import '../core/format.dart';
import '../domain/gpa_engine.dart';
import 'report_model.dart';

/// Fonts with Tajik letters; the built-in PDF fonts have no Cyrillic at all.
class ReportFonts {
  const ReportFonts({required this.regular, required this.semiBold, required this.display});

  final ByteData regular;
  final ByteData semiBold;
  final ByteData display;
}

const PdfColor _navy = PdfColor.fromInt(0xFF08263A);
const PdfColor _teal = PdfColor.fromInt(0xFF0B7A84);
const PdfColor _gold = PdfColor.fromInt(0xFFD9962B);
const PdfColor _ink = PdfColor.fromInt(0xFF07202F);
const PdfColor _muted = PdfColor.fromInt(0xFF4B6472);
const PdfColor _line = PdfColor.fromInt(0xFFD5E0E6);
const PdfColor _soft = PdfColor.fromInt(0xFFF0F5F7);

Future<Uint8List> buildPdf(ReportData data, ReportFonts fonts) {
  final regular = pw.Font.ttf(fonts.regular);
  final bold = pw.Font.ttf(fonts.semiBold);
  final display = pw.Font.ttf(fonts.display);
  final t = data.l10n;

  final document = pw.Document(
    title: '${data.title} - ${data.account.displayName}',
    creator: 'MY GPA',
    theme: pw.ThemeData.withFont(base: regular, bold: bold),
  );

  pw.TextStyle style(double size, {PdfColor color = _ink, pw.Font? font}) =>
      pw.TextStyle(font: font ?? regular, fontSize: size, color: color);

  pw.Widget header(pw.Context context) => pw.Container(
        margin: const pw.EdgeInsets.only(bottom: 16),
        padding: const pw.EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: pw.BoxDecoration(
          color: _navy,
          borderRadius: pw.BorderRadius.circular(8),
        ),
        child: pw.Row(
          mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
          children: [
            pw.Text(data.title, style: style(15, color: PdfColors.white, font: display)),
            pw.Row(
              children: [
                pw.Text('MY ', style: style(12, color: PdfColors.white, font: display)),
                pw.Text('GPA', style: style(12, color: _gold, font: display)),
              ],
            ),
          ],
        ),
      );

  pw.Widget footer(pw.Context context) => pw.Container(
        margin: const pw.EdgeInsets.only(top: 10),
        padding: const pw.EdgeInsets.only(top: 6),
        decoration: const pw.BoxDecoration(
          border: pw.Border(top: pw.BorderSide(color: _line, width: .7)),
        ),
        child: pw.Row(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Expanded(
              child: pw.Text(t('report.disclaimer'), style: style(8, color: _muted)),
            ),
            pw.SizedBox(width: 16),
            pw.Text(
              t('report.page', [context.pageNumber, context.pagesCount]),
              style: style(8, color: _muted),
            ),
          ],
        ),
      );

  final overall = data.overall;
  final single = data.kind == ReportKind.semester;
  final headline = single ? data.summaryOf(data.semester!) : overall;

  pw.Widget figure(String value, String label) => pw.Expanded(
        child: pw.Column(
          crossAxisAlignment: pw.CrossAxisAlignment.start,
          children: [
            pw.Text(value, style: style(18, font: display)),
            pw.SizedBox(height: 1),
            pw.Text(label, style: style(8.5, color: _muted)),
          ],
        ),
      );

  final intro = <pw.Widget>[
    pw.Table(
      columnWidths: const {0: pw.FixedColumnWidth(120), 1: pw.FlexColumnWidth()},
      children: [
        for (final (label, value) in data.personLines)
          pw.TableRow(
            children: [
              pw.Padding(
                padding: const pw.EdgeInsets.symmetric(vertical: 2),
                child: pw.Text(label, style: style(9.5, color: _muted)),
              ),
              pw.Padding(
                padding: const pw.EdgeInsets.symmetric(vertical: 2),
                child: pw.Text(value, style: style(10, font: bold)),
              ),
            ],
          ),
      ],
    ),
    pw.SizedBox(height: 12),
    pw.Container(
      padding: const pw.EdgeInsets.all(12),
      decoration: pw.BoxDecoration(color: _soft, borderRadius: pw.BorderRadius.circular(8)),
      child: pw.Row(
        children: [
          figure(
            '${formatGpa(headline.gpa)} / ${formatGpa(data.scheme.maxGpa)}',
            t(single ? 'semester.gpa' : 'gpa.overall'),
          ),
          figure(formatScore(_oneDecimal(headline.averageScore)), t('home.average')),
          figure('${headline.passed} / ${headline.total}', t('home.passed')),
          figure(formatScore(headline.creditsPassed), t('stats.creditsEarned')),
        ],
      ),
    ),
    pw.SizedBox(height: 6),
  ];

  final semesters = data.semesters;
  document.addPage(
    pw.MultiPage(
      pageFormat: PdfPageFormat.a4,
      margin: const pw.EdgeInsets.fromLTRB(36, 32, 36, 28),
      header: header,
      footer: footer,
      build: (context) => [
        ...intro,
        if (semesters.isEmpty)
          pw.Padding(
            padding: const pw.EdgeInsets.only(top: 20),
            child: pw.Text(t('report.empty'), style: style(11)),
          ),
        for (final n in semesters)
          // A container is never split, so a semester stays on one page.
          pw.Container(
            margin: const pw.EdgeInsets.only(top: 12),
            child: _semester(data, n, style, bold, display),
          ),
        if (!single && semesters.length > 1)
          pw.Container(
            margin: const pw.EdgeInsets.only(top: 16),
            child: _overview(data, semesters, style, bold, display),
          ),
        pw.Container(
          margin: const pw.EdgeInsets.only(top: 14),
          child: pw.Column(
            crossAxisAlignment: pw.CrossAxisAlignment.start,
            children: [
              pw.Text(
                t('report.scale', [
                  data.scheme.bands
                      .map((b) => '${b.letter} ≥ ${formatScore(b.minScore)} (${formatGpa(b.points)})')
                      .join(', '),
                ]),
                style: style(8.5, color: _muted),
              ),
              pw.SizedBox(height: 3),
              pw.Text(
                t('grading.weightsLine', [
                      formatScore(data.scheme.weightRating1),
                      formatScore(data.scheme.weightRating2),
                      formatScore(data.scheme.weightExam),
                    ]) +
                    (data.scheme.confirmed ? '' : '. ${t('formula.unconfirmedTitle')}'),
                style: style(8.5, color: _muted),
              ),
              pw.SizedBox(height: 3),
              pw.Text(
                t('report.created', [formatDateTime(data.createdAt)]),
                style: style(8.5, color: _muted),
              ),
            ],
          ),
        ),
      ],
    ),
  );
  return document.save();
}

typedef _Style = pw.TextStyle Function(double size, {PdfColor color, pw.Font? font});

double? _oneDecimal(double? v) => v == null ? null : (v * 10).round() / 10;

pw.Widget _cell(String text, pw.TextStyle style, {bool left = false}) => pw.Padding(
      padding: const pw.EdgeInsets.symmetric(horizontal: 4, vertical: 3.2),
      child: pw.Text(
        text,
        style: style,
        textAlign: left ? pw.TextAlign.left : pw.TextAlign.center,
        maxLines: 2,
      ),
    );

const pw.TableBorder _rules = pw.TableBorder(
  horizontalInside: pw.BorderSide(color: _line, width: .5),
  bottom: pw.BorderSide(color: _line, width: .7),
);

pw.Widget _semester(ReportData data, int n, _Style style, pw.Font bold, pw.Font display) {
  final t = data.l10n;
  final detailed = data.kind != ReportKind.transcript;
  final GpaSummary summary = data.summaryOf(n);
  final headers = [
    '№',
    t('subject.name'),
    if (detailed) ...[t('score.r1Short'), t('score.r2Short'), t('score.exam')],
    t('score.total'),
    t('score.letter'),
    'GPA',
    t('credits.title'),
    if (detailed) t('report.status'),
  ];
  final small = style(8.5);
  final strong = style(8.5, font: bold);
  final head = style(8, color: _muted, font: bold);
  return pw.Column(
    crossAxisAlignment: pw.CrossAxisAlignment.start,
    children: [
      pw.Row(
        mainAxisAlignment: pw.MainAxisAlignment.spaceBetween,
        crossAxisAlignment: pw.CrossAxisAlignment.end,
        children: [
          pw.Text(t('semester.n', [n]), style: style(11.5, font: display)),
          pw.Text(
            'GPA ${formatGpa(summary.gpa)},  ${t('home.average')}: '
            '${formatScore(_oneDecimal(summary.averageScore))}',
            style: style(9, color: _teal, font: bold),
          ),
        ],
      ),
      pw.SizedBox(height: 4),
      pw.Table(
        defaultVerticalAlignment: pw.TableCellVerticalAlignment.middle,
        border: _rules,
        columnWidths: {
          0: const pw.FixedColumnWidth(20),
          1: const pw.FlexColumnWidth(),
          for (var i = 2; i < headers.length; i++) i: const pw.FixedColumnWidth(46),
          if (detailed) headers.length - 1: const pw.FixedColumnWidth(74),
        },
        children: [
          pw.TableRow(
            decoration: const pw.BoxDecoration(color: _soft),
            children: [
              for (final (i, h) in headers.indexed) _cell(h, head, left: i == 1),
            ],
          ),
          for (final r in data.rowsOf(n))
            pw.TableRow(
              children: [
                _cell('${r.subject.position}', small),
                _cell(data.nameOf(r.subject), small, left: true),
                if (detailed) ...[
                  _cell(formatScore(r.subject.rating1), small),
                  _cell(formatScore(r.subject.rating2), small),
                  _cell(formatScore(r.subject.exam), small),
                ],
                _cell(formatScore(r.total), strong),
                _cell(r.letter ?? '–', strong),
                _cell(formatGpa(r.gpa), small),
                _cell(formatScore(r.subject.credits), small),
                if (detailed) _cell(data.statusOf(r), small),
              ],
            ),
        ],
      ),
    ],
  );
}

pw.Widget _overview(
  ReportData data,
  List<int> semesters,
  _Style style,
  pw.Font bold,
  pw.Font display,
) {
  final t = data.l10n;
  final head = style(8, color: _muted, font: bold);
  final small = style(8.5);
  final strong = style(8.5, font: bold);
  List<pw.Widget> row(String name, GpaSummary s, pw.TextStyle st) => [
        _cell(name, st, left: true),
        _cell(formatGpa(s.gpa), strong),
        _cell(formatScore(_oneDecimal(s.averageScore)), st),
        _cell('${s.passed}/${s.total}', st),
        _cell(formatScore(s.creditsPassed), st),
      ];
  return pw.Column(
    crossAxisAlignment: pw.CrossAxisAlignment.start,
    children: [
      pw.Text(t('report.overview'), style: style(11.5, font: display)),
      pw.SizedBox(height: 4),
      pw.Table(
        border: _rules,
        columnWidths: const {
          0: pw.FlexColumnWidth(1.6),
          1: pw.FlexColumnWidth(),
          2: pw.FlexColumnWidth(),
          3: pw.FlexColumnWidth(),
          4: pw.FlexColumnWidth(),
        },
        children: [
          pw.TableRow(
            decoration: const pw.BoxDecoration(color: _soft),
            children: [
              _cell(t('stats.semester'), head, left: true),
              _cell('GPA', head),
              _cell(t('home.average'), head),
              _cell(t('semester.passed'), head),
              _cell(t('stats.creditsEarned'), head),
            ],
          ),
          for (final n in semesters)
            pw.TableRow(children: row(t('semester.n', [n]), data.summaryOf(n), small)),
          pw.TableRow(
            decoration: const pw.BoxDecoration(color: _soft),
            children: row(t('gpa.overall'), data.overall, strong),
          ),
        ],
      ),
    ],
  );
}
