import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/gpa_engine.dart';
import '../../domain/models.dart';

const double kPagePadding = 16;

/// Widest content column, so that tablets do not stretch the layout.
const double kMaxContentWidth = 640;

/// A scrolling page body with the standard margins.
class PageList extends StatelessWidget {
  const PageList({super.key, required this.children, this.bottom = 28, this.top = 4});

  final List<Widget> children;
  final double bottom;
  final double top;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
        builder: (context, box) {
          final side = box.maxWidth > kMaxContentWidth + 2 * kPagePadding
              ? (box.maxWidth - kMaxContentWidth) / 2
              : kPagePadding;
          return ListView(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: EdgeInsets.fromLTRB(
              side,
              top,
              side,
              bottom + MediaQuery.paddingOf(context).bottom,
            ),
            children: children,
          );
        },
      );
}

/// A surface with a hairline border.
class Panel extends StatelessWidget {
  const Panel({
    super.key,
    required this.child,
    this.padding = const EdgeInsets.all(16),
    this.onTap,
    this.color,
    this.borderColor,
    this.radius = 16,
  });

  final Widget child;
  final EdgeInsetsGeometry padding;
  final VoidCallback? onTap;
  final Color? color;
  final Color? borderColor;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Material(
      color: color ?? c.surface,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(radius),
        side: BorderSide(color: borderColor ?? c.line),
      ),
      child: InkWell(
        onTap: onTap,
        child: Padding(padding: padding, child: child),
      ),
    );
  }
}

/// Heading of a page section, with an optional action on the right.
class SectionHeader extends StatelessWidget {
  const SectionHeader(this.title, {super.key, this.note, this.action, this.onAction});

  final String title;
  final String? note;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.only(top: 26, bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Semantics(header: true, child: Text(title, style: text.titleLarge)),
                if (note != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(note!, style: text.bodySmall),
                  ),
              ],
            ),
          ),
          if (action != null) TextButton(onPressed: onAction, child: Text(action!)),
        ],
      ),
    );
  }
}

/// Square badge with the letter grade. A dash while the subject is unfinished.
class LetterBadge extends StatelessWidget {
  const LetterBadge(this.result, {super.key, this.size = 44});

  final SubjectResult result;
  final double size;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final (fill, ink) = switch (result.status) {
      SubjectStatus.passed => (c.tealSoft, c.text),
      SubjectStatus.failed => (c.redSoft, c.text),
      SubjectStatus.inProgress => (c.goldSoft, c.goldText),
      SubjectStatus.empty => (c.surfaceAlt, c.textMuted),
    };
    return Container(
      width: size,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: fill, borderRadius: BorderRadius.circular(size * .27)),
      child: result.letter == null
          ? Icon(
              result.status == SubjectStatus.empty ? Icons.remove : Icons.more_horiz,
              size: size * .5,
              color: ink,
            )
          : Text(
              result.letter!,
              style: TextStyle(
                fontFamily: 'Montserrat',
                fontWeight: FontWeight.w700,
                fontSize: size * .4,
                color: ink,
              ),
            ),
    );
  }
}

String statusText(BuildContext context, SubjectStatus status) => context.t(switch (status) {
      SubjectStatus.passed => 'status.passed',
      SubjectStatus.failed => 'status.failed',
      SubjectStatus.inProgress => 'status.inProgress',
      SubjectStatus.empty => 'status.empty',
    });

IconData statusIcon(SubjectStatus status) => switch (status) {
      SubjectStatus.passed => Icons.check_circle,
      SubjectStatus.failed => Icons.cancel,
      SubjectStatus.inProgress => Icons.timelapse,
      SubjectStatus.empty => Icons.radio_button_unchecked,
    };

Color statusColor(AppColors c, SubjectStatus status) => switch (status) {
      SubjectStatus.passed => c.teal,
      SubjectStatus.failed => c.red,
      SubjectStatus.inProgress => c.gold,
      SubjectStatus.empty => c.textMuted,
    };

