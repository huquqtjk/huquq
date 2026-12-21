import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../domain/models.dart';

/// Digits with one comma or point.
final List<TextInputFormatter> numberFormatters = [
  FilteringTextInputFormatter.allow(RegExp(r'^\d{0,3}([.,]\d{0,2})?')),
];

const TextInputType numberKeyboard = TextInputType.numberWithOptions(decimal: true);

/// A number field that reports a value only when it is valid.
///
/// Text that is out of range stays visible with an explanation, and the last
/// valid value is kept.
class NumberField extends StatefulWidget {
  const NumberField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.min = 0,
    this.max = 100,
    this.allowEmpty = true,
    this.large = false,
    this.suffix,
    this.action = TextInputAction.next,
    this.onSubmitted,
  });

  final String label;
  final double? value;
  final ValueChanged<double?> onChanged;
  final double min;
  final double max;
  final bool allowEmpty;
  final bool large;
  final String? suffix;
  final TextInputAction action;
  final VoidCallback? onSubmitted;

  @override
  State<NumberField> createState() => _NumberFieldState();
}

class _NumberFieldState extends State<NumberField> {
  late final TextEditingController _controller = TextEditingController(text: _format(widget.value));
  final FocusNode _focus = FocusNode();
  String? _error;

  static String _format(double? v) => v == null ? '' : formatScore(v);

  @override
  void initState() {
    super.initState();
    _focus.addListener(() {
      if (_focus.hasFocus) {
        _controller.selection = TextSelection(baseOffset: 0, extentOffset: _controller.text.length);
      }
    });
  }

  @override
  void didUpdateWidget(NumberField old) {
    super.didUpdateWidget(old);
    // Follow changes made elsewhere (reset, undo), but never fight the typing.
    if (widget.value != old.value && parseNumber(_controller.text) != widget.value) {
      _controller.text = _format(widget.value);
      _error = null;
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    _focus.dispose();
    super.dispose();
  }

  void _changed(String text) {
    String? error;
    if (text.trim().isEmpty) {
      if (widget.allowEmpty) {
        widget.onChanged(null);
      } else {
        error = context.t('field.required');
      }
    } else {
      final value = parseNumber(text);
      if (value == null || value < widget.min || value > widget.max) {
        error = context.t('field.range', [formatScore(widget.min), formatScore(widget.max)]);
      } else {
        widget.onChanged(value);
      }
    }
    if (error != _error) setState(() => _error = error);
  }

  @override
  Widget build(BuildContext context) => TextField(
    controller: _controller,
    focusNode: _focus,
    keyboardType: numberKeyboard,
    inputFormatters: numberFormatters,
    textInputAction: widget.action,
    onSubmitted: widget.onSubmitted == null ? null : (_) => widget.onSubmitted!(),
    textAlign: widget.large ? TextAlign.center : TextAlign.start,
    style: widget.large
        ? const TextStyle(
            fontFamily: kDisplayFont,
            fontWeight: FontWeight.w700,
            fontSize: 24,
            height: 1.2,
          )
        : const TextStyle(fontSize: 16, fontFeatures: kTabular),
    onChanged: _changed,
    decoration: InputDecoration(
      labelText: widget.label,
      hintText: widget.large ? '–' : null,
      floatingLabelAlignment: widget.large
          ? FloatingLabelAlignment.center
          : FloatingLabelAlignment.start,
      floatingLabelBehavior: widget.large ? FloatingLabelBehavior.always : null,
      suffixText: widget.suffix,
      errorText: _error,
    ),
  );
}

/// Credits with minus and plus buttons.
class CreditStepper extends StatelessWidget {
  const CreditStepper({super.key, required this.value, required this.onChanged});

  final double value;
  final ValueChanged<double> onChanged;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    Widget button(IconData icon, String tip, double next) => IconButton(
      tooltip: tip,
      onPressed: next < 0 || next > kMaxCredits ? null : () => onChanged(next),
      icon: Icon(icon),
    );
    return Container(
      decoration: BoxDecoration(
        color: c.surfaceAlt,
        border: Border.all(color: c.line),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          button(Icons.remove, context.t('credits.less'), value - 1),
          SizedBox(
            width: 40,
            child: Text(
              formatScore(value),
              textAlign: TextAlign.center,
              style: const TextStyle(
                fontFamily: kDisplayFont,
                fontWeight: FontWeight.w700,
                fontSize: 18,
              ),
            ),
          ),
          button(Icons.add, context.t('credits.more'), value + 1),
        ],
      ),
    );
  }
}

class PasswordField extends StatefulWidget {
  const PasswordField({
    super.key,
    required this.controller,
    required this.label,
    this.error,
    this.helper,
    this.isNew = false,
    this.action = TextInputAction.next,
    this.onSubmitted,
    this.autofocus = false,
  });

  final TextEditingController controller;
  final String label;
  final String? error;
  final String? helper;
  final bool isNew;
  final TextInputAction action;
  final VoidCallback? onSubmitted;
  final bool autofocus;

  @override
  State<PasswordField> createState() => _PasswordFieldState();
}

class _PasswordFieldState extends State<PasswordField> {
  bool _visible = false;

  /// "Next" on the keyboard must go to the next field, not to the eye.
  final FocusNode _eye = FocusNode(skipTraversal: true);

  @override
  void dispose() {
    _eye.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => TextField(
    controller: widget.controller,
    obscureText: !_visible,
    autofocus: widget.autofocus,
    enableSuggestions: false,
    autocorrect: false,
    textInputAction: widget.action,
    autofillHints: [widget.isNew ? AutofillHints.newPassword : AutofillHints.password],
    onSubmitted: widget.onSubmitted == null ? null : (_) => widget.onSubmitted!(),
    decoration: InputDecoration(
      labelText: widget.label,
      errorText: widget.error,
      helperText: widget.helper,
      prefixIcon: const Icon(Icons.lock_outline),
      suffixIcon: IconButton(
        focusNode: _eye,
        tooltip: context.t(_visible ? 'password.hide' : 'password.show'),
        onPressed: () => setState(() => _visible = !_visible),
        icon: Icon(_visible ? Icons.visibility_off_outlined : Icons.visibility_outlined),
      ),
    ),
  );
}
