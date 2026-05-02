# Distribution

Pointer-only reference. If distribution becomes central to the project, split into a dedicated skill.

## Android — Trusted Web Activity (TWA)

A TWA is an Android app that wraps your PWA in a Chrome Custom Tab — same PWA, no separate native codebase. Publish on Play Store.

**Tooling**: [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) is Google's TWA generator.

```bash
npm i -g @bubblewrap/cli
bubblewrap init --manifest https://your-app.example.com/manifest.webmanifest
bubblewrap build
# Signs, outputs APK/AAB
```

Requirements:
- HTTPS
- Digital Asset Links file at `/.well-known/assetlinks.json` proving origin ownership
- Manifest with icons, `start_url`, `display: standalone|fullscreen`

Benefits:
- Same PWA code — no native team
- Push, payments, file APIs all work
- Update the web app, users get the update without a Play Store release

Caveats:
- Reviewer may request a native-looking justification if the app is primarily web
- In-app purchases must use Play Billing (wrapper work required)

## iOS — Capacitor

iOS App Store does not accept TWA-equivalent wrappers. The options:

1. **Web-only install** via Safari A2HS (no App Store presence)
2. **Capacitor** — [capacitorjs.com](https://capacitorjs.com/) — wraps a web app in a WKWebView with a native shell

```bash
npm i @capacitor/core @capacitor/cli
npx cap init
npx cap add ios
npx cap sync
# open in Xcode for signing and deploy
```

Capacitor ships a WKWebView, exposes a plugin bridge, and lets you call native APIs from JS. Not a TWA — the web app is bundled into the IPA. Updating requires an App Store release (though you can ship web updates via a remote-loaded bundle if the app's primary view is a webview to a remote URL, subject to Apple's rules).

Out of scope for this skill — if the user chooses Capacitor, they have enough separate complexity (native build pipelines, Xcode, Apple Developer account, code signing) to warrant a dedicated skill.

## Microsoft Store — PWABuilder

[PWABuilder](https://www.pwabuilder.com/) generates Windows (MSIX), Android, and iOS packages. Microsoft-maintained, easy for Windows distribution. Less necessary for iOS/Android where Bubblewrap/Capacitor cover it.

## Chrome Web Store

Chrome Web Store accepted PWAs in an "Apps" section that was deprecated in 2018 and removed in 2022. Do not target it.

## Suggested path

- Web-only first: ship the PWA, measure install rate via Safari/Chrome A2HS
- Android Play: add Bubblewrap if the market expects app-store presence
- iOS App Store: Capacitor only if (a) monetization via IAP is required or (b) you need native APIs beyond what the web platform exposes
