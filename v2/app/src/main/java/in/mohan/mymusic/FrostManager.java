package in.mohan.mymusic;

import android.graphics.*;
import android.view.*;
import com.facebook.react.uimanager.*;
import com.facebook.react.uimanager.annotations.ReactProp;

/** Samples only the scrollable sibling behind the dock. No window capture or storage. */
public final class FrostManager extends SimpleViewManager<FrostManager.Frost> {
  @Override
  public String getName() {
    return "MusicFrost";
  }

  @Override
  protected Frost createViewInstance(ThemedReactContext context) {
    return new Frost(context);
  }

  @ReactProp(name = "sceneKey")
  public void sceneKey(Frost view, String key) {
    view.refresh();
  }

  @ReactProp(name = "level")
  public void level(Frost v, int n) {
    v.level = Math.max(1, Math.min(3, n));
    v.refresh();
  }

  @ReactProp(name = "mini")
  public void mini(Frost v, boolean mini) {
    v.mini = mini;
    v.refresh();
  }

  public static final class Frost extends View implements ViewTreeObserver.OnScrollChangedListener {
    final int[] here = new int[2], there = new int[2];
    final Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG);
    final Rect dst = new Rect();
    Bitmap image;
    int[] pixels, work;
    boolean pending, filtering, mini;
    int level = 2;
    // Bend only the blurred scene near the two pill boundaries. Reuse the UV map until layout
    // changes.
    int[] samples;
    int mapKey;

    void optics(int w, int h, int amount, boolean player) {
      int key = java.util.Objects.hash(w, h, amount, player);
      if (samples == null || mapKey != key || samples.length != w * h) {
        samples = new int[w * h];
        mapKey = key;
        float dp = getResources().getDisplayMetrics().density / 10f;
        for (int y = 0; y < h; y++)
          for (int x = 0; x < w; x++) {
            float px = x - w / 2f,
                py = y - (player && y < 70 * dp ? 34 * dp : (player ? 110 : 40) * dp);
            float rad = (player && y < 70 * dp ? 28 : 32) * dp;
            float edge = w / 2f - 13 * dp - rad;
            float dx = px - Math.max(-edge, Math.min(edge, px));
            float d = (float) Math.hypot(dx, py), depth = rad - d;
            float shift = 0;
            if (depth > 0 && depth < rad * .68f)
              shift = (float) Math.sin(Math.PI * depth / (rad * .68f)) * dp * amount * 2.4f;
            int sx = Math.max(0, Math.min(w - 1, Math.round(x - dx * shift / Math.max(1, d))));
            int sy = Math.max(0, Math.min(h - 1, Math.round(y - py * shift / Math.max(1, d))));
            samples[y * w + x] = sy * w + sx;
          }
      }
      for (int i = 0; i < pixels.length; i++) work[i] = pixels[samples[i]];
    }

    static final java.util.concurrent.ExecutorService worker =
        java.util.concurrent.Executors.newSingleThreadExecutor();
    final Runnable settle = this::queue;
    final Runnable capture =
        () -> {
          pending = false;
          if (filtering) {
            removeCallbacks(settle);
            postDelayed(settle, 50);
            return;
          }
          if (!isAttachedToWindow() || getWidth() == 0 || getHeight() == 0) return;
          if (getRootView().findViewWithTag("music-sheet") != null
              || getRootView().findViewWithTag("player-expanded") != null) return;
          View scene = getRootView().findViewWithTag("music-scene");
          if (scene == null || scene.getParent() == null) return;
          ViewParent parent = getParent();
          while (parent != null && parent != scene.getParent()) {
            if (parent == scene) return;
            parent = parent.getParent();
          }
          if (parent == null) return;
          int w = Math.max(1, getWidth() / 10), h = Math.max(1, getHeight() / 10);
          if (image == null || w != image.getWidth() || h != image.getHeight()) {
            image = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            work = new int[w * h];
            pixels = new int[w * h];
          }
          getLocationInWindow(here);
          scene.getLocationInWindow(there);
          image.eraseColor(Color.TRANSPARENT);
          Canvas target = new Canvas(image);
          target.scale(w / (float) getWidth(), h / (float) getHeight());
          target.translate(there[0] - here[0], there[1] - here[1]);
          try {
            scene.draw(target);
          } catch (RuntimeException unsupported) {
            // Some OEM image views require a hardware canvas. Retain the tinted surface.
            image.eraseColor(Color.TRANSPARENT);
            invalidate();
            return;
          }
          image.getPixels(pixels, 0, w, 0, 0, w, h);
          filtering = true;
          final Bitmap captured = image;
          final int amount = level;
          final boolean player = mini;
          worker.execute(
              () -> {
                for (int i = 0; i < 1 + amount; i++) {
                  blur(pixels, work, w, h);
                  blur(work, pixels, h, w);
                }
                optics(w, h, amount, player);
                new android.os.Handler(android.os.Looper.getMainLooper())
                    .post(
                        () -> {
                          filtering = false;
                          if (isAttachedToWindow() && image == captured) {
                            image.setPixels(work, 0, w, 0, 0, w, h);
                            invalidate();
                          }
                        });
              });
        };

    // A separable seven-tap box filter. Transpose each pass to swap axes.
    static void blur(int[] in, int[] out, int width, int height) {
      for (int y = 0; y < height; y++)
        for (int x = 0; x < width; x++) {
          int a = 0, r = 0, g = 0, b = 0;
          for (int k = -3; k <= 3; k++) {
            int p = in[y * width + Math.max(0, Math.min(width - 1, x + k))];
            int alpha = p >>> 24;
            a += alpha;
            r += alpha * ((p >>> 16) & 255);
            g += alpha * ((p >>> 8) & 255);
            b += alpha * (p & 255);
          }
          out[x * height + y] = a == 0 ? 0 : Color.argb(a / 7, r / a, g / a, b / a);
        }
    }

    Frost(ThemedReactContext context) {
      super(context);
    }

    void queue() {
      if (!pending && isAttachedToWindow()) {
        pending = true;
        postOnAnimation(capture);
      }
    }

    void refresh() {
      queue();
      removeCallbacks(settle);
      postDelayed(settle, 350);
    }

    @Override
    protected void onAttachedToWindow() {
      super.onAttachedToWindow();
      getViewTreeObserver().addOnScrollChangedListener(this);
      refresh();
    }

    @Override
    protected void onDetachedFromWindow() {
      getViewTreeObserver().removeOnScrollChangedListener(this);
      removeCallbacks(settle);
      removeCallbacks(capture);
      pending = false;
      super.onDetachedFromWindow();
    }

    @Override
    public void onScrollChanged() {

      removeCallbacks(settle);
      postDelayed(settle, 90);
    }

    @Override
    protected void onSizeChanged(int w, int h, int oldW, int oldH) {
      dst.set(0, 0, w, h);
      refresh();
    }

    @Override
    protected void onDraw(Canvas c) {
      if (image != null) c.drawBitmap(image, null, dst, paint);
    }
  }
}
