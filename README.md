# Shift

Native **Android** ops desk. Inbox of texts on **this SIM**. Not a marketplace, not a hosted web desk, not a Chrome PWA.

## Phone product

The app you install is `android/`. Kotlin + Jetpack Compose. Incoming and outgoing SMS use the phone’s default SIM (`RECEIVE_SMS` / `READ_SMS` / `SEND_SMS`). There is no WebView and no browser wrapper.

- Opens on **Inbox**
- Four tabs: Inbox / Today / People / Me
- **Off | On | In session** plus **Desk on/off**
- Desk sends on this SIM, then **Take over**
- Fat **Starting / Done** on Inbox and on Today
- People: private CRM flags (never a shared list)
- Today: holds and buffers
- Outcall sheet is opt-in; PIN on Done (demo PIN `0000`)
- Cover / hours text is hours, never a hotel name
- Work line is this SIM. No Twilio number required for native SMS.
- **Me → Assistant model key** is optional, stored on this phone only (never in chat). Desk uses it to screen and book. **Take over** and **Desk off** skip the model. Rules still run with no key.

## Open in the IDE

**Android Studio (best for a plugged-in phone):** File → Open → select the `android/` folder (not the repo root). Let Gradle sync. Then Run ▶ `app` onto the USB device.

**Cursor / VS Code (this repo):** open `shift.code-workspace`, or open the Shift folder. Terminal → Run Task → **Shift: adb install and open**. That builds the debug APK, installs it, and launches `app.shift`. USB debugging must already be on, and `adb devices` must list the phone.

First open on a new machine, if Gradle asks for an SDK:

```bash
# macOS Android Studio default
echo "sdk.dir=$HOME/Library/Android/sdk" > android/local.properties
# Linux
# echo "sdk.dir=$HOME/Android/Sdk" > android/local.properties
```

This Cloud agent cannot see a USB phone. Run those steps on the computer the cable is plugged into.

## Install on a phone (adb)

On a machine with the [Android SDK](https://developer.android.com/studio#command-tools) and a phone in USB debugging (or wireless debugging):

```bash
cd android
# first time only: point Gradle at your SDK
echo "sdk.dir=$HOME/Library/Android/sdk" > local.properties   # macOS
# echo "sdk.dir=$HOME/Android/Sdk" > local.properties        # Linux
./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n app.shift/.MainActivity
```

Allow SMS when Android asks. Texts to this phone’s number land in Inbox. Replies send from this SIM.

This Cloud VM has **no USB** to your phone, so it cannot `adb install` for you. The debug APK is not checked in. There is no Play-signed release in this repo. Do not sideload a random APK from chat.

### Wireless debugging (no USB cable)

On the phone: Settings → Developer options → Wireless debugging → pair.

```bash
adb pair <phone-ip>:<pair-port>
adb connect <phone-ip>:<connect-port>
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

## What this is not

- Not `npm run dev` in Chrome
- Not a PWA / “Add to Home Screen”
- Not a Custom Tab wrapping the Next.js desk
- The Next.js tree in this repo is leftover desk code. It is **not** the phone product.

Paste an assistant key only in **Me** on the phone. Never paste keys into chat. Never take a SkipTheGames password or change that login email.
