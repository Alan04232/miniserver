import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:miniserver/main.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const channel = MethodChannel('dev.miniserver/control');
  setUp(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, (call) async {
      if (call.method == 'status') {
        return <String, Object?>{
          'running': false,
          'battery': 80,
          'charging': true,
          'temperature': 32.0,
          'heartbeat': 'Never',
          'tokens': 0,
          'budget': 6000,
          'morning': '07:00',
          'evening': '16:30',
          'chatId': '',
          'model': 'openrouter/free',
        };
      }
      return 'OK';
    });
  });
  tearDown(() {
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(channel, null);
  });
  testWidgets('setup screen shows critical controls', (tester) async {
    await tester.pumpWidget(const MiniServerApp());
    await tester.pumpAndSettle();
    expect(find.text('MiniServer'), findsOneWidget);
    expect(find.text('Telegram bot token'), findsOneWidget);
    expect(find.text('OpenRouter API key'), findsOneWidget);
    await tester.scrollUntilVisible(find.text('Start server'), 250);
    expect(find.text('Start server'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
  });
  testWidgets('refresh preserves unsaved configuration edits', (tester) async {
    await tester.pumpWidget(const MiniServerApp());
    await tester.pumpAndSettle();
    final model = find.widgetWithText(TextField, 'OpenRouter model');
    await tester.enterText(model, 'example/model');
    await tester.pump(const Duration(seconds: 12));
    await tester.pumpAndSettle();
    expect(find.text('example/model'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
  });
}