class StatusLabel extends StatelessWidget {
  const StatusLabel(this.status, {super.key});

  final SubjectStatus status;

  @override
  Widget build(BuildContext context) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(statusIcon(status), size: 16, color: statusColor(context.colors, status)),
          const SizedBox(width: 6),
          Flexible(
            child: Text(
              statusText(context, status),
              style: Theme.of(context).textTheme.labelMedium,
            ),
          ),
        ],
      );
}

/// The typed name, or "Subject N" while the student has not named it.
String subjectName(BuildContext context, Subject s) =>
    s.name.trim().isEmpty ? context.t('subject.untitled', [s.position]) : s.name.trim();

/// A number with a caption under it.
class StatValue extends StatelessWidget {
  const StatValue({super.key, required this.value, required this.label, this.onNavy = false});

  final String value;
  final String label;
  final bool onNavy;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          value,
          style: text.headlineSmall!.copyWith(color: onNavy ? Navy.text : null, height: 1.15),
        ),
        const SizedBox(height: 2),
        Text(
          label,
          style: text.bodySmall!.copyWith(
            color: onNavy ? Navy.textMuted : null,
            height: 1.25,
          ),
        ),
      ],
    );
  }
}

/// Message for an empty place, with what to do next.
class EmptyNote extends StatelessWidget {
  const EmptyNote({super.key, required this.icon, required this.text, this.action, this.onAction});

  final IconData icon;
  final String text;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) => Panel(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, color: context.colors.textMuted),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(text),
                  if (action != null)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: TextButton(
                        style: TextButton.styleFrom(padding: EdgeInsets.zero),
                        onPressed: onAction,
                        child: Text(action!),
                      ),
                    ),
                ],
              ),
            ),
          ],
        ),
      );
}

/// Highlighted note, used for the unconfirmed formula and for warnings.
class NoticePanel extends StatelessWidget {
  const NoticePanel({
    super.key,
    required this.icon,
    required this.title,
    required this.text,
    this.action,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String text;
  final String? action;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    return Panel(
      color: c.goldSoft,
      borderColor: c.gold.withValues(alpha: .45),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: c.goldText),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: Theme.of(context).textTheme.titleSmall),
                const SizedBox(height: 2),
                Text(text, style: Theme.of(context).textTheme.bodySmall!.copyWith(color: c.text)),
                if (action != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: TextButton(
                      style: TextButton.styleFrom(
                        padding: EdgeInsets.zero,
                        foregroundColor: c.goldText,
                      ),
                      onPressed: onAction,
                      child: Text(action!),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Rows of a settings-like list inside one panel.
class PanelGroup extends StatelessWidget {
  const PanelGroup({super.key, required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) => Panel(
        padding: EdgeInsets.zero,
        child: Column(
          children: [
            for (final (i, child) in children.indexed) ...[
              if (i > 0) const Divider(indent: 16, endIndent: 16),
              child,
            ],
          ],
        ),
      );
}

void showMessage(BuildContext context, String text, {String? action, VoidCallback? onAction}) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(
      SnackBar(
        content: Text(text),
        duration: Duration(seconds: action == null ? 3 : 6),
        action: action == null ? null : SnackBarAction(label: action, onPressed: onAction!),
      ),
    );
}

/// Yes/no question. The destructive button is red.
Future<bool> confirm(
  BuildContext context, {
  required String title,
  required String text,
  required String yes,
  bool destructive = false,
}) async =>
    await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(title),
        content: Text(text),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: Text(context.t('common.cancel')),
          ),
          FilledButton(
            style: destructive
                ? FilledButton.styleFrom(
                    backgroundColor: context.colors.red,
                    foregroundColor: Theme.of(context).colorScheme.onError,
                  )
                : null,
            onPressed: () => Navigator.pop(context, true),
            child: Text(yes),
          ),
        ],
      ),
    ) ??
    false;

Future<T?> pushPage<T>(BuildContext context, Widget page) =>
    Navigator.of(context).push<T>(MaterialPageRoute<T>(builder: (_) => page));
