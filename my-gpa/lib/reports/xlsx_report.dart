import 'dart:typed_data';

import '../core/format.dart';
import '../domain/gpa_engine.dart';
import '../domain/models.dart';
import 'report_model.dart';
import 'zip_writer.dart';

/// Cell styles; the order matches the `cellXfs` list below.
enum _Look { normal, title, muted, head, number, score, gpa, strong, strongGpa, strongScore }

class _Cell {
  const _Cell(this.value, [this.look = _Look.normal]);

  /// String, number or null.
  final Object? value;
  final _Look look;
}

class _Sheet {
  _Sheet(this.name, this.widths);

  final String name;
  final List<double> widths;
  final List<List<_Cell>> rows = [];

  /// 1-based row under which the sheet stays frozen, and its filter range.
  int? frozenRow;
  String? filter;

  void add(List<_Cell> row) => rows.add(row);
}

/// The academic report as an Excel workbook: a summary and all subjects.
Uint8List buildXlsx(ReportData data) {
  final t = data.l10n;
  final single = data.kind == ReportKind.semester;

  final summary = _Sheet(t('xlsx.summary'), [34, 14, 16, 16, 18, 16])
    ..add([_Cell(data.title, _Look.title)])
    ..add([
      _Cell(t('report.created', [formatDateTime(data.createdAt)]), _Look.muted),
    ])
    ..add([]);
  for (final (label, value) in data.personLines) {
    summary.add([_Cell(label, _Look.muted), _Cell(value)]);
  }
  summary
    ..add([])
    ..add([
      _Cell(t('stats.semester'), _Look.head),
      const _Cell('GPA', _Look.head),
      _Cell(t('home.average'), _Look.head),
      _Cell(t('semester.passed'), _Look.head),
      _Cell(t('stats.failed'), _Look.head),
      _Cell(t('stats.creditsEarned'), _Look.head),
    ]);
  List<_Cell> line(String name, GpaSummary s, {bool strong = false}) => [
    _Cell(name, strong ? _Look.strong : _Look.normal),
    _Cell(s.gpa, strong ? _Look.strongGpa : _Look.gpa),
    _Cell(s.averageScore, strong ? _Look.strongScore : _Look.score),
    _Cell(s.passed, _Look.number),
    _Cell(s.failed, _Look.number),
    _Cell(s.creditsPassed, _Look.score),
  ];
  final list = single ? [data.semester!] : [for (var n = 1; n <= kSemesterCount; n++) n];
  for (final n in list) {
    summary.add(line(t('semester.n', [n]), data.summaryOf(n)));
  }
  if (!single) summary.add(line(t('gpa.overall'), data.overall, strong: true));
  summary
    ..add([])
    ..add([
      _Cell(
        t('grading.weightsLine', [
              formatScore(data.scheme.weightRating1),
              formatScore(data.scheme.weightRating2),
              formatScore(data.scheme.weightExam),
            ]) +
            (data.scheme.confirmed ? '' : '. ${t('formula.unconfirmedTitle')}'),
        _Look.muted,
      ),
    ])
    ..add([_Cell(t('report.disclaimer'), _Look.muted)]);

  final subjects = _Sheet(t('xlsx.subjects'), [11, 6, 38, 12, 12, 12, 12, 10, 10, 10, 20])
    ..frozenRow = 1
    ..add([
      for (final h in [
        t('stats.semester'),
        '№',
        t('subject.name'),
        t('score.r1'),
        t('score.r2'),
        t('score.exam'),
        t('score.total'),
        t('score.letter'),
        'GPA',
        t('credits.title'),
        t('report.status'),
      ])
        _Cell(h, _Look.head),
    ]);
  for (final n in list) {
    for (final r in data.rowsOf(n)) {
      final s = r.subject;
      subjects.add([
        _Cell(n, _Look.number),
        _Cell(s.position, _Look.number),
        _Cell(data.nameOf(s)),
        _Cell(s.rating1, _Look.score),
        _Cell(s.rating2, _Look.score),
        _Cell(s.exam, _Look.score),
        _Cell(r.total, _Look.strongScore),
        _Cell(r.letter, _Look.strong),
        _Cell(r.gpa, _Look.gpa),
        _Cell(s.credits, _Look.score),
        _Cell(data.statusOf(r)),
      ]);
    }
  }
  subjects.filter = 'A1:K${subjects.rows.length}';
  return _workbook([summary, subjects]);
}

String _escape(String s) => s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    // Control characters are not allowed in XML.
    .replaceAll(RegExp(r'[\x00-\x08\x0B\x0C\x0E-\x1F]'), '');

const String _xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const String _main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const String _rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const String _pkg = 'http://schemas.openxmlformats.org/package/2006';

