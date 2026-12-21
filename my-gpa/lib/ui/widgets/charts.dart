import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';

enum ChartForm { line, columns }

/// One measure over the eight semesters, as a line or as columns.
///
/// Touching the chart selects a semester and shows its value. The forecast is
/// dashed, and the goal is a named reference line.
class SemesterChart extends StatefulWidget {
  const SemesterChart({
    super.key,
    required this.values,
    required this.max,
    required this.format,
    required this.name,
    this.form = ChartForm.line,
    this.predicted = const {},
    this.goal,
    this.height = 190,
  });

  /// Eight values; null where a semester has no results.
  final List<double?> values;
  final double max;
  final String Function(double value) format;

  /// What is plotted, for the legend and for screen readers.
  final String name;
  final ChartForm form;
  final Map<int, double> predicted;
  final double? goal;
  final double height;

  @override
  State<SemesterChart> createState() => _SemesterChartState();
}

class _SemesterChartState extends State<SemesterChart> {
  int? _selected;

  static const double _left = 34;

  void _pick(Offset position, double width) {
    final slot = (width - _left) / widget.values.length;
    final n = ((position.dx - _left) / slot).floor().clamp(0, widget.values.length - 1) + 1;
    final hasValue = widget.values[n - 1] != null || widget.predicted.containsKey(n);
    setState(() => _selected = hasValue ? n : null);
  }

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final text = Theme.of(context).textTheme;
    final n = _selected;
    final real = n == null ? null : widget.values[n - 1];
    final guess = n == null ? null : widget.predicted[n];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          height: 22,
          child: n == null
              ? (widget.predicted.isEmpty && widget.goal == null
                    ? Text(context.t('chart.hint'), style: text.bodySmall)
                    : _legend(context))
              : Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(text: '${context.t('semester.n', [n])}: '),
                      TextSpan(text: widget.format(real ?? guess!), style: text.titleSmall),
                      if (real == null) TextSpan(text: ' (${context.t('chart.forecast')})'),
                    ],
                  ),
                  style: text.bodySmall,
                ),
        ),
        const SizedBox(height: 6),
        LayoutBuilder(
          builder: (context, box) => Semantics(
            label: _describe(context),
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTapDown: (d) => _pick(d.localPosition, box.maxWidth),
              onHorizontalDragUpdate: (d) => _pick(d.localPosition, box.maxWidth),
              child: CustomPaint(
                size: Size(box.maxWidth, widget.height),
                painter: _ChartPainter(
                  values: widget.values,
                  predicted: widget.predicted,
                  max: widget.max,
                  goal: widget.goal,
                  goalLabel: widget.goal == null
                      ? null
                      : '${context.t('goal.title')} ${widget.format(widget.goal!)}',
                  form: widget.form,
                  selected: n,
                  format: widget.format,
                  colors: c,
                  left: _left,
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _legend(BuildContext context) {
    final c = context.colors;
    final style = Theme.of(context).textTheme.bodySmall;
    Widget key(bool dashed) => SizedBox(
      width: 20,
      height: 10,
      child: CustomPaint(painter: _KeyPainter(c.teal, dashed: dashed)),
    );
    return Row(
      children: [
        key(false),
        const SizedBox(width: 6),
        Text(widget.name, style: style),
        if (widget.predicted.isNotEmpty) ...[
          const SizedBox(width: 16),
          key(true),
          const SizedBox(width: 6),
          Flexible(
            child: Text(context.t('chart.forecast'), style: style, overflow: TextOverflow.ellipsis),
          ),
        ],
      ],
    );
  }

  String _describe(BuildContext context) => [
    widget.name,
    for (final (i, v) in widget.values.indexed)
      if (v != null) '${context.t('semester.n', [i + 1])}: ${widget.format(v)}',
  ].join('. ');
}

class _KeyPainter extends CustomPainter {
  const _KeyPainter(this.color, {required this.dashed});

  final Color color;
  final bool dashed;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;
    final y = size.height / 2;
    if (dashed) {
      _dashedLine(canvas, Offset(1, y), Offset(size.width - 1, y), paint, on: 5, off: 5);
    } else {
      canvas.drawLine(Offset(1, y), Offset(size.width - 1, y), paint);
    }
  }

  @override
  bool shouldRepaint(_KeyPainter old) => old.color != color || old.dashed != dashed;
}

void _dashedLine(Canvas canvas, Offset a, Offset b, Paint paint, {double on = 6, double off = 4}) {
  final length = (b - a).distance;
  if (length == 0) return;
  final step = (b - a) / length;
  for (var d = 0.0; d < length; d += on + off) {
    canvas.drawLine(a + step * d, a + step * math.min(d + on, length), paint);
  }
}

class _ChartPainter extends CustomPainter {
  const _ChartPainter({
    required this.values,
    required this.predicted,
    required this.max,
    required this.goal,
    required this.goalLabel,
    required this.form,
    required this.selected,
    required this.format,
    required this.colors,
    required this.left,
  });

  final List<double?> values;
  final Map<int, double> predicted;
  final double max;
  final double? goal;
  final String? goalLabel;
  final ChartForm form;
  final int? selected;
  final String Function(double) format;
  final AppColors colors;
  final double left;

  static const double _bottom = 24;
  static const double _top = 16;

  TextPainter _text(String text, Color color, {FontWeight weight = FontWeight.w400}) => TextPainter(
    text: TextSpan(
      text: text,
      style: TextStyle(
        fontFamily: kBodyFont,
        fontSize: 12,
        fontWeight: weight,
        color: color,
        fontFeatures: kTabular,
      ),
    ),
    textDirection: TextDirection.ltr,
  )..layout();

  @override
  void paint(Canvas canvas, Size size) {
    final plotHeight = size.height - _bottom - _top;
    final slot = (size.width - left) / values.length;
    double x(int semester) => left + slot * (semester - .5);
    double y(double v) => _top + plotHeight * (1 - (v / max).clamp(0.0, 1.0));

    // Grid and value axis.
    final grid = Paint()
      ..color = colors.line
      ..strokeWidth = 1;
    final steps = max == max.roundToDouble() && max <= 5 ? max.round() : 4;
    for (var i = 0; i <= steps; i++) {
      final v = max * i / steps;
      canvas.drawLine(Offset(left, y(v)), Offset(size.width, y(v)), grid);
      final label = _text(
        v == v.roundToDouble() ? '${v.round()}' : v.toStringAsFixed(1),
        colors.textMuted,
      );
      label.paint(canvas, Offset(left - 10 - label.width, y(v) - label.height / 2));
    }
    for (var n = 1; n <= values.length; n++) {
      final label = _text(
        '$n',
        n == selected ? colors.text : colors.textMuted,
        weight: n == selected ? FontWeight.w600 : FontWeight.w400,
      );
      label.paint(canvas, Offset(x(n) - label.width / 2, size.height - label.height));
    }
    if (selected != null && form == ChartForm.line) {
      canvas.drawLine(
        Offset(x(selected!), _top),
        Offset(x(selected!), size.height - _bottom),
        grid..color = colors.textMuted.withValues(alpha: .5),
      );
    }

    final goalPaint = Paint()
      ..color = colors.textMuted
      ..strokeWidth = 1.5;
    void drawGoal() {
      if (goal == null) return;
      _dashedLine(canvas, Offset(left, y(goal!)), Offset(size.width, y(goal!)), goalPaint);
      final label = _text(goalLabel!, colors.text, weight: FontWeight.w500);
      // The label sits at the right end, on the side that the data leaves free.
      final nearby = [
        for (var n = values.length ~/ 2 + 1; n <= values.length; n++) ?(values[n - 1] ?? predicted[n]),
      ];
      final below = nearby.isNotEmpty && nearby.last >= goal!;
      final at = Offset(
        size.width - label.width - 2,
        below ? y(goal!) + 3 : y(goal!) - label.height - 3,
      );
      canvas.drawRect(at & label.size, Paint()..color = colors.surface.withValues(alpha: .85));
      label.paint(canvas, at);
    }

    if (form == ChartForm.columns) {
      _columns(canvas, x, y, slot);
      drawGoal();
    } else {
      drawGoal();
      _line(canvas, x, y);
    }
  }

  void _columns(Canvas canvas, double Function(int) x, double Function(double) y, double slot) {
    final width = math.min(24.0, slot * .56);
    for (final (i, v) in values.indexed) {
      if (v == null) continue;
      final n = i + 1;
      final top = math.min(y(v), y(0) - 1);
      canvas.drawRRect(
        RRect.fromRectAndCorners(
          Rect.fromLTRB(x(n) - width / 2, top, x(n) + width / 2, y(0)),
          topLeft: const Radius.circular(4),
          topRight: const Radius.circular(4),
        ),
        Paint()
          ..color = selected == null || selected == n
              ? colors.teal
              : colors.teal.withValues(alpha: .4),
      );
    }
    final best = _bestIndex();
    if (best != null && selected == null) {
      final label = _text(format(values[best]!), colors.text, weight: FontWeight.w600);
      label.paint(
        canvas,
        Offset(x(best + 1) - label.width / 2, y(values[best]!) - label.height - 2),
      );
    }
  }

  int? _bestIndex() {
    int? best;
    for (final (i, v) in values.indexed) {
      if (v != null && (best == null || v > values[best]!)) best = i;
    }
    return best;
  }

  void _line(Canvas canvas, double Function(int) x, double Function(double) y) {
    final paint = Paint()
      ..color = colors.teal
      ..strokeWidth = 2
      ..strokeCap = StrokeCap.round;
    Offset? last;
    int? lastN;
    for (final (i, v) in values.indexed) {
      if (v == null) continue;
      final point = Offset(x(i + 1), y(v));
      if (last != null) canvas.drawLine(last, point, paint);
      last = point;
      lastN = i + 1;
    }
    var from = last;
    for (final n in predicted.keys.toList()..sort()) {
      if (lastN != null && n < lastN) continue;
      final point = Offset(x(n), y(predicted[n]!));
      if (from != null) _dashedLine(canvas, from, point, paint, on: 5, off: 6);
      from = point;
    }

    void dot(Offset at, {required bool filled}) {
      canvas
        ..drawCircle(at, 6.5, Paint()..color = colors.surface)
        ..drawCircle(at, 4.5, Paint()..color = colors.teal);
      if (!filled) canvas.drawCircle(at, 2.5, Paint()..color = colors.surface);
    }

    for (final (i, v) in values.indexed) {
      if (v != null) dot(Offset(x(i + 1), y(v)), filled: true);
    }
    for (final e in predicted.entries) {
      dot(Offset(x(e.key), y(e.value)), filled: false);
    }
    // Only the latest real value is labelled; touching shows the others.
    if (last != null && selected == null) {
      final label = _text(format(values[lastN! - 1]!), colors.text, weight: FontWeight.w600);
      label.paint(canvas, last - Offset(label.width / 2, label.height + 8));
    }
  }

  @override
  bool shouldRepaint(_ChartPainter old) => true;
}

/// Horizontal bars, for example how many subjects have each letter.
class CountBars extends StatelessWidget {
  const CountBars({super.key, required this.rows});

  final List<(String label, int count)> rows;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final text = Theme.of(context).textTheme;
    final top = rows.fold<int>(1, (m, r) => math.max(m, r.$2));
    return Column(
      children: [
        for (final (label, count) in rows)
          Semantics(
            label: '$label: $count',
            excludeSemantics: true,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 4),
              child: Row(
                children: [
                  SizedBox(width: 34, child: Text(label, style: text.titleSmall)),
                  Expanded(
                    child: LayoutBuilder(
                      builder: (context, box) => Row(
                        children: [
                          if (count > 0)
                            Container(
                              width: math.max(4, (box.maxWidth - 34) * count / top),
                              height: 14,
                              decoration: BoxDecoration(
                                color: c.teal,
                                borderRadius: const BorderRadius.horizontal(
                                  right: Radius.circular(4),
                                ),
                              ),
                            ),
                          const SizedBox(width: 8),
                          Text('$count', style: text.labelMedium),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
