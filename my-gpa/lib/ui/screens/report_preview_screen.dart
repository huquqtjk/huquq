import 'dart:typed_data';

import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:pdf/pdf.dart';
import 'package:printing/printing.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../reports/pdf_report.dart';
import '../../reports/report_model.dart';
import '../../reports/xlsx_report.dart';
import '../../services/file_service.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import '../widgets/export.dart';

/// Shows the PDF exactly as it will be printed, with print and export.
class ReportPreviewScreen extends StatefulWidget {
  const ReportPreviewScreen({super.key, required this.kind, this.semester});

  final ReportKind kind;
  final int? semester;

  @override
  State<ReportPreviewScreen> createState() => _ReportPreviewScreenState();
}

class _ReportPreviewScreenState extends State<ReportPreviewScreen> {
  late ReportData _data;
  Future<Uint8List>? _pdf;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_pdf != null) return;
    final app = context.readApp;
    _data = ReportData.of(
      widget.kind,
      study: app.study,
      account: app.account,
      l10n: context.l10n,
      now: app.services.clock(),
      semester: widget.semester,
    );
    _pdf = _build();
  }

  Future<Uint8List> _build() async {
    final fonts = ReportFonts(
      regular: await rootBundle.load('assets/fonts/FiraSans-Regular.ttf'),
      semiBold: await rootBundle.load('assets/fonts/FiraSans-SemiBold.ttf'),
      display: await rootBundle.load('assets/fonts/Montserrat-Bold.ttf'),
    );
    return buildPdf(_data, fonts);
  }

  Future<ExportFile> _pdfFile() async => ExportFile(
        name: '${_data.fileName(fileDate(_data.createdAt))}.pdf',
        mimeType: ExportFile.pdf,
        bytes: await _pdf!,
      );

  ExportFile _xlsxFile() => ExportFile(
        name: '${_data.fileName(fileDate(_data.createdAt))}.xlsx',
        mimeType: ExportFile.xlsx,
        bytes: buildXlsx(_data),
      );

  Future<void> _print() async {
    final files = context.readApp.services.files;
    try {
      await files.printPdf(await _pdfFile());
    } catch (_) {
      if (mounted) showMessage(context, context.t('export.failed'));
    }
  }

  Future<void> _exportPdf() async {
    final file = await _pdfFile();
    if (mounted) await offerExport(context, file);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: Text(_data.title)),
        body: FutureBuilder<Uint8List>(
          future: _pdf,
          builder: (context, snapshot) {
            if (snapshot.hasError) {
              return PageList(
                children: [
                  EmptyNote(icon: Icons.error_outline, text: context.t('export.failed')),
                ],
              );
            }
            if (!snapshot.hasData) return const Center(child: CircularProgressIndicator());
            // The PDF renderer for browsers would have to be downloaded, and the
            // web version must stay offline too.
            if (kIsWeb) return _Outline(data: _data);
            return PdfPreview(
              build: (_) => snapshot.data!,
              initialPageFormat: PdfPageFormat.a4,
              useActions: false,
              canChangePageFormat: false,
              canChangeOrientation: false,
              canDebug: false,
              scrollViewDecoration: BoxDecoration(color: context.colors.background),
              pdfPreviewPageDecoration: BoxDecoration(
                color: Colors.white,
                border: Border.all(color: context.colors.line),
              ),
              onError: (context, _) => Padding(
                padding: const EdgeInsets.all(kPagePadding),
                child: Text(context.t('export.previewFailed')),
              ),
            );
          },
        ),
        bottomNavigationBar: SafeArea(
          child: Padding(
            padding: const EdgeInsets.fromLTRB(kPagePadding, 10, kPagePadding, 12),
            child: Row(
              children: [
                Expanded(
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(padding: EdgeInsets.zero),
                    onPressed: _exportPdf,
                    icon: const Icon(Icons.picture_as_pdf_outlined, size: 20),
                    label: const Text('PDF'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(padding: EdgeInsets.zero),
                    onPressed: () => offerExport(context, _xlsxFile()),
                    icon: const Icon(Icons.table_chart_outlined, size: 20),
                    label: const Text('Excel'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(padding: EdgeInsets.zero),
                    onPressed: _print,
                    icon: const Icon(Icons.print_outlined, size: 20),
                    label: Text(context.t('export.print')),
                  ),
                ),
              ],
            ),
          ),
        ),
      );
}

/// Key figures of the document, where the PDF itself cannot be drawn.
class _Outline extends StatelessWidget {
  const _Outline({required this.data});

  final ReportData data;

  @override
  Widget build(BuildContext context) {
    final single = data.semester;
    final summary = single == null ? data.overall : data.summaryOf(single);
    final text = Theme.of(context).textTheme;
    Widget line(String label, String value) => Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
            children: [
              Expanded(child: Text(label)),
              const SizedBox(width: 12),
              Text(value, style: text.titleMedium),
            ],
          ),
        );
    return PageList(
      children: [
        Text(context.t('report.webPreview'), style: text.bodySmall),
        const SizedBox(height: 14),
        PanelGroup(
          children: [
            line(
              context.t(single == null ? 'gpa.overall' : 'semester.gpa'),
              formatGpa(summary.gpa),
            ),
            line(
              context.t('home.average'),
              formatScore(
                summary.averageScore == null ? null : (summary.averageScore! * 10).round() / 10,
              ),
            ),
            line(context.t('home.passed'), '${summary.passed}/${summary.total}'),
            line(context.t('stats.creditsEarned'), formatScore(summary.creditsPassed)),
          ],
        ),
        const SizedBox(height: 14),
        if (single != null)
          PanelGroup(
            children: [
              for (final r in data.rowsOf(single))
                line(data.nameOf(r.subject), '${formatScore(r.total)}  ${r.letter ?? ''}'),
            ],
          )
        else if (data.semesters.isNotEmpty)
          PanelGroup(
            children: [
              for (final n in data.semesters)
                line(context.t('semester.n', [n]), 'GPA ${formatGpa(data.summaryOf(n).gpa)}'),
            ],
          ),
      ],
    );
  }
}
