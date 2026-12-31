package in.mohan.mymusic;

import android.app.*;
import android.content.*;
import android.database.ContentObserver;
import android.graphics.*;
import android.media.*;
import android.media.audiofx.Equalizer;
import android.media.session.*;
import android.os.*;
import com.facebook.react.bridge.Promise;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

public final class Playback extends Service {
  public final class Link extends Binder {
    Playback get() {
      return Playback.this;
    }
  }

  public IBinder onBind(Intent intent) {
    return new Link();
  }

  final Handler ui = new Handler(Looper.getMainLooper());
  final ExecutorService io = Executors.newSingleThreadExecutor();
  final Cycle q = new Cycle(new Random());
  final Cycle libraryRound = new Cycle(new Random());
  boolean observing;

  interface Listener {
    void state();

    void clock(int position);
  }

  Listener listener;
  final Runnable changed =
      () -> {
        if (listener != null) listener.state();
      };

  void notifyState() {
    ui.removeCallbacks(changed);
    ui.postDelayed(changed, 25);
  }

  final ExecutorService audioIO = Executors.newSingleThreadExecutor();
  final ExecutorService writes = Executors.newSingleThreadExecutor();
  final Map<String, AudioProbe.Levels> levels = new HashMap<>();
  final Set<String> probing = new HashSet<>();
  JSONObject lastPlayed = new JSONObject(), monthly = new JSONObject();
  String month = "";
  long monthMs, lastClock;
  boolean normalize, trim, bluetooth, gentle = true;
  int loopA = -1, loopB = -1;
  double[] custom = {0, 0, 0, 0, 0};
  final AudioDeviceCallback devices =
      new AudioDeviceCallback() {
        boolean initialized;

        public void onAudioDevicesAdded(AudioDeviceInfo[] added) {
          if (!initialized) {
            initialized = true;
            return;
          }
          if (bluetooth && !playing && !id.isEmpty() && !dead)
            for (AudioDeviceInfo device : added)
              if (device.isSink()
                  && (device.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP
                      || device.getType() == 26)) {
                play();
                break;
              }
        }
      };

  void sample(String key) {
    if ((!normalize && !trim)
        || levels.containsKey(key)
        || !songs.containsKey(key)
        || !probing.add(key)) return;
    int ms = songs.get(key).optInt("duration");
    audioIO.execute(
        () -> {
          try {
            AudioProbe.Levels l = AudioProbe.inspect(this, Catalog.uri(key), ms);
            ui.post(
                () -> {
                  if (dead) return;
                  levels.put(key, l);
                  probing.remove(key);
                  if (key.equals(id) && ready && !inFade) {
                    if (trim && l.start > position() + 150 && position() < 1800)
                      deck.seekTo(l.start, MediaPlayer.SEEK_CLOSEST);
                    volume(deck, key, 1);
                  }
                  if (key.equals(nextId) && followingReady && !inFade && trim && l.start > 0)
                    following.seekTo(l.start, MediaPlayer.SEEK_CLOSEST);
                });
          } catch (Exception ignored) {
            ui.post(() -> probing.remove(key));
          }
        });
  }

  void volume(MediaPlayer player, String key, float factor) {
    if (player == null) return;
    AudioProbe.Levels l = levels.get(key);
    if (normalize && l != null) factor *= l.gain;
    if (gentle && deadline > 0)
      factor *= Math.min(1, Math.max(0, deadline - System.currentTimeMillis()) / 15000f);
    player.setVolume(factor, factor);
  }

  void updateMonth() {
    String m = new java.text.SimpleDateFormat("yyyy-MM", Locale.ROOT).format(new Date());
    if (!month.equals(m)) {
      month = m;
      monthMs = monthly.optLong(month);
    }
  }

