package in.mohan.mymusic;

import android.app.*;
import android.content.*;
import android.os.*;
import android.view.View;
import com.facebook.react.bridge.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

public final class MusicModule extends ReactContextBaseJavaModule {
  final ReactApplicationContext ctx;
  final Handler ui = new Handler(Looper.getMainLooper());
  final List<Runnable> pending = new ArrayList<>();
  Playback player;
  Promise picker;
  String output;
  final ServiceConnection connection =
      new ServiceConnection() {
        public void onServiceConnected(ComponentName name, IBinder binder) {
          player = ((Playback.Link) binder).get();
          player.listener =
              new Playback.Listener() {
                public void state() {
                  emit("PlaybackChanged", null);
                }

                public void clock(int n) {
                  emit("PlaybackClock", n);
                }
              };
          for (Runnable job : pending) job.run();
          pending.clear();
        }

        public void onServiceDisconnected(ComponentName name) {
          player = null;
        }
      };
  final BaseActivityEventListener results =
      new BaseActivityEventListener() {
        @Override
        public void onActivityResult(Activity activity, int code, int result, Intent data) {
          if (code != 87 || picker == null) return;
          Promise p = picker;
          picker = null;
          String content = output;
          output = null;
          if (result != Activity.RESULT_OK || data == null || data.getData() == null) {
            p.resolve(null);
            return;
          }
          if ("COVER".equals(content)) {
            try {
              File dir = new File(ctx.getFilesDir(), "covers");
              dir.mkdirs();
              File target = File.createTempFile("art", ".jpg", dir);
              new Thread(
                      () -> {
                        try {
                          android.graphics.BitmapFactory.Options opts =
                              new android.graphics.BitmapFactory.Options();
                          opts.inJustDecodeBounds = true;
                          try (InputStream in =
                              ctx.getContentResolver().openInputStream(data.getData())) {
                            android.graphics.BitmapFactory.decodeStream(in, null, opts);
                          }
                          opts.inJustDecodeBounds = false;
                          opts.inSampleSize =
                              Math.max(1, Math.max(opts.outWidth, opts.outHeight) / 900);
                          try (InputStream in =
                                  ctx.getContentResolver().openInputStream(data.getData());
                              OutputStream out = new FileOutputStream(target)) {
                            android.graphics.Bitmap bitmap =
                                android.graphics.BitmapFactory.decodeStream(in, null, opts);
                            if (bitmap == null
                                || !bitmap.compress(
                                    android.graphics.Bitmap.CompressFormat.JPEG, 91, out))
                              throw new IOException("Invalid artwork");
                          }
                          p.resolve(android.net.Uri.fromFile(target).toString());
                        } catch (Exception e) {
                          target.delete();
                          p.reject("cover", e);
                        }
                      })
                  .start();
            } catch (Exception e) {
              p.reject("cover", e);
            }
            return;
          }
          new Thread(
                  () -> {
                    try {
                      if (content != null) {
                        try (OutputStream stream =
                            ctx.getContentResolver().openOutputStream(data.getData(), "wt")) {
                          stream.write(content.getBytes(StandardCharsets.UTF_8));
                        }
                        p.resolve("saved");
                      } else {
                        try (InputStream stream =
                                ctx.getContentResolver().openInputStream(data.getData());
                            ByteArrayOutputStream out = new ByteArrayOutputStream()) {
                          byte[] buf = new byte[8192];
                          int n;
                          while ((n = stream.read(buf)) != -1) {
                            if (out.size() + n > 8000000) throw new IOException("File too large");
                            out.write(buf, 0, n);
                          }
                          p.resolve(out.toString("UTF-8"));
                        }
                      }
                    } catch (Exception e) {
                      p.reject("file", e);
                    }
                  })
              .start();
        }
      };

  MusicModule(ReactApplicationContext context) {
    super(context);
    ctx = context;
    ctx.addActivityEventListener(results);
    ctx.bindService(new Intent(ctx, Playback.class), connection, Context.BIND_AUTO_CREATE);
  }

  public String getName() {
    return "Music";
  }

  void emit(String name, Object value) {
    if (ctx.hasActiveReactInstance())
      ctx.getJSModule(
              com.facebook.react.modules.core.DeviceEventManagerModule.RCTDeviceEventEmitter.class)
          .emit(name, value);
  }

  @ReactMethod
  public void icon(String choice, Promise promise) {
    try {
      android.content.pm.PackageManager pm = ctx.getPackageManager();
      String active = "Midnight".equals(choice) ? "Midnight" : "Rose",
          inactive = active.equals("Rose") ? "Midnight" : "Rose";
      pm.setComponentEnabledSetting(
          new ComponentName(ctx, "in.mohan.mymusic." + active),
          1,
          android.content.pm.PackageManager.DONT_KILL_APP);
      pm.setComponentEnabledSetting(
          new ComponentName(ctx, "in.mohan.mymusic." + inactive),
          2,
          android.content.pm.PackageManager.DONT_KILL_APP);
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("icon", e);
    }
  }

