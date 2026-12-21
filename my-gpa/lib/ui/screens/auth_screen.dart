import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../data/auth_repository.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import '../widgets/fields.dart';
import 'start_screen.dart';

String authProblemText(BuildContext context, AuthException e) => switch (e.problem) {
  AuthProblem.usernameTooShort => context.t('auth.usernameShort', [AuthRepository.minUsername]),
  AuthProblem.usernameTaken => context.t('auth.usernameTaken'),
  AuthProblem.passwordTooShort => context.t('auth.passwordShort', [AuthRepository.minPassword]),
  AuthProblem.wrongCredentials => context.t('auth.wrong'),
  AuthProblem.tooManyAttempts => context.t('auth.wait', [
    ((e.retryAfter?.inMilliseconds ?? 30000) / 1000).ceil(),
  ]),
};

/// Sign in, or create a local account. No phone number, no email.
class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _username = TextEditingController();
  final _password = TextEditingController();
  final _repeat = TextEditingController();
  late bool _creating;
  bool _started = false;
  bool _busy = false;
  bool _biometric = false;
  String? _usernameError;
  String? _passwordError;
  String? _repeatError;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    final app = context.readApp;
    _creating = !app.hasAccounts;
    _username.text = app.lastUsername ?? '';
    app.biometricAccount().then((account) {
      if (!mounted || account == null) return;
      setState(() => _biometric = true);
      _useBiometrics();
    });
  }

  @override
  void dispose() {
    _username.dispose();
    _password.dispose();
    _repeat.dispose();
    super.dispose();
  }

  Future<void> _useBiometrics() async {
    if (_busy) return;
    setState(() => _busy = true);
    await context.readApp.signInWithBiometrics();
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _submit() async {
    if (_busy) return;
    setState(() {
      _usernameError = _passwordError = _repeatError = null;
    });
    if (_creating && _password.text != _repeat.text) {
      setState(() => _repeatError = context.t('auth.mismatch'));
      return;
    }
    FocusScope.of(context).unfocus();
    setState(() => _busy = true);
    final app = context.readApp;
    try {
      if (_creating) {
        await app.register(_username.text, _password.text);
      } else {
        await app.signIn(_username.text, _password.text);
      }
      TextInput.finishAutofillContext();
    } on AuthException catch (e) {
      if (!mounted) return;
      setState(() {
        final text = authProblemText(context, e);
        switch (e.problem) {
          case AuthProblem.usernameTooShort || AuthProblem.usernameTaken:
            _usernameError = text;
          case _:
            _passwordError = text;
        }
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _switchMode() => setState(() {
    _creating = !_creating;
    _usernameError = _passwordError = _repeatError = null;
    _password.clear();
    _repeat.clear();
  });

  @override
  Widget build(BuildContext context) {
    final app = context.app;
    final text = Theme.of(context).textTheme;
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: systemBars(Theme.of(context).brightness).copyWith(
        // The top of this page is navy in both themes.
        statusBarIconBrightness: Brightness.light,
        statusBarBrightness: Brightness.dark,
      ),
      child: Scaffold(
        backgroundColor: Navy.deep,
        body: SafeArea(
          bottom: false,
          child: LayoutBuilder(
            builder: (context, box) => SingleChildScrollView(
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: box.maxHeight),
                child: IntrinsicHeight(
                  child: Column(
                    children: [
                      Align(
                        alignment: Alignment.centerRight,
                        child: Padding(
                          padding: const EdgeInsets.only(top: 8, right: 12),
                          child: TextButton.icon(
                            style: TextButton.styleFrom(foregroundColor: Navy.text),
                            onPressed: () =>
                                app.setLocale(app.l10n.isRussian ? L10n.tajik : L10n.russian),
                            icon: const Icon(Icons.language, size: 20),
                            label: Text(app.l10n.isRussian ? 'Тоҷикӣ' : 'Русский'),
                          ),
                        ),
                      ),
                      const SizedBox(height: 4),
                      const Emblem(size: 132),
                      const SizedBox(height: 14),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 32),
                        child: Text(
                          context.t('app.tagline'),
                          textAlign: TextAlign.center,
                          style: text.bodyMedium!.copyWith(color: Navy.textMuted),
                        ),
                      ),
                      const SizedBox(height: 26),
                      const Spacer(),
                      _form(context),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _form(BuildContext context) {
    final app = context.app;
    final text = Theme.of(context).textTheme;
    return Container(
      width: double.infinity,
      padding: EdgeInsets.fromLTRB(20, 26, 20, 20 + MediaQuery.paddingOf(context).bottom),
      decoration: BoxDecoration(
        color: Theme.of(context).brightness == Brightness.dark
            ? context.colors.surface
            : context.colors.background,
        borderRadius: const BorderRadius.vertical(top: Radius.circular(28)),
      ),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 440),
          child: AutofillGroup(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  context.t(_creating ? 'auth.createTitle' : 'auth.signInTitle'),
                  style: text.headlineMedium,
                ),
                const SizedBox(height: 18),
                TextField(
                  key: const ValueKey('username'),
                  controller: _username,
                  autocorrect: false,
                  textInputAction: TextInputAction.next,
                  autofillHints: [_creating ? AutofillHints.newUsername : AutofillHints.username],
                  inputFormatters: [LengthLimitingTextInputFormatter(40)],
                  decoration: InputDecoration(
                    labelText: context.t('auth.username'),
                    errorText: _usernameError,
                    prefixIcon: const Icon(Icons.person_outline),
                  ),
                ),
                const SizedBox(height: 12),
                PasswordField(
                  key: const ValueKey('password'),
                  controller: _password,
                  label: context.t('auth.password'),
                  error: _passwordError,
                  isNew: _creating,
                  action: _creating ? TextInputAction.next : TextInputAction.done,
                  onSubmitted: _creating ? null : _submit,
                ),
                if (_creating) ...[
                  const SizedBox(height: 12),
                  PasswordField(
                    key: const ValueKey('repeat'),
                    controller: _repeat,
                    label: context.t('auth.repeat'),
                    error: _repeatError,
                    isNew: true,
                    action: TextInputAction.done,
                    onSubmitted: _submit,
                  ),
                  const SizedBox(height: 12),
                  Text(context.t('auth.noRecovery'), style: text.bodySmall),
                ],
                const SizedBox(height: 18),
                FilledButton(
                  key: const ValueKey('submit'),
                  onPressed: _busy ? null : _submit,
                  child: _busy
                      ? const SizedBox.square(
                          dimension: 20,
                          child: CircularProgressIndicator(strokeWidth: 2.4),
                        )
                      : Text(context.t(_creating ? 'auth.create' : 'auth.signIn')),
                ),
                if (_biometric && !_creating) ...[
                  const SizedBox(height: 10),
                  OutlinedButton.icon(
                    onPressed: _busy ? null : _useBiometrics,
                    icon: const Icon(Icons.fingerprint),
                    label: Text(context.t('auth.biometric')),
                  ),
                ],
                if (app.hasAccounts || _creating == false) ...[
                  const SizedBox(height: 6),
                  TextButton(
                    onPressed: _busy ? null : _switchMode,
                    child: Text(context.t(_creating ? 'auth.haveAccount' : 'auth.noAccount')),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Used by pages that ask for the password again.
Future<T?> showFormSheet<T>(BuildContext context, WidgetBuilder builder) => showModalBottomSheet<T>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  builder: (context) => Padding(
    padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
    child: SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(kPagePadding, 0, kPagePadding, 24),
      child: builder(context),
    ),
  ),
);
