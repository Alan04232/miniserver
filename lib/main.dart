import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

void main() => runApp(const MiniServerApp());

class MiniServerApp extends StatelessWidget {
  const MiniServerApp({super.key});
  @override
  Widget build(BuildContext context) => MaterialApp(
        title: 'MiniServer',
        theme: ThemeData(colorSchemeSeed: Colors.teal, useMaterial3: true),
        home: const ControlPanel(),
        debugShowCheckedModeBanner: false,
      );
}

class ControlPanel extends StatefulWidget {
  const ControlPanel({super.key});
  @override
  State<ControlPanel> createState() => _ControlPanelState();
}

class _ControlPanelState extends State<ControlPanel> {
  static const channel = MethodChannel('dev.miniserver/control');
  final botToken = TextEditingController();
  final aiKey = TextEditingController();
  final chatId = TextEditingController();
  final model = TextEditingController(text: 'openrouter/free');
  final morning = TextEditingController(text: '07:00');
  final evening = TextEditingController(text: '16:30');
  final budget = TextEditingController(text: '6000');
  final status = <String, Object?>{};
  Timer? timer;
  String message = 'Configure the bot and start the service.';
  bool busy = false;
  bool settingsLoaded = false;

  @override
  void initState() {
    super.initState();
    _refresh();
    timer = Timer.periodic(const Duration(seconds: 12), (_) => _refresh());
  }

  @override
  void dispose() {
    timer?.cancel();
    for (final c in [botToken, aiKey, chatId, model, morning, evening, budget]) {
      c.dispose();
    }
    super.dispose();
  }

  Future<void> _refresh() async {
    try {
      final result = await channel.invokeMapMethod<String, Object?>('status');
      if (!mounted || result == null) return;
      setState(() {
        status..clear()..addAll(result);
        if (!settingsLoaded) {
        chatId.text = '${result['chatId'] ?? ''}';
        if (result['model'] is String) {
          model.text = result['model']! as String;
        }
        if (result['morning'] is String) morning.text = result['morning']! as String;
        if (result['evening'] is String) evening.text = result['evening']! as String;
        if (result['budget'] != null) budget.text = '${result['budget']}';
        settingsLoaded = true;
        }
      });
    } catch (_) {
      if (mounted) setState(() => message = 'Status unavailable.');
    }
  }

  Future<void> _act(String method, [Map<String, Object?>? arguments]) async {
    if (busy) return;
    setState(() => busy = true);
    try {
      final result = await channel.invokeMethod<String>(method, arguments);
      if (method == 'importSettings') settingsLoaded = false;
      if (mounted) setState(() => message = result ?? 'Completed');
      await _refresh();
    } on PlatformException catch (e) {
      if (mounted) setState(() => message = '${e.code}: ${e.message}');
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  Future<void> _save() async {
    if ((int.tryParse(chatId.text.trim()) ?? 0) <= 0) {
      setState(() => message = 'Enter a positive Telegram user ID for a private chat.');
      return;
    }
    final n = int.tryParse(budget.text);
    if (n == null || n < 100 || n > 1000000) {
      setState(() => message = 'Daily token budget must be 100–1,000,000.');
      return;
    }
    final timePattern = RegExp(r'^([01]\d|2[0-3]):[0-5]\d$');
    if (!timePattern.hasMatch(morning.text) || !timePattern.hasMatch(evening.text)) {
      setState(() => message = 'Time must be HH:mm (24-hour).');
      return;
    }
    await _act('configure', {
      'botToken': botToken.text.trim(),
      'aiKey': aiKey.text.trim(),
      'chatId': chatId.text.trim(),
      'model': model.text.trim(),
      'morning': morning.text.trim(),
      'evening': evening.text.trim(),
      'budget': n,
    });
    botToken.clear();
    aiKey.clear();
  }

  Widget _field(TextEditingController c, String label,
          {bool secret = false, String? hint, TextInputType? keyboardType}) =>
      Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: TextField(
          controller: c,
          obscureText: secret,
          keyboardType: keyboardType,
          enableSuggestions: !secret,
          autocorrect: !secret,
          decoration: InputDecoration(
            border: const OutlineInputBorder(),
            labelText: label,
            hintText: hint,
          ),
        ),
      );

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: AppBar(title: const Text('MiniServer')),
        body: ListView(
          padding: const EdgeInsets.all(18),
          children: [
            Text('Headless AI + Telegram server',
                style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 8),
            Text('Status: ${status['running'] == true ? 'Running' : 'Stopped'}'),
            Text('Battery: ${status['battery'] ?? 'Unavailable'}%'),
            Text('Charging: ${status['charging'] ?? 'Unknown'}'),
            Text('Temperature: ${status['temperature'] ?? 'Unavailable'} °C'),
            Text('Last heartbeat: ${status['heartbeat'] ?? 'Never'}'),
            Text('Tokens today: ${status['tokens'] ?? 0}'),
            Text('Last error: ${status['error'] ?? 'None'}'),
            const SizedBox(height: 18),
            const Text('Secrets stay on this device. Blank fields preserve saved secrets.'),
            const SizedBox(height: 12),
            _field(botToken, 'Telegram bot token', secret: true),
            _field(aiKey, 'OpenRouter API key', secret: true),
            _field(chatId, 'Authorized Telegram user ID (private chat)', keyboardType: TextInputType.number),
            _field(model, 'OpenRouter model'),
            _field(morning, 'Morning news (Asia/Kolkata)'),
            _field(evening, 'Evening news (Asia/Kolkata)'),
            _field(budget, 'Daily token budget', keyboardType: TextInputType.number),
            FilledButton(onPressed: busy ? null : _save, child: const Text('Save settings')),
            const SizedBox(height: 8),
            Row(children: [
              Expanded(child: FilledButton(
                  onPressed: busy ? null : () => _act('start'),
                  child: const Text('Start server'))),
              const SizedBox(width: 8),
              Expanded(child: OutlinedButton(
                  onPressed: busy ? null : () => _act('stop'),
                  child: const Text('Stop server'))),
            ]),
            TextButton(onPressed: _refresh, child: const Text('Refresh status')),
            TextButton(onPressed: busy ? null : () => _act('exportSettings'),
                child: const Text('Export settings (no credentials)')),
            TextButton(onPressed: busy ? null : () => _act('importSettings'),
                child: const Text('Restore settings (stop server first)')),
            const SizedBox(height: 12),
            SelectableText(message),
            const SizedBox(height: 20),
            const Text('Keep Wi-Fi on. Allow background operation and autostart in Android settings. '
                'A damaged screen and disabled USB debugging still prevent unattended first installation.'),
          ],
        ),
      );
}