  @ReactMethod
  public void tint(String source, Promise promise) {
    if (!source.startsWith("content://media/")
        && !source.startsWith("file://" + ctx.getFilesDir() + "/covers/")) {
      promise.resolve("");
      return;
    }
    new Thread(
            () -> {
              try (InputStream in =
                  ctx.getContentResolver().openInputStream(android.net.Uri.parse(source))) {
                android.graphics.BitmapFactory.Options opts =
                    new android.graphics.BitmapFactory.Options();
                opts.inSampleSize = 16;
                android.graphics.Bitmap image =
                    android.graphics.BitmapFactory.decodeStream(in, null, opts);
                if (image == null) {
                  promise.resolve("");
                  return;
                }
                int best = 0;
                float max = 0;
                float[] hsv = new float[3];
                for (int i = 0; i < image.getWidth(); i += 2)
                  for (int k = 0; k < image.getHeight(); k += 2) {
                    int pixel = image.getPixel(i, k);
                    android.graphics.Color.colorToHSV(pixel, hsv);
                    float score = hsv[1] * hsv[2];
                    if (score > max) {
                      max = score;
                      best = pixel;
                    }
                  }
                promise.resolve(
                    max < .1 ? "" : String.format(java.util.Locale.US, "#%06X", best & 0xffffff));
              } catch (Exception unsupported) {
                promise.resolve("");
              }
            })
        .start();
  }

  @ReactMethod
  public void motion(boolean open) {
    ui.post(
        () -> {
          if (getCurrentActivity() instanceof MainActivity a) a.motion(ctx, open);
        });
  }

  @ReactMethod
  public void haptic() {
    ui.post(
        () -> {
          Activity a = getCurrentActivity();
          if (a != null)
            a.getWindow()
                .getDecorView()
                .performHapticFeedback(android.view.HapticFeedbackConstants.CLOCK_TICK);
        });
  }

  @ReactMethod
  public void info(String id, Promise promise) {
    new Thread(
            () -> {
              try {
                promise.resolve(AudioProbe.info(ctx, Catalog.uri(id)).toString());
              } catch (Exception ex) {
                promise.reject("audio", ex);
              }
            })
        .start();
  }

  public void invalidate() {
    if (player != null) player.listener = null;
    ctx.removeActivityEventListener(results);
    ctx.unbindService(connection);
    super.invalidate();
  }

  @ReactMethod
  public void file(String action, String content, Promise p) {
    ui.post(
        () -> {
          Activity a = getCurrentActivity();
          if (a == null || picker != null) {
            p.reject("busy", "Try again");
            return;
          }
          boolean writing = action.equals("save");
          Intent i =
              new Intent(writing ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT)
                  .addCategory(Intent.CATEGORY_OPENABLE)
                  .setType(
                      writing ? "application/json" : action.equals("cover") ? "image/*" : "*/*");
          if (writing) i.putExtra(Intent.EXTRA_TITLE, "MyMusic-backup.json");
          picker = p;
          output = writing ? content : action.equals("cover") ? "COVER" : null;
          try {
            a.startActivityForResult(i, 87);
          } catch (Exception e) {
            picker = null;
            p.reject("file", e);
          }
        });
  }

  @ReactMethod
  public void bar(boolean light) {
    ui.post(
        () -> {
          Activity a = getCurrentActivity();
          if (a == null) return;
          a.getWindow().setNavigationBarColor(light ? 0xfff5f4fa : 0xff101016);
          a.getWindow()
              .getDecorView()
              .setSystemUiVisibility(
                  light
                      ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
                          | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                      : 0);
        });
  }

  @ReactMethod
  public void request(String action, String raw, Promise p) {
    ui.post(
        () -> {
          Runnable job =
              () -> {
                try {
                  JSONObject arg = new JSONObject(raw);
                  if (action.equals("scan")) player.scan(p);
                  else if (action.equals("prefs"))
                    p.resolve(ctx.getSharedPreferences("library", 0).getString("data", "{}"));
                  else if (action.equals("store")) {
                    ctx.getSharedPreferences("library", 0).edit().putString("data", raw).apply();
                    p.resolve("true");
                  } else p.resolve(player.dispatch(action, arg).toString());
                } catch (Exception e) {
                  p.reject("music", e);
                }
              };
          if (player == null) pending.add(job);
          else job.run();
        });
  }
}
