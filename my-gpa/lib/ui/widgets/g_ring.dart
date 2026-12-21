import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';

/// The "G" of the emblem as a gauge: the ring fills clockwise from the
/// crossbar, and a gold tassel marks the goal.
class GRing extends StatelessWidget {
  const GRing({super.key, required this.gpa, required this.max, this.goal, this.size = 156});

  final double? gpa;
  final double max;
  final double? goal;
  final double size;

  @override
  Widget build(BuildContext context) {
    final still = MediaQuery.disableAnimationsOf(context);
    return Semantics(
      label:
          '${context.t('gpa.overall')}: ${formatGpa(gpa)} ${context.t('gpa.of', [formatGpa(max)])}',
      excludeSemantics: true,
      child: TweenAnimationBuilder<double>(
        tween: Tween(begin: 0, end: gpa ?? 0),
        duration: still ? Duration.zero : const Duration(milliseconds: 700),
        curve: Curves.easeOutCubic,
        builder: (context, value, _) => SizedBox.square(
          dimension: size,
          child: CustomPaint(
            painter: _GRingPainter(
              fraction: gpa == null || max <= 0 ? null : (value / max).clamp(0.0, 1.0),
              goal: goal == null || max <= 0 ? null : (goal! / max).clamp(0.0, 1.0),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  gpa == null ? '–' : formatGpa(value),
                  style: TextStyle(
                    fontFamily: kDisplayFont,
                    fontWeight: FontWeight.w700,
                    fontSize: size * .215,
                    height: 1,
                    color: Navy.text,
                  ),
                ),
                SizedBox(height: size * .055),
                Padding(
                  // Leaves room for the crossbar of the G.
                  padding: EdgeInsets.only(right: size * .2),
                  child: Text(
                    context.t('gpa.of', [formatGpa(max)]),
                    style: TextStyle(
                      fontSize: math.max(11, size * .08),
                      height: 1,
                      color: Navy.textMuted,
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _GRingPainter extends CustomPainter {
  const _GRingPainter({required this.fraction, required this.goal});

  final double? fraction;
  final double? goal;

  /// The ring starts a little below "3 o'clock" and leaves the opening of a G.
  static const double _start = 14 * math.pi / 180;
  static const double _sweep = 298 * math.pi / 180;

  @override
  void paint(Canvas canvas, Size size) {
    final stroke = size.width * .105;
    final radius = size.width / 2 - stroke / 2 - size.width * .035;
    final center = size.center(Offset.zero);
    final rect = Rect.fromCircle(center: center, radius: radius);
    final corner = center + Offset(math.cos(_start), math.sin(_start)) * radius;
    final barStart = corner - Offset(radius * .42, 0);

    Path letter(double part) => Path()
      ..moveTo(barStart.dx, barStart.dy)
      ..lineTo(corner.dx, corner.dy)
      ..arcTo(rect, _start, _sweep * part, false);

    final track = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeJoin = StrokeJoin.round
      ..color = Navy.line;
    canvas.drawPath(letter(1), track);

    if (fraction != null && fraction! > 0) {
      final fill = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..strokeJoin = StrokeJoin.round
        ..shader = const LinearGradient(
          begin: Alignment.bottomLeft,
          end: Alignment.topRight,
          colors: [Navy.tealDeep, Navy.teal, Color(0xFFE6F6F6)],
          stops: [0, .6, 1],
        ).createShader(rect.inflate(stroke));
      canvas.drawPath(letter(fraction!), fill);
    }

    if (goal != null) {
      final angle = _start + _sweep * goal!;
      final direction = Offset(math.cos(angle), math.sin(angle));
      final cord = Paint()
        ..color = Navy.gold
        ..strokeWidth = size.width * .018
        ..strokeCap = StrokeCap.round;
      canvas
        ..drawLine(
          center + direction * (radius - stroke * .62),
          center + direction * (radius + stroke * .62),
          cord,
        )
        ..drawCircle(
          center + direction * (radius + stroke * .62),
          size.width * .026,
          Paint()..color = Navy.gold,
        );
    }
  }

  @override
  bool shouldRepaint(_GRingPainter old) => old.fraction != fraction || old.goal != goal;
}
