package in.mohan.mymusic;

import android.graphics.*;
import android.view.View;
import com.facebook.react.uimanager.*;
import com.facebook.react.uimanager.annotations.ReactProp;

/** Cached gradient materials. No bitmap readback, timers or per-frame JS callbacks. */
public final class GlassManager extends SimpleViewManager<GlassManager.Glass> {
  public String getName() {
    return "MusicGlass";
  }

  protected Glass createViewInstance(ThemedReactContext ctx) {
    return new Glass(ctx);
  }

  @ReactProp(name = "radius")
  public void radius(Glass v, float n) {
    v.round = n * v.d;
    v.refresh();
  }

  @ReactProp(name = "level")
  public void level(Glass v, int n) {
    v.level = Math.max(1, Math.min(3, n));
    v.refresh();
  }

  @ReactProp(name = "tint")
  public void tint(Glass v, String color) {
    v.tint = color == null ? 0 : Color.parseColor(color);
    v.refresh();
  }

  @ReactProp(name = "light")
  public void light(Glass v, boolean light) {
    v.light = light;
    v.refresh();
  }

  @ReactProp(name = "focus")
  public void focus(Glass v, float n) {
    v.focus = Math.min(1, Math.max(0, n));
    v.refresh();
  }

  public static final class Glass extends View {
    final float d;
    final Paint surface = new Paint(3),
        edge = new Paint(3),
        inner = new Paint(3),
        caustic = new Paint(3);
    final RectF area = new RectF(), inset = new RectF();
    boolean light, dirty = true;
    float round, focus = .22f, r;
    int level = 2, tint;

    Glass(ThemedReactContext ctx) {
      super(ctx);
      // Rasterize complex gradients once per appearance or size change. Compositing stays hardware accelerated.
      setLayerType(View.LAYER_TYPE_SOFTWARE, null);
      d = getResources().getDisplayMetrics().density;
    }

    void refresh() {
      dirty = true;
      invalidate();
    }

    protected void onSizeChanged(int w, int h, int ow, int oh) {
      dirty = true;
    }

    static int alpha(int color, float a) {
      return (Math.min(255, (int) a) << 24) | (color & 0xffffff);
    }

    void build(float w, float h) {
      dirty = false;
      float k = level == 1 ? .44f : level == 2 ? .85f : 1.27f;
      float line = d * (.45f + .27f * level);
      area.set(line / 2, line / 2, w - line / 2, h - line / 2);
      r = Math.min(Math.min(w, h) * .5f, round);
      inset.set(area);
      inset.inset(1.65f * d, 1.65f * d);
      int white = Color.WHITE;
      surface.setShader(
          new LinearGradient(
              0,
              0,
              w * .36f,
              h,
              new int[] {
                alpha(white, (light ? 165 : 37) * k), alpha(white, (light ? 73 : 12) * k),
                alpha(tint, (light ? 8 : 13) * k), alpha(white, (light ? 121 : 29) * k)
              },
              new float[] {0, .28f, .69f, 1},
              Shader.TileMode.CLAMP));
      edge.setStyle(Paint.Style.STROKE);
      edge.setStrokeWidth(line);
      float spot = .14f + .24f * focus;
      edge.setShader(
          new LinearGradient(
              0,
              0,
              w,
              h,
              new int[] {
                alpha(white, 242 * k),
                alpha(white, (light ? 185 : 66) * k),
                alpha(white, 190 * k),
                alpha(white, (light ? 117 : 20) * k),
                alpha(tint, 74 * k),
                alpha(white, 167 * k),
                alpha(white, 32 * k)
              },
              new float[] {0, spot * .5f, spot, .48f, .69f, .9f, 1},
              Shader.TileMode.CLAMP));
      inner.setStyle(Paint.Style.STROKE);
      inner.setStrokeWidth(d * 1.6f);
      inner.setShader(
          new LinearGradient(
              0,
              0,
              0,
              h,
              new int[] {
                alpha(white, 44 * k),
                alpha(white, 0),
                alpha(white, 0),
                alpha(tint, 25 * k),
                alpha(white, 65 * k)
              },
              new float[] {0, .22f, .74f, .94f, 1},
              Shader.TileMode.CLAMP));
      caustic.setShader(
          new RadialGradient(
              w * focus,
              -.06f * h,
              Math.max(1, Math.min(w * .7f, h * 1.5f)),
              new int[] {alpha(white, (light ? 75 : 31) * k), alpha(white, 0)},
              null,
              Shader.TileMode.CLAMP));
    }

    @Override
    protected void onDraw(Canvas canvas) {
      if (getWidth() < 2 * d || getHeight() < 2 * d) return;
      if (dirty) build(getWidth(), getHeight());
      canvas.drawRoundRect(area, r, r, surface);
      canvas.drawRoundRect(area, r, r, caustic);
      canvas.drawRoundRect(inset, Math.max(0, r - 1.65f * d), Math.max(0, r - 1.65f * d), inner);
      canvas.drawRoundRect(area, r, r, edge);
    }
  }
}