  int catalogVersion;
  // Android may send several events for one album. Scan once when writes settle.
  final Runnable refresh =
      () -> {
        if (this.dead) return;
        io.execute(
            () -> {
              try {
                var updated = Catalog.scan(this);
                ui.post(
                    () -> {
                      if (!this.dead) {
                        songs = updated;
                        syncLibrary();
                        catalogVersion++;
                        notifyState();
                      }
                    });
              } catch (Exception ignored) {
              }
            });
      };
  final ContentObserver changes =
      new ContentObserver(ui) {
        @Override
        public void onChange(boolean self) {
          ui.removeCallbacks(refresh);
          ui.postDelayed(refresh, 1200);
        }
      };
  final ArrayList<String> recent = new ArrayList<>(),
      excluded = new ArrayList<>(),
      scope = new ArrayList<>();
  Map<String, JSONObject> songs = new LinkedHashMap<>();
  final AudioAttributes attrs =
      new AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_MEDIA)
          .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
          .build();
  SharedPreferences prefs;
  AudioManager audio;
  AudioFocusRequest focus;
  MediaSession session;
  MediaPlayer deck, following;
  Equalizer eq;
  JSONObject counts = new JSONObject();
  String id = "", nextId = "", source = "All songs", preset = "Flat", error = "";
  boolean ready,
      playing,
      autoResume,
      followingReady,
      inFade,
      foreground,
      dead,
      all = true,
      repeatOne;
  int resumeAt, fadeSeconds, rev = 1, failures;
  long deadline, listenMs, lastTick;
  Bitmap art;
  static final String CHANNEL = "playback";
  final BroadcastReceiver noisy =
      new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
          pause();
        }
      };

  public void onCreate() {
    super.onCreate();
    prefs = getSharedPreferences("player", 0);
    try {
      JSONObject s = new JSONObject(prefs.getString("snapshot", "{}"));
      normalize = s.optBoolean("normalize");
      trim = s.optBoolean("trim");
      bluetooth = s.optBoolean("bluetooth");
      gentle = s.optBoolean("gentle", true);
      if (s.optJSONObject("lastPlayed") != null) lastPlayed = s.optJSONObject("lastPlayed");
      if (s.optJSONObject("monthly") != null) monthly = s.optJSONObject("monthly");
      JSONArray eqData = s.optJSONArray("custom");
      if (eqData != null) for (int i = 0; i < 5; i++) custom[i] = eqData.optDouble(i, 0);
      q.played.addAll(Catalog.list(s.optJSONArray("played")));
      q.left.addAll(Catalog.list(s.optJSONArray("left")));
      libraryRound.left.addAll(Catalog.list(s.optJSONArray("mainLeft")));
      libraryRound.played.addAll(Catalog.list(s.optJSONArray("mainPlayed")));
      libraryRound.pass = s.optInt("mainPass", 1);
      q.pass = s.optInt("pass", 1);
      q.strict = s.optBoolean("strict", true);
      q.shuffled = s.optBoolean("shuffle", true);
      recent.addAll(Catalog.list(s.optJSONArray("recent")));
      excluded.addAll(Catalog.list(s.optJSONArray("excluded")));
      scope.addAll(Catalog.list(s.optJSONArray("scope")));
      all = s.optBoolean("all", true);
      source = s.optString("source", "All songs");
      id = s.optString("id", "");
      counts = s.optJSONObject("counts");
      if (counts == null) counts = new JSONObject();
      fadeSeconds = s.optInt("fade", 0);
      preset = s.optString("preset", "Flat");
      listenMs = prefs.getLong("listen", 0);
      resumeAt = prefs.getInt("position", 0);
    } catch (Exception ignored) {
    }
    updateMonth();
    monthMs = Math.max(monthMs, prefs.getLong("ms-" + month, 0));
    audio = getSystemService(AudioManager.class);
    audio.registerAudioDeviceCallback(devices, ui);
    focus =
        new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(attrs)
            .setOnAudioFocusChangeListener(
                change -> {
                  if (change == AudioManager.AUDIOFOCUS_GAIN) {
                    if (autoResume) play();
                  } else if (playing) {
                    boolean temp = change != AudioManager.AUDIOFOCUS_LOSS;
                    suspend(temp);
                  } else if (change == AudioManager.AUDIOFOCUS_LOSS) autoResume = false;
                })
            .build();
    if (Build.VERSION.SDK_INT >= 33)
      registerReceiver(
          noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY), RECEIVER_NOT_EXPORTED);
    else registerReceiver(noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
    getSystemService(NotificationManager.class)
        .createNotificationChannel(
            new NotificationChannel(CHANNEL, "Music", NotificationManager.IMPORTANCE_LOW));
    session = new MediaSession(this, "MyMusic");
    session.setSessionActivity(Widget.launch(this));
    session.setCallback(
        new MediaSession.Callback() {
          public void onPlay() {
            play();
          }

          public void onPause() {
            pause();
          }

          public void onSkipToNext() {
            advance();
          }

          public void onSkipToPrevious() {
            previous();
          }

          public void onSeekTo(long p) {
            seek((int) p);
          }

          public void onStop() {
            pause();
            stopForeground(STOP_FOREGROUND_REMOVE);
            stopSelf();
          }
        });
    ui.post(tick);
  }

  ArrayList<String> library() {
    ArrayList<String> ids = new ArrayList<>();
    for (JSONObject t : songs.values())
      if (!excluded.contains(t.optString("folder"))) ids.add(t.optString("id"));
    return ids;
  }

  void syncLibrary() {
    List<String> visible = library();
    if (!all) {
      scope.retainAll(new HashSet<>(visible));
      libraryRound.reconcile(visible);
      if (scope.isEmpty()) {
        all = true;
        source = "All songs";
        q.copyRound(libraryRound);
      }
    }
    q.reconcile(all ? visible : scope);
    if (!visible.contains(id) && !id.isEmpty()) {
      pause();
      release();
      id = "";
      resumeAt = 0;
      art = null;
      session.setActive(false);
      getSystemService(NotificationManager.class).cancel(17);
      Widget.render(this, "MyMusic", false);
    }
    if (!id.isEmpty() && art == null) readArt();
    if (following == null || !nextId.equals(q.peek())) plan();
    save();
  }

  void scan(Promise promise) {
    io.execute(
        () -> {
          try {
            var result = Catalog.scan(this);
            String json = new JSONArray(result.values()).toString();
            ui.post(
                () -> {
                  if (dead) return;
                  if (!observing)
                    try {
                      getContentResolver().registerContentObserver(Catalog.AUDIO, true, changes);
                      observing = true;
                    } catch (SecurityException ignored) {
                    }
                  songs = result;
                  syncLibrary();
                  promise.resolve(json);
                });
          } catch (Exception e) {
            promise.reject("scan", e);
          }
        });
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    if (intent != null && intent.getAction() != null) {
      show(true);
      Runnable run =
          () -> {
            switch (intent.getAction()) {
              case "next":
                advance();
                break;
              case "prev":
                previous();
                break;
              default:
                if (playing) pause();
                else play();
            }
            if (!playing) {
              stopForeground(STOP_FOREGROUND_DETACH);
              foreground = false;
              stopSelf();
            }
          };
      if (songs.isEmpty())
        io.execute(
            () -> {
              try {
                var result = Catalog.scan(this);
                ui.post(
                    () -> {
                      if (!dead) {
                        songs = result;
                        syncLibrary();
                        run.run();
                      }
                    });
              } catch (Exception e) {
                ui.post(
                    () -> {
                      stopForeground(STOP_FOREGROUND_REMOVE);
                      stopSelf();
                    });
              }
            });
      else run.run();
    }
    return START_NOT_STICKY;
  }

  int position() {
    try {
      return ready ? deck.getCurrentPosition() : resumeAt;
    } catch (Exception e) {
      return resumeAt;
    }
  }

  int duration() {
    try {
      return ready
          ? deck.getDuration()
          : songs.containsKey(id) ? songs.get(id).optInt("duration") : 0;
    } catch (Exception e) {
      return 0;
    }
  }

  void checkpoint() {
    prefs
        .edit()
        .putLong("ms-" + month, monthMs)
        .putInt("position", position())
        .putLong("listen", listenMs)
        .apply();
  }

  JSONObject snapshot() throws JSONException {
    monthly.put(month, monthMs);
    return new JSONObject()
        .put("normalize", normalize)
        .put("trim", trim)
        .put("bluetooth", bluetooth)
        .put("gentle", gentle)
        .put("lastPlayed", copy(lastPlayed))
        .put("monthly", copy(monthly))
        .put("custom", new JSONArray(custom))
        .put("played", new JSONArray(q.played))
        .put("left", new JSONArray(q.left))
        .put("shuffle", q.shuffled)
        .put("pass", q.pass)
        .put("strict", q.strict)
        .put("recent", new JSONArray(recent))
        .put("mainLeft", new JSONArray(libraryRound.left))
        .put("mainPlayed", new JSONArray(libraryRound.played))
        .put("mainPass", libraryRound.pass)
        .put("excluded", new JSONArray(excluded))
        .put("scope", new JSONArray(scope))
        .put("all", all)
        .put("source", source)
        .put("id", id)
        .put("counts", copy(counts))
        .put("fade", fadeSeconds)
        .put("preset", preset);
  }

  static JSONObject copy(JSONObject source) throws JSONException {
    JSONObject out = new JSONObject();
    for (Iterator<String> it = source.keys(); it.hasNext(); ) {
      String k = it.next();
      out.put(k, source.get(k));
    }
    return out;
  }

  void save() {
    rev++;
    checkpoint();
    try {
      JSONObject data = snapshot();
      writes.execute(() -> prefs.edit().putString("snapshot", data.toString()).apply());
    } catch (Exception ignored) {
    }
  }

  JSONObject dispatch(String cmd, JSONObject a) throws Exception {
    String pick = a.optString("id");
    switch (cmd) {
      case "select":
      case "shuffle":
        boolean global = a.optBoolean("all", true);
        ArrayList<String> ids = global ? library() : Catalog.list(a.optJSONArray("ids"));
        ids.retainAll(new HashSet<>(library()));
        if (ids.isEmpty()) break;
        if (global != all || (!global && !new HashSet<>(scope).equals(new HashSet<>(ids)))) {
          if (all) libraryRound.copyRound(q);
          if (global) q.copyRound(libraryRound);
          else {
            q.played.clear();
            q.left.clear();
            q.pass = 1;
            if (ids.contains(id)) q.select(id);
          }
        }
        all = global;
        scope.clear();
        if (!all) scope.addAll(ids);
        source = a.optString("name", "All songs");
        q.reconcile(ids);
        if (cmd.equals("shuffle")) {
          repeatOne = false;
          q.mix();
          plan();
          if (!playing || !ids.contains(id)) advance();
          else save();
        } else if (ids.contains(pick)) {
          q.select(pick);
          if (!q.shuffled) {
            ids.removeAll(new HashSet<>(q.played));
            q.left.clear();
            q.left.addAll(ids);
          }
          load(pick, 0, true);
        }
        break;
      case "toggle":
        if (playing) pause();
        else play();
        break;
      case "mix":
        if (q.shuffled) {
          q.shuffled = false;
          q.left.sort(
              Comparator.comparing(k -> songs.get(k).optString("title").toLowerCase(Locale.ROOT)));
        } else q.mix();
        plan();
        save();
        break;
      case "repeat":
        repeatOne = !repeatOne;
        plan();
        save();
        break;
      case "next":
        advance();
        break;
      case "prev":
        previous();
        break;
      case "seek":
        seek(a.optInt("value"));
        break;
      case "move":
        q.move(a.optInt("from"), a.optInt("to"));
        plan();
        save();
        break;
      case "jump":
        if (q.left.contains(pick)) {
          q.select(pick);
          load(pick, 0, true);
        }
        break;
      case "reset":
        q.played.clear();
        q.left.clear();
        q.pass = 1;
        q.shuffled = true;
        if (!id.isEmpty()) q.select(id);
        syncLibrary();
        break;
      case "strict":
        q.strict = !q.strict;
        if (q.left.isEmpty()) plan();
        save();
        break;
      case "options":
        normalize = a.optBoolean("normalize", normalize);
        trim = a.optBoolean("trim", trim);
        bluetooth = a.optBoolean("bluetooth", bluetooth);
        gentle = a.optBoolean("gentle", gentle);
        sample(id);
        plan();
        save();
        break;
      case "loop":
        loopA = a.optInt("start", -1);
        loopB = a.optInt("end", -1);
        if (loopB >= 0 && loopB <= loopA + 300) loopB = -1;
        if (loopA >= 0 && loopB > loopA) seek(loopA);
        plan();
        break;
      case "reorder":
        ArrayList<String> ordered = Catalog.list(a.optJSONArray("ids"));
        if (ordered.size() == q.left.size()
            && new HashSet<>(ordered).equals(new HashSet<>(q.left))) {
          q.left.clear();
          q.left.addAll(ordered);
          plan();
          save();
        }
        break;
      case "timer":
        if (ready && !inFade && a.optInt("value") == 0) {
          deadline = 0;
          volume(deck, id, 1);
        }
        deadline =
            a.optInt("value") > 0 ? System.currentTimeMillis() + 60000L * a.optInt("value") : 0;
        break;
      case "fade":
        fadeSeconds = a.optInt("value");
        plan();
        save();
        break;
      case "eq":
        JSONArray bands = a.optJSONArray("bands");
        if (bands != null)
          for (int i = 0; i < 5; i++) custom[i] = Math.max(-12, Math.min(12, bands.optDouble(i)));
        preset = a.optString("value");
        equalize();
        save();
        break;
      case "exclude":
        excluded.clear();
        excluded.addAll(Catalog.list(a.optJSONArray("folders")));
        syncLibrary();
        break;
    }
    JSONObject state =
        new JSONObject()
            .put("catalogVersion", catalogVersion)
            .put("rev", rev)
            .put("id", id)
            .put("position", position())
            .put("duration", duration())
            .put("playing", playing)
            .put("repeat", repeatOne)
            .put("timer", deadline)
            .put("loopA", loopA)
            .put("loopB", loopB)
            .put("month", month)
            .put("monthMs", monthMs)
            .put("listen", listenMs)
            .put("error", error);
    error = "";
    if (a.optInt("rev", -1) != rev) state.put("queue", snapshot());
    return state;
  }

  void advance() {
    if (playing && ready && !repeatOne && followingReady && nextId.equals(q.peek())) {
      finishTrack();
      return;
    }
    String song = q.take();
    if (song == null) {
      pause();
      return;
    }
    load(song, 0, true);
  }

  void previous() {
    if (position() > 3500 || recent.size() < 2) {
      seek(0);
      return;
    }
    String last = recent.get(1);
    if (songs.containsKey(last) && !excluded.contains(songs.get(last).optString("folder")))
      load(last, 0, true);
    else seek(0);
  }

  void seek(int p) {
    resumeAt = Math.max(0, Math.min(p, duration()));
    if (ready) {
      deck.seekTo(resumeAt, MediaPlayer.SEEK_CLOSEST);
      if (inFade) plan();
    }
    checkpoint();
    publish();
  }

  MediaPlayer create(String song) throws Exception {
    MediaPlayer p = new MediaPlayer();
    try {
      p.setAudioAttributes(attrs);
      p.setWakeMode(this, PowerManager.PARTIAL_WAKE_LOCK);
      p.setDataSource(this, Catalog.uri(song));
      p.setOnErrorListener(
          (bad, w, e) -> {
            if (bad == deck)
              ui.post(
                  () -> {
                    if (deck == bad) failed();
                  });
            else if (bad == following) clearNext();
            return true;
          });
      p.setOnCompletionListener(
          done -> {
            if (deck == done && playing) finishTrack();
          });
      return p;
    } catch (Exception e) {
      p.release();
      throw e;
    }
  }

  void failed() {
    error = "Could not play this file";
    release();
    if (++failures >= Math.min(5, q.left.size() + q.played.size())) {
      pause();
      failures = 0;
    } else
      ui.postDelayed(
          () -> {
            if (playing) advance();
          },
          200);
  }

  void remember() {
    if (!all) libraryRound.select(id);
    recent.remove(id);
    recent.add(0, id);
    if (recent.size() > 200) recent.remove(200);
    try {
      lastPlayed.put(id, System.currentTimeMillis());
      counts.put(id, counts.optInt(id) + 1);
    } catch (Exception ignored) {
    }
    readArt();
    save();
  }

  void readArt() {
    String key = id;
    JSONObject t = songs.get(key);
    if (t == null) return;
    art = null;
    io.execute(
        () -> {
          try (java.io.InputStream stream =
              getContentResolver().openInputStream(android.net.Uri.parse(t.optString("art")))) {
            BitmapFactory.Options opt = new BitmapFactory.Options();
            opt.inSampleSize = 2;
            Bitmap bitmap = BitmapFactory.decodeStream(stream, null, opt);
            if (bitmap != null)
              ui.post(
                  () -> {
                    if (!dead && id.equals(key)) {
                      art = bitmap;
                      publish();
                    }
                  });
          } catch (Exception ignored) {
          }
        });
  }

  void load(String song, int at, boolean count) {
    if (!songs.containsKey(song)) return;
    release();
    id = song;
    loopA = loopB = -1;
    sample(id);
    resumeAt = at;
    if (count) remember();
    else readArt();
    if (!begin()) return;
    try {
      deck = create(id);
      deck.setOnPreparedListener(
          p -> {
            if (p != deck) return;
            ready = true;
            failures = 0;
            if (resumeAt == 0 && trim && levels.containsKey(id)) resumeAt = levels.get(id).start;
            if (resumeAt > 0) p.seekTo(resumeAt, MediaPlayer.SEEK_CLOSEST);
            volume(p, id, 1);
            equalize();
            if (playing) p.start();
            plan();
            publish();
          });
      deck.prepareAsync();
    } catch (Exception e) {
      failed();
    }
  }

  boolean begin() {
    autoResume = false;
    try {
      startForegroundService(new Intent(this, Playback.class));
      playing = true;
      session.setActive(true);
      show(true);
      if (audio.requestAudioFocus(focus) != AudioManager.AUDIOFOCUS_REQUEST_GRANTED) {
        pause();
        error = "Audio is in use";
        return false;
      }
      lastTick = SystemClock.elapsedRealtime();
      publish();
      return true;
    } catch (Exception e) {
      playing = false;
      error = "Open MyMusic to resume playback";
      return false;
    }
  }

  void play() {
    if (playing) return;
    if (id.isEmpty() || !songs.containsKey(id)) {
      advance();
      return;
    }
    if (deck == null) {
      load(id, resumeAt, false);
      return;
    }
    if (begin() && ready) {
      if (!inFade) volume(deck, id, 1);
      deck.start();
      if (inFade && followingReady) following.start();
    }
  }

  void pause() {
    suspend(false);
  }

  void suspend(boolean temporary) {
    autoResume = temporary;
    if (ready && deck.isPlaying()) deck.pause();
    if (inFade && followingReady && following.isPlaying()) following.pause();
    playing = false;
    checkpoint();
    if (foreground) {
      publish();
      if (!temporary) {
        stopForeground(STOP_FOREGROUND_DETACH);
        foreground = false;
      }
    }
    if (!temporary) audio.abandonAudioFocusRequest(focus);
  }

  void clearNext() {
    if (ready)
      try {
        deck.setNextMediaPlayer(null);
        volume(deck, id, 1);
      } catch (Exception ignored) {
      }
    if (following != null) {
      following.release();
      following = null;
    }
    inFade = followingReady = false;
  }

  void release() {
    clearNext();
    if (eq != null) {
      eq.release();
      eq = null;
    }
    if (deck != null) deck.release();
    deck = null;
    ready = false;
  }

  void plan() {
    clearNext();
    if (!ready || repeatOne || loopB > 0 || q.peek() == null) return;
    try {
      nextId = q.peek();
      sample(nextId);
      following = create(nextId);
      following.setOnPreparedListener(
          p -> {
            if (p != following || !ready) return;
            followingReady = true;
            if (trim && levels.containsKey(nextId) && levels.get(nextId).start > 0)
              p.seekTo(levels.get(nextId).start, MediaPlayer.SEEK_CLOSEST);
            volume(p, nextId, 1);
            if (fadeSeconds == 0)
              try {
                deck.setNextMediaPlayer(p);
              } catch (Exception ignored) {
              }
          });
      following.prepareAsync();
    } catch (Exception ignored) {
      clearNext();
    }
  }

  void finishTrack() {
    if (loopA >= 0 && loopB > loopA) {
      deck.seekTo(loopA, MediaPlayer.SEEK_CLOSEST);
      deck.start();
      publish();
      return;
    }
    if (repeatOne) {
      deck.seekTo(0);
      deck.start();
      remember();
      publish();
      return;
    }
    if (!followingReady || !nextId.equals(q.peek())) {
      advance();
      return;
    }
    MediaPlayer prior = deck;
    deck = following;
    following = null;
    followingReady = inFade = false;
    if (eq != null) {
      eq.release();
      eq = null;
    }
    prior.release();
    loopA = loopB = -1;
    id = q.take();
    resumeAt = 0;
    volume(deck, id, 1);
    if (!deck.isPlaying()) deck.start();
    remember();
    equalize();
    plan();
    publish();
  }

  void equalize() {
    if (eq != null) {
      eq.release();
      eq = null;
    }
    if (!ready || preset.equals("Flat")) return;
    try {
      eq = new Equalizer(0, deck.getAudioSessionId());
      int n = eq.getNumberOfBands();
      for (short i = 0; i < n; i++) {
        float x = i / (float) Math.max(1, n - 1);
        double level =
            preset.equals("Custom")
                ? 100 * custom[Math.round(x * 4)]
                : preset.equals("Bass")
                    ? 600 * (1 - x) * (1 - x)
                    : preset.equals("Vocals") ? 450 * Math.sin(Math.PI * x) : 500 * x;
        eq.setBandLevel(
            i,
            (short)
                Math.max(eq.getBandLevelRange()[0], Math.min(eq.getBandLevelRange()[1], level)));
      }
      eq.setEnabled(true);
    } catch (Exception e) {
      preset = "Flat";
      error = "Equalizer is unavailable on this device";
    }
  }

  final Runnable tick =
      new Runnable() {
        long lastSave = 0;

        public void run() {
          boolean nearFade = false;
          long now = SystemClock.elapsedRealtime();
          if (deadline > 0 && System.currentTimeMillis() >= deadline) {
            deadline = 0;
            pause();
            notifyState();
          }
          if (playing && ready) {
            long elapsed = Math.max(0, now - lastTick);
            listenMs += elapsed;
            monthMs += elapsed;
            if (now - lastClock > 190) {
              lastClock = now;
              if (listener != null) listener.clock(position());
              if (!inFade && (deadline > 0 || normalize)) volume(deck, id, 1);
            }
            if (loopB > 0 && position() > loopB - 350) nearFade = true;
            if (loopA >= 0 && loopB > loopA && position() >= loopB)
              deck.seekTo(loopA, MediaPlayer.SEEK_CLOSEST);
            if (now - lastSave > 3000) {
              updateMonth();
              checkpoint();
              lastSave = now;
            }
            int end = duration();
            AudioProbe.Levels l = levels.get(id);
            if (trim && l != null && l.end > 0 && loopB < 0) end = l.end;
            if (end > 0 && end < duration() && position() >= end) {
              finishTrack();
            } else if (fadeSeconds > 0 && followingReady) {
              int length =
                  Math.min(
                      fadeSeconds * 1000, Math.min(duration() / 3, following.getDuration() / 3));
              int remaining = end - position();
              nearFade = length > 0 && remaining < length + 350;
              if (length > 0 && remaining <= length) {
                float v = Math.min(1, Math.max(0, 1 - remaining / (float) length));
                // Equal power keeps the midpoint from dipping on unrelated tracks.
                float incoming = (float) Math.sin(v * Math.PI * 0.5);
                float outgoing = (float) Math.cos(v * Math.PI * 0.5);
                volume(following, nextId, incoming);
                volume(deck, id, outgoing);
                if (!inFade) {
                  following.start();
                  inFade = true;
                }
              }
            }
          }
          lastTick = now;
          ui.postDelayed(this, inFade || nearFade ? 20 : playing ? 250 : 1000);
        }
      };

  void publish() {
    notifyState();
    JSONObject track = songs.get(id);
    if (track == null) return;
    String title = track.optString("title"), artist = track.optString("artist");
    session.setMetadata(
        new MediaMetadata.Builder()
            .putString(MediaMetadata.METADATA_KEY_TITLE, title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
            .putString(MediaMetadata.METADATA_KEY_ALBUM, track.optString("album"))
            .putLong(MediaMetadata.METADATA_KEY_DURATION, duration())
            .putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, art)
            .build());
    session.setPlaybackState(
        new PlaybackState.Builder()
            .setActions(
                PlaybackState.ACTION_PLAY_PAUSE
                    | PlaybackState.ACTION_PLAY
                    | PlaybackState.ACTION_PAUSE
                    | PlaybackState.ACTION_SKIP_TO_NEXT
                    | PlaybackState.ACTION_SKIP_TO_PREVIOUS
                    | PlaybackState.ACTION_SEEK_TO
                    | PlaybackState.ACTION_STOP)
            .setState(
                playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED,
                position(),
                playing ? 1 : 0)
            .build());
    prefs.edit().putString("label", title).apply();
    Widget.render(this, title, playing);
    if (foreground) show(true);
  }

  void show(boolean start) {
    JSONObject track = songs.get(id);
    Notification n =
        new Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setVisibility(Notification.VISIBILITY_PUBLIC)
            .setContentTitle(track == null ? "MyMusic" : track.optString("title"))
            .setContentText(track == null ? "" : track.optString("artist"))
            .setContentIntent(Widget.launch(this))
            .setOnlyAlertOnce(true)
            .setLargeIcon(art)
            .addAction(
                android.R.drawable.ic_media_previous, "Previous", Widget.control(this, "prev"))
            .addAction(
                playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play,
                playing ? "Pause" : "Play",
                Widget.control(this, "toggle"))
            .addAction(android.R.drawable.ic_media_next, "Next", Widget.control(this, "next"))
            .setStyle(
                new Notification.MediaStyle()
                    .setMediaSession(session.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2))
            .build();
    if (start) {
      startForeground(17, n);
      foreground = true;
    }
  }

  public void onDestroy() {
    dead = true;
    if (observing) getContentResolver().unregisterContentObserver(changes);
    ui.removeCallbacksAndMessages(null);
    checkpoint();
    release();
    audio.abandonAudioFocusRequest(focus);
    session.release();
    unregisterReceiver(noisy);
    audio.unregisterAudioDeviceCallback(devices);
    listener = null;
    io.shutdownNow();
    audioIO.shutdownNow();
    writes.shutdown();
    Widget.render(this, prefs.getString("label", "MyMusic"), false);
    super.onDestroy();
  }
}
