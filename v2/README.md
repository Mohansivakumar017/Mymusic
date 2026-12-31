# MyMusic 2.3

An offline Android player for music indexed by Android on this device. The React Native and TypeScript UI talks to a Java foreground service. This is a separate Android application from the original player in the repository root. The two versions can coexist. Their private libraries and settings are separate.

## Installing 2.3

Use the signed distribution ZIP on Android 8 or newer. Install over 2.2.0 with the same signing certificate to keep the app data. The GitHub Actions test APK uses a temporary certificate and cannot replace a separately signed installation. This test build has its own application ID, `in.mohan.mymusic.player`, so it can coexist with 2.1.0 even when built with a different test certificate. On the same phone, use Settings → Export library in the previous app, then Settings → Restore library in MyMusic 2.3. Check that playlists and likes came across before removing anything. The music files stay on the device. Shuffle history and the current queue stay with the old app.

Choose one of nine colors under Settings → App color. Dark mode and Liquid Glass each have their own switch. Try scrolling the library behind the player and navigation bar. Choose Subtle, Balanced or Vivid in Settings → Glass intensity. The dock uses a downsampled blur of the scrolling list, with a curved sampling pattern around floating controls. Layered highlights and tinted surfaces follow the selected accent. The abstract covers only appear when a track has no usable artwork. Devices that cannot draw artwork to a software canvas still show the tinted background. The icons are original music symbols and Lucide icons.

Black removes hue from the entire in-app UI, replacing colorful covers with record graphics. The glass preference is preserved but suspended while Black is selected. Change Dark mode to invert the colors. Return to a color to restore covers and glass. The optional Midnight launcher icon is under Settings → App icon. Inter is bundled by the build with its OFL license.

## Navigation

- Home offers recently played, newly added, favorite and most-played tracks. Use Open on Home to change the launch tab.
- Use the queue icon at the top of Library, the list control inside Now Playing or swipe up on the cover. Drag by the dotted handle or use the up and down buttons.
- Tap the three dots to edit local labels and cover art, check the audio format, import lyrics, or set an A–B loop on the playing song. Local edits do not write to your original audio. Cover files stay inside this installation.
- Use Settings → Sound & automation for optional volume reduction, edge silence detection, Bluetooth resume and the sleep timer fade. Bluetooth resume only listens while the service is alive. The decoder samples short windows and estimates loudness. This does not perform a mastering pass or remove quiet sections in the middle. File support depends on the Android decoder.
- The equalizer stores a custom curve and maps its five ranges onto the available hardware bands.
- Under Playlists, Discovery sorts by low play count and newer additions. Forgotten songs show least recent playback first. Find duplicates in Settings flags matching titles and rounded lengths for manual review. It never deletes anything.
- Order remaining songs in Queue applies one-time artist spacing, discovery, forgotten-first or random ordering. These are manual queue edits, so they override the original spacing. The default full separation mode remains unchanged.
- The home screen widget picker has standard and compact controls. Android launchers may take time to refresh icons or widgets.

## Listening

Grant audio access on first use. Tap a song to begin there, or choose Shuffle all to start a library round. While playing, Shuffle all only rearranges the remaining songs. Selecting a playlist, album, artist, folder or search result starts playback from that collection. Browsing, switching appearance and sorting leave playback alone. The service keeps the library round while a collection is playing.

Full separation starts on. For a fixed library, automatic playback follows a randomly generated order, then cycles through that same order. This gives every song exactly N−1 other songs before it repeats. Turn Full separation off for a newly shuffled order on each pass. That mode plays every ID once per pass and holds the last quarter of the previous round out of the opening quarter. A song can return sooner than N tracks across the boundary.

Using Previous, manually choosing a song, resetting, editing or remixing the queue, Repeat One and changes to the library override automatic ordering. A skip counts as a played selection. Counts reflect starts, not finished tracks. Files with different MediaStore IDs count separately. The service checkpoints position every few seconds and restores paused after a cold start.

Tap the bottom player to expand it. Swipe the artwork left or right to change tracks. Open the song menu to add to a playlist, play next or attach offline text or timed LRC lyrics. Tap a timed lyric to seek. Settings includes folder exclusions, timer, transitions, an equalizer and a backup for playlists, likes, appearance and imported lyrics. Backups reference local media IDs and do not include audio files. Playback history stays local. Media IDs may change if Android rebuilds its library.

Settings → Transitions offers gapless playback where supported and equal-power crossfades of 2, 4, 6 or 8 seconds. The overlap is capped at a third of each track. The player prepares the next song even at the end of a shuffle round without changing the play count. Audio effects, seamless transitions, artwork availability and notifications depend on the device and media.

## Build and verify

From this directory, run the following on Linux with Node 22 or 24, JDK 17 or 21, Android SDK 35 and build tools 34.0.0 installed. Set ANDROID_HOME and JAVA_HOME first.

```sh
bash verify.sh
```

The script installs the locked packages, type-checks the screens, runs the mock bridge smoke test, bundles the UI, runs the Java queue tests and builds app/build/outputs/apk/release/app-release.apk with the parent Gradle wrapper. Run the script after any JS changes. The JS bundle is generated and intentionally excluded from version control. This is an installable personal test build signed with the builder's local Android test key. For updates, retain the original signing key. A new build machine may generate a different certificate. Never commit signing keys.

The smoke test checks navigation and commands with mocked native components. It cannot verify playback on hardware. For device testing use at least five distinct files, skip from the lock screen, switch collections, try all four appearance combinations, restart the app, and check the next tracks in Queue. With headphones, check unplugging, audio focus, crossfade and long screen-off playback. The CI artifact uses an ephemeral test certificate. User distributions must be signed with the retained private key outside the repo. Do not install a CI artifact over an independently signed build.
