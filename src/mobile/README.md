# FraudGuard mobile app

Flutter app for Android and iOS (DIP-30). It uses the same REST API as the web application.

| Feature | Android | iOS | Status |
|---|---|---|---|
| Message check, result with risk level, indicators and advice | yes | yes | done |
| History and sign-in | yes | yes | planned |
| Check of incoming SMS with the user's consent, notification | yes | no: iOS does not let apps read SMS | planned |

## Start

Requirements: Flutter 3.50, Android Studio (Android) or a Mac with Xcode (iOS), and the running backend.

```
cd src/mobile
flutter emulators --launch Medium_Phone_API_37.0
flutter run
```

A debug build uses the backend on the same computer. For a phone connected by USB, forward the port first:

```
adb reverse tcp:8080 tcp:8080
flutter run --dart-define=API_URL=http://localhost:8080
```

Release builds on Android accept only HTTPS: `flutter build apk --dart-define=API_URL=https://<server>`.

## Checks

```
dart format --set-exit-if-changed lib test
flutter analyze
flutter test
```

## Structure

- `lib/api`: requests and data of the API
- `lib/screens`, `lib/widgets`: interface
- `lib/i18n.dart`, `assets/i18n`: English, Russian and Kazakh texts, copied from the web application (a test compares them)
- `lib/storage.dart`: session identifier and language in the encrypted storage of the phone

The app does not save message texts.
