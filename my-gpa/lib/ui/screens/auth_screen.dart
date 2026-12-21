import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../data/auth_repository.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import 'start_screen.dart';

String authProblemText(BuildContext context, AuthException e) => switch (e.problem) {
  AuthProblem.usernameTooShort => context.t('auth.usernameShort', [AuthRepository.minUsername]),
  AuthProblem.usernameTaken => context.t('auth.usernameTaken'),
  AuthProblem.unknownUsername => context.t('auth.unknown'),
  AuthProblem.notConfirmed => context.t('auth.notConfirmed'),
};

/// Sign in or create a local account with a username alone: no password, no
/// phone number, no email.
class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _username = TextEditingController();
  late bool _creating;
  bool _started = false;
  bool _busy = false;
  String? _error;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    final app = context.readApp;
    _creating = !app.hasAccounts;
    _username.text = app.lastUsername ?? '';
  }

  @override
  void dispose() {
    _username.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;
    FocusScope.of(context).unfocus();
    setState(() {
      _busy = true;
      _error = null;
    });
    final app = context.readApp;
    try {
      await (_creating ? app.register(_username.text) : app.signIn(_username.text));
    } on AuthException catch (e) {
      if (mounted) setState(() => _error = authProblemText(context, e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _switchMode() => setState(() {
    _creating = !_creating;
    _error = null;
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
                textInputAction: TextInputAction.done,
                inputFormatters: [LengthLimitingTextInputFormatter(40)],
                onSubmitted: (_) => _submit(),
                decoration: InputDecoration(
                  labelText: context.t('auth.username'),
                  errorText: _error,
                  prefixIcon: const Icon(Icons.person_outline),
                ),
              ),
              if (_creating) ...[
                const SizedBox(height: 12),
                Text(context.t('auth.localNote'), style: text.bodySmall),
              ],
              const SizedBox(height: 18),
              FilledButton(
                key: const ValueKey('submit'),
                onPressed: _busy ? null : _submit,
                child: Text(context.t(_creating ? 'auth.create' : 'auth.signIn')),
              ),
              if (app.hasAccounts) ...[
                const SizedBox(height: 6),
                TextButton(
                  key: const ValueKey('switch-mode'),
                  onPressed: _busy ? null : _switchMode,
                  child: Text(context.t(_creating ? 'auth.haveAccount' : 'auth.noAccount')),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// A form in a sheet that moves up with the keyboard.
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
