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

  public void invalidate() {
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
                  .setType(writing ? "application/json" : "*/*");
          if (writing) i.putExtra(Intent.EXTRA_TITLE, "MyMusic-backup.json");
          picker = p;
          output = writing ? content : null;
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
