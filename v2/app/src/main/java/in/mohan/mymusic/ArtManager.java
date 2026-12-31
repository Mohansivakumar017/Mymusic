package in.mohan.mymusic;

import android.graphics.*;
import android.view.View;
import com.facebook.react.uimanager.*;
import com.facebook.react.uimanager.annotations.ReactProp;

/** Original fallback sleeves. Coordinates are in a 256-unit square. */
public final class ArtManager extends SimpleViewManager<ArtManager.Art> {
  public String getName() {
    return "MusicSleeve";
  }

  protected Art createViewInstance(ThemedReactContext ctx) {
    return new Art(ctx);
  }

  @ReactProp(name = "number")
  public void number(Art view, int n) {
    view.number = n;
    view.invalidate();
  }

  public static final class Art extends View {
    int number;
    final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    final Path path = new Path();

    Art(ThemedReactContext ctx) {
      super(ctx);
      // Rasterize complex gradients once per appearance or size change. Compositing stays hardware accelerated.
      setLayerType(View.LAYER_TYPE_SOFTWARE, null);
    }

    void color(int x) {
      p.setShader(null);
      p.setColor(x);
      p.setStyle(Paint.Style.FILL);
    }

    void gradient(float x, float y, float a, float b, int... colors) {
      color(Color.WHITE);
      p.setShader(new LinearGradient(x, y, a, b, colors, null, Shader.TileMode.CLAMP));
    }

    void radial(float x, float y, float r, int... colors) {
      color(Color.WHITE);
      p.setShader(new RadialGradient(x, y, r, colors, null, Shader.TileMode.CLAMP));
    }

    @Override
    protected void onDraw(Canvas c) {
      if (getWidth() == 0) return;
      int save = c.save();
      c.scale(getWidth() / 256f, getHeight() / 256f);
      int type = Math.floorMod(number, 7);
      if (type == 1 || type == 5) {
        boolean warm = type == 1;
        gradient(
            40,
            0,
            60,
            250,
            warm ? 0xff793574 : 0xff10275e,
            warm ? 0xffff8168 : 0xff7063bd,
            warm ? 0xffffdf9c : 0xffefa3b8);
        c.drawRect(0, 0, 256, 256, p);
        radial(155, 100, 116, 0x99fff29f, 0x00f97482);
        c.drawCircle(155, 100, 116, p);
        gradient(0, 36, 0, 174, 0xfffffde5, 0xffffd272);
        c.drawCircle(155, 101, warm ? 59 : 39, p);
        for (int i = 0; i < 5; i++) {
          float y = 130 + i * 23;
          path.rewind();
          path.moveTo(0, y);
          path.cubicTo(69, y - (i % 2 == 0 ? 42 : 8), 150, y + 71, 256, y - 31);
          path.lineTo(256, 258);
          path.lineTo(0, 258);
          path.close();
          gradient(
              0,
              y - 29,
              210,
              y + 18,
              warm ? 0xfffd6c55 : 0xff9956a1,
              warm ? 0xffcb224c : 0xff344994,
              warm ? 0xff5c163f : 0xff2f286d);
          c.drawPath(path, p);
          color(((i + 1) * 32 << 24) | 0x130e35);
          c.drawPath(path, p);
          color(0x68ffe0ba);
          p.setStyle(Paint.Style.STROKE);
          p.setStrokeWidth(1.1f);
          c.drawPath(path, p);
        }
      } else if (type == 2 || type == 6) {
        boolean ice = type == 2;
        gradient(
            0,
            0,
            205,
            230,
            ice ? 0xff03152a : 0xff340e4b,
            ice ? 0xff0e8296 : 0xff673eca,
            ice ? 0xff0d3554 : 0xff172657);
        c.drawRect(0, 0, 256, 256, p);
        for (int i = 0; i < 42; i++) {
          color(0x99ffffff);
          c.drawCircle((i * 179) % 249, (i * i * 3 + 7) % 194, i % 4 == 0 ? 1.2f : .5f, p);
        }
        radial(
            113,
            72,
            158,
            0xffffffff,
            ice ? 0xff7cfbe4 : 0xffffc3f3,
            ice ? 0xff218fb4 : 0xffb451b6,
            0xff0f124a);
        c.drawCircle(128, 126, 84, p);
        c.rotate(-24, 128, 128);
        for (int i = 0; i < 18; i++) {
          path.rewind();
          path.moveTo(-20, 119 + i * 1.4f);
          path.cubicTo(9, 208 + i * 2, 246, 180 + i * 2, 285, 109 + i * 1.3f);
          gradient(
              -10,
              130,
              260,
              190,
              0x00ffffff,
              ice ? 0xffbefff2 : 0xffffd4f0,
              0x88ffffff,
              0x00ffffff);
          p.setStyle(Paint.Style.STROKE);
          p.setStrokeWidth(i % 4 == 0 ? 2 : 1);
          c.drawPath(path, p);
        }
      } else {
        int a = type == 3 ? 0xffff4266 : type == 4 ? 0xff5698ff : 0xffee7bfd;
        int b = type == 3 ? 0xfffc9736 : type == 4 ? 0xff6c36ef : 0xff8931bf;
        int end = type == 3 ? 0xff550f43 : type == 4 ? 0xff111346 : 0xff2a0d4c;
        gradient(40, 0, 250, 210, b, a, end);
        c.drawRect(0, 0, 256, 256, p);
        c.rotate(type == 4 ? 23 : -13, 128, 128);
        for (int i = 0; i < 7; i++) {
          float y = 16 + i * 38;
          path.rewind();
          path.moveTo(-80, y + 72);
          path.cubicTo(112, y - 181, 82, y + 138, 336, y - 57);
          path.lineTo(335, 340);
          path.lineTo(-80, 340);
          path.close();
          gradient(0, y - 12, 264, y + 19, a, 0xffffe2de, b, end, a);
          c.drawPath(path, p);
          gradient(0, y - 16, 0, y + 57, 0x00ffffff, 0x35500780, 0xcd170533);
          c.drawPath(path, p);
          color(0x90fff8fe);
          p.setStyle(Paint.Style.STROKE);
          p.setStrokeWidth(.9f);
          c.drawPath(path, p);
        }
      }
      c.restoreToCount(save);
    }
  }
}
