import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:miniserver/main.dart';

// Device-only test: no credentials, API calls, configuration changes or service starts.
void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  testWidgets('real Android channel supplies telemetry without secrets', (tester) async {
    await tester.pumpWidget(const MiniServerApp());
    await tester.pumpAndSettle();
    const channel = MethodChannel('dev.miniserver/control');
    final status = await channel.invokeMapMethod<String, Object?>('status');
    expect(status, isNotNull);
    expect(status!.containsKey('battery'), isTrue);
    expect(status.containsKey('botToken'), isFalse);
    expect(status.containsKey('aiKey'), isFalse);
    expect(find.text('MiniServer'), findsOneWidget);
    await tester.pumpWidget(const SizedBox.shrink());
  });
}
