import 'dart:io';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart' show Locale;
import 'package:flutter_test/flutter_test.dart';
import 'package:my_gpa/core/l10n/l10n.dart';
import 'package:my_gpa/domain/grading.dart';
import 'package:my_gpa/domain/models.dart';
import 'package:my_gpa/domain/gpa_engine.dart';
import 'package:my_gpa/reports/pdf_report.dart';
import 'package:my_gpa/reports/report_model.dart';
import 'package:my_gpa/reports/xlsx_report.dart';
import 'package:my_gpa/reports/zip_writer.dart';

import 'support.dart';

ReportData report(ReportKind kind, Locale locale, List<Subject> subjects, {int? semester}) {
  const engine = GpaEngine(GradingScheme());
  return ReportData(
    kind: kind,
    l10n: L10n(locale),
    account: const UserAccount(
      id: 1,
      username: 'student',
      fullName: 'Намуна Намунаев',
      university: 'Донишгоҳи намунавӣ',
      faculty: 'Ҳуқуқшиносӣ',
      specialty: 'Ҳуқуқ',
    ),
    record: StudyRecord(
      id: 1,
      title: 'Таҳсили ман',
      currentSemester: 5,
      createdAt: DateTime(2024, 9),
    ),
    scheme: engine.scheme,
    results: subjects.map(engine.evaluate).toList(),
    createdAt: DateTime(2026, 12, 21, 18, 30),
    semester: semester,
  );
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('CRC-32 check value', () {
    expect(ZipWriter.crc32('123456789'.codeUnits), 0xCBF43926);
  });

  test('a full report lists 64 subjects, a transcript only finished ones', () {
    final full = report(ReportKind.full, L10n.tajik, demoSubjects());
    expect(full.semesters.expand(full.rowsOf), hasLength(64));
    final transcript = report(ReportKind.transcript, L10n.tajik, demoSubjects());
    expect(transcript.semesters, [1, 2, 3, 4, 5]);
    expect(transcript.semesters.expand(transcript.rowsOf), hasLength(33));
  });

  test('PDF and Excel files are written in both languages', () async {
    final fonts = ReportFonts(
      regular: await rootBundle.load('assets/fonts/FiraSans-Regular.ttf'),
      semiBold: await rootBundle.load('assets/fonts/FiraSans-SemiBold.ttf'),
      display: await rootBundle.load('assets/fonts/Montserrat-Bold.ttf'),
    );
    final out = Directory('build/report_samples')..createSync(recursive: true);
    for (final locale in L10n.supported) {
      for (final (name, data) in [
        ('full', report(ReportKind.full, locale, demoSubjects())),
        ('transcript', report(ReportKind.transcript, locale, demoSubjects())),
        ('semester', report(ReportKind.semester, locale, demoSubjects(), semester: 5)),
        ('blank', report(ReportKind.transcript, locale, Subject.blankSet())),
      ]) {
        final pdf = await buildPdf(data, fonts);
        expect(String.fromCharCodes(pdf.take(5)), '%PDF-');
        final xlsx = buildXlsx(data);
        expect(xlsx.take(2), 'PK'.codeUnits);
        File('${out.path}/${name}_${locale.languageCode}.pdf').writeAsBytesSync(pdf);
        File('${out.path}/${name}_${locale.languageCode}.xlsx').writeAsBytesSync(xlsx);
      }
    }
  });
}
