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

  public static final class Frost extends View implements ViewTreeObserver.OnScrollChangedListener {
    final int[] here = new int[2], there = new int[2];
    final Paint paint = new Paint(Paint.FILTER_BITMAP_FLAG);
    final Rect dst = new Rect();
    Bitmap image;
    int[] pixels, work;
    boolean pending, filtering;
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
          View scene = getRootView().findViewWithTag("music-scene");
          if (scene == null || scene.getParent() == null) return;
          ViewParent parent = getParent();
          while (parent != null && parent != scene.getParent()) {
            if (parent == scene) return;
            parent = parent.getParent();
          }
          if (parent == null) return;
          int w = Math.max(1, getWidth() / 12), h = Math.max(1, getHeight() / 12);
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
          worker.execute(
              () -> {
                for (int i = 0; i < 3; i++) {
                  blur(pixels, work, w, h);
                  blur(work, pixels, h, w);
                }
                new android.os.Handler(android.os.Looper.getMainLooper())
                    .post(
                        () -> {
                          filtering = false;
                          if (isAttachedToWindow() && image == captured) {
                            image.setPixels(pixels, 0, w, 0, 0, w, h);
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
      if (getRootView().findViewWithTag("music-sheet") != null
          || getRootView().findViewWithTag("player-expanded") != null) return;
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
