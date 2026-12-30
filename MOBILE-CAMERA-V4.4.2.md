# ResiTrack ERP 4.4.2 — mobile camera startup and scanner audio

User reports that the HP camera does not open directly and requests audible scanner feedback again. This patch preserves the current design, hidden audio controls, J&T/JY/JX → TikTok store policy, workflow, cloud storage and history.

## Camera changes
- Tapping the bottom Scan navigation now opens the camera view automatically, rather than showing only the text entry until a second camera tap. This is user-triggered; the app does not request the camera when first loading Beranda/login. The close button still stops the camera, and another tap on Scan can reopen it.
- Prefer a native BarcodeDetector only after checking CODE_128 support. On supported phones this path requests the rear camera through getUserMedia and does not wait for the third-party decoder CDN. Video is muted, autoplay and playsInline, uses no microphone, and is never uploaded. Rear-camera selection and explicit camera selection remain supported.
- Unsupported browsers keep pinned html5-qrcode 2.3.8 from the existing CDN. The compatible decoder is prewarmed on the scan gesture when needed, and a compatible-mode option is available in camera settings if native decoding is unreliable. This is not a claim that all devices have a native decoder, or that the compatibility path works offline.
- The old compatibility implementation loaded its decoder before requesting camera permission. That is one observed code-level source of delay, not proof of the exact cause on this user's device.
- Permission/startup wait messages appear rather than silent indefinite loading. Permission denial/busy/missing/insecure/browser errors stay actionable, without automatic denial retry loops or permission bypass. Camera access still depends on the browser/site/OS grant.
- A permission prompt's temporary visibility change is no longer treated as backgrounding an already-ready camera. Once ready, leaving the tab stops it; pagehide/unmount/close also clean up. Native requests canceled before permission resolves stop late streams and do not hold up the next session. Native preview is scrolled into view after mounting.

## Audio changes
- Existing result-only success and duplicate tones remain distinct. Clearer square-wave scanner beeps use a conservative 0.16 gain; errors/warnings remain separate. No success sound is played merely for opening a camera or reading an unsaved result.
- Resume AudioContext synchronously during click/touch-end/pointer/keyboard gestures. A single silent sample primes supporting iOS audio output, without an audible test tone or new visible test/mute control. An interrupted context is resumed on a later gesture, and a hung resume returns a warning rather than waiting forever.
- The camera result area can display audio-blocked/volume guidance. Media volume, silent mode, browser policy and speakers can still prevent audibility; these cannot be forcibly overridden by app code.

## Scope
No SQL, Supabase Auth/RLS, database records, automatic data migration, Binderbyte activation, credentials, provider requests or KasirKita files changed. Original application data, parcel counts, duplicate rules, cloud acknowledgement and old build assets are preserved. The camera improvement does not resolve any outstanding account/email problem or activate live tracking.

## Verification
All twelve simulated suites passed: cloud, legacy camera, password recovery, real-store scan/audio, ERP workflow, package/CSV, prefix attribution, dated home history, operational v4.4, mocked tracking Edge, J&T-to-TikTok rule and new mobile startup/audio. The new suite also passes in UTC and Asia/Jakarta. It covers native capture without CDN, inline rear video/no microphone, callback and cleanup, denied permission without retries, explicit camera/device fallback, cancellation while permission/video is pending, rapid reopen isolation, native format detection/compatible override, synchronous audio resume, silent priming, interrupted context recovery and hidden test/mute controls. Production build passed.

These are mocked simulations and build checks, NOT a real Android/iPhone camera permission/decoding/audio test or pixel comparison. Live mobile/browser behavior, email/login, two-device sync and provider integration remain unverified. The repository installer checks the old entry hash and every patch hash before writing, preserves old assets, and only requests Pages publication. It does not claim successful publication before the build is checked.