Uint8List _workbook(List<_Sheet> sheets) {
  final zip = ZipWriter();
  zip.addText(
    '[Content_Types].xml',
    '''
$_xml<Types xmlns="$_pkg/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${[for (var i = 1; i <= sheets.length; i++) '<Override PartName="/xl/worksheets/sheet$i.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'].join()}</Types>''',
  );
  zip.addText(
    '_rels/.rels',
    '$_xml<Relationships xmlns="$_pkg/relationships"><Relationship Id="rId1" Type="$_rel/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  );
  final names = StringBuffer();
  for (final (i, s) in sheets.indexed) {
    if (s.filter == null) continue;
    final range = s.filter!.replaceAllMapped(
      RegExp('([A-Z]+)([0-9]+)'),
      (m) => '\$${m[1]}\$${m[2]}',
    );
    names.write(
      '<definedName name="_xlnm._FilterDatabase" localSheetId="$i" hidden="1">\'${_escape(s.name)}\'!$range</definedName>',
    );
  }
  zip.addText(
    'xl/workbook.xml',
    '$_xml<workbook xmlns="$_main" xmlns:r="$_rel"><sheets>${[for (final (i, s) in sheets.indexed) '<sheet name="${_escape(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>'].join()}</sheets>${names.isEmpty ? '' : '<definedNames>$names</definedNames>'}</workbook>',
  );
  zip.addText(
    'xl/_rels/workbook.xml.rels',
    '$_xml<Relationships xmlns="$_pkg/relationships">${[for (var i = 1; i <= sheets.length; i++) '<Relationship Id="rId$i" Type="$_rel/worksheet" Target="worksheets/sheet$i.xml"/>'].join()}<Relationship Id="rId${sheets.length + 1}" Type="$_rel/styles" Target="styles.xml"/></Relationships>',
  );
  zip.addText('xl/styles.xml', _styles);
  for (final (i, s) in sheets.indexed) {
    zip.addText('xl/worksheets/sheet${i + 1}.xml', _sheetXml(s));
  }
  return zip.finish();
}

String _column(int index) => String.fromCharCode(65 + index);

String _sheetXml(_Sheet sheet) {
  final out = StringBuffer('$_xml<worksheet xmlns="$_main">');
  out.write('<sheetViews><sheetView workbookViewId="0"');
  if (sheet.frozenRow == null) {
    out.write(' showGridLines="0"/>');
  } else {
    final row = sheet.frozenRow!;
    out.write(
      '><pane ySplit="$row" topLeftCell="A${row + 1}" activePane="bottomLeft" '
      'state="frozen"/></sheetView>',
    );
  }
  out.write('</sheetViews><sheetFormatPr defaultRowHeight="16"/><cols>');
  for (final (i, w) in sheet.widths.indexed) {
    out.write('<col min="${i + 1}" max="${i + 1}" width="$w" customWidth="1"/>');
  }
  out.write('</cols><sheetData>');
  for (final (y, row) in sheet.rows.indexed) {
    out.write('<row r="${y + 1}">');
    for (final (x, cell) in row.indexed) {
      final ref = '${_column(x)}${y + 1}';
      final style = cell.look.index;
      final value = cell.value;
      if (value == null) {
        out.write('<c r="$ref" s="$style"/>');
      } else if (value is num) {
        out.write('<c r="$ref" s="$style"><v>$value</v></c>');
      } else {
        out.write(
          '<c r="$ref" s="$style" t="inlineStr"><is><t xml:space="preserve">'
          '${_escape('$value')}</t></is></c>',
        );
      }
    }
    out.write('</row>');
  }
  out.write('</sheetData>');
  if (sheet.filter != null) out.write('<autoFilter ref="${sheet.filter}"/>');
  out.write(
    '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>'
    '<pageSetup paperSize="9" orientation="landscape"/></worksheet>',
  );
  return out.toString();
}

const String _styles =
    '$_xml<styleSheet xmlns="$_main">'
    '<fonts count="5">'
    '<font><sz val="11"/><color rgb="FF07202F"/><name val="Calibri"/><family val="2"/></font>'
    '<font><b/><sz val="16"/><color rgb="FF08263A"/><name val="Calibri"/><family val="2"/></font>'
    '<font><sz val="10"/><color rgb="FF4B6472"/><name val="Calibri"/><family val="2"/></font>'
    '<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>'
    '<font><b/><sz val="11"/><color rgb="FF07202F"/><name val="Calibri"/><family val="2"/></font>'
    '</fonts>'
    '<fills count="3"><fill><patternFill patternType="none"/></fill>'
    '<fill><patternFill patternType="gray125"/></fill>'
    '<fill><patternFill patternType="solid"><fgColor rgb="FF08263A"/><bgColor indexed="64"/></patternFill></fill></fills>'
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>'
    '<border><left/><right/><top/><bottom style="thin"><color rgb="FFD5E0E6"/></bottom><diagonal/></border></borders>'
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
    '<cellXfs count="10">'
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
    '<xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
    '<xf numFmtId="0" fontId="3" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>'
    '<xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>'
    '<xf numFmtId="2" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>'
    '<xf numFmtId="2" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>'
    '<xf numFmtId="0" fontId="4" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>'
    '<xf numFmtId="2" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>'
    '<xf numFmtId="2" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center"/></xf>'
    '</cellXfs>'
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>'
    '</styleSheet>';
