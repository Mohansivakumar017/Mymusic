package in.mohan.mymusic;

import android.animation.*;
import android.graphics.*;
import android.graphics.drawable.BitmapDrawable;
import android.view.*;
import android.view.animation.DecelerateInterpolator;
import com.facebook.react.ReactActivity;
import com.facebook.react.bridge.ReactContext;
import com.facebook.react.modules.core.DeviceEventManagerModule.RCTDeviceEventEmitter;

/** Handle the finger and the final settle on the same Android frame clock. */
public final class MainActivity extends ReactActivity {
  public static final String PANEL = "player-expanded";
  private View sheet, cover;
  private ValueAnimator settle;
  private float x, y, distance;
  private int axis;
  private boolean watching;
  private BitmapDrawable tile;
  private final RectEvaluator evaluator = new RectEvaluator(new Rect());
  private Bitmap snapshot;
  private Rect big, small;
  private ReactContext bridge;

  @Override
  protected String getMainComponentName() {
    return "MyMusic";
  }

  private View named(String name) {
    return getWindow().getDecorView().findViewWithTag(name);
  }

  private void signal(String event) {
    if (bridge != null && bridge.hasActiveReactInstance())
      bridge.getJSModule(RCTDeviceEventEmitter.class).emit("PlayerMotion", event);
  }

  private void clean() {
    if (tile != null) {
      getWindow().getDecorView().getOverlay().remove(tile);
      tile = null;
    }
    if (cover != null) {
      cover.setAlpha(1);
      cover.setTranslationX(0);
    }
  }

  private Rect bounds(View view) {
    int[] p = new int[2];
    view.getLocationInWindow(p);
    return new Rect(p[0], p[1], p[0] + view.getWidth(), p[1] + view.getHeight());
  }

  private void capture() {
    if (tile != null || cover == null || cover.getWidth() == 0) return;
    View mini = named("mini-art");
    if (mini == null || mini.getWidth() == 0) return;
    big = bounds(cover);
    big.right = big.left + Math.round(cover.getWidth() * cover.getScaleX());
    big.bottom = big.top + Math.round(cover.getHeight() * cover.getScaleY());
    small = bounds(mini);
    try {
      int size = Math.min(420, cover.getWidth());
      if (snapshot == null || snapshot.getWidth() != size)
        snapshot = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
      Bitmap b = snapshot;
      b.eraseColor(Color.TRANSPARENT);
      Canvas canvas = new Canvas(b);
      canvas.scale((float) size / cover.getWidth(), (float) size / cover.getHeight());
      cover.draw(canvas);
      tile = new BitmapDrawable(getResources(), b);
      tile.setFilterBitmap(true);
      tile.setBounds(big);
      getWindow().getDecorView().getOverlay().add(tile);
      cover.setAlpha(0);
    } catch (RuntimeException unsupported) {
      clean();
    }
  }

  private void frame(float t) {
    distance = t;
    sheet.setTranslationY(sheet.getHeight() * t);
    sheet.setAlpha(Math.min(1, (1 - t) * 2.6f));
    if (tile != null) tile.setBounds(evaluator.evaluate(t, big, small));
  }

  void motion(ReactContext ctx, boolean open) {
    bridge = ctx;
    View next = named(PANEL);
    if (next == null) {
      if (!open) signal("closed");
      return;
    }
    if (settle != null) settle.cancel();
    clean();
    sheet = next;
    cover = named("large-art");
    sheet.setTranslationY(0);
    sheet.setAlpha(1);
    capture();
    frame(open ? 1 : 0);
    animateTo(open ? 0 : 1);
  }

  private void animateTo(float end) {
    final View target = sheet;
    settle = ValueAnimator.ofFloat(distance, end);
    settle.setDuration(Math.max(80, (int) (Math.abs(distance - end) * (end == 1 ? 215 : 255))));
    settle.setInterpolator(new DecelerateInterpolator(1.5f));
    settle.addUpdateListener(a -> frame((float) a.getAnimatedValue()));
    settle.addListener(
        new AnimatorListenerAdapter() {
          boolean cancelled;

          public void onAnimationCancel(Animator a) {
            cancelled = true;
          }

          public void onAnimationEnd(Animator a) {
            clean();
            settle = null;
            if (!cancelled && end == 1 && target.isAttachedToWindow()) signal("closed");
          }
        });
    settle.start();
  }

  @Override
  public boolean dispatchTouchEvent(MotionEvent e) {
    int action = e.getActionMasked();
    float d = getResources().getDisplayMetrics().density;
    if (action == MotionEvent.ACTION_DOWN) {
      axis = 0;
      watching = false;
      if (settle == null && named("music-sheet") == null && (sheet = named(PANEL)) != null) {
        cover = named("large-art");
        x = e.getX();
        y = e.getY();
        watching = y < 110 * d || (cover != null && bounds(cover).contains((int) x, (int) y));
      }
    }
    if (!watching || sheet == null || !sheet.isAttachedToWindow())
      return super.dispatchTouchEvent(e);
    float dx = e.getX() - x, dy = e.getY() - y;
    if (action == MotionEvent.ACTION_MOVE
        && axis == 0
        && Math.max(Math.abs(dx), Math.abs(dy)) > 10 * d) {
      if (Math.abs(dx) > Math.abs(dy) && cover != null) axis = 1;
      else axis = dy > 0 ? 2 : 3;
      MotionEvent cancel = MotionEvent.obtain(e);
      cancel.setAction(MotionEvent.ACTION_CANCEL);
      super.dispatchTouchEvent(cancel);
      cancel.recycle();
      if (axis == 2) capture();
    }
    if (axis == 0) return super.dispatchTouchEvent(e);
    if (action == MotionEvent.ACTION_MOVE) {
      if (axis == 2) frame(Math.max(0, Math.min(1, dy / Math.max(1, sheet.getHeight()))));
      if (axis == 1 && cover != null) cover.setTranslationX(dx * .76f);
    }
    if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
      boolean up = action == MotionEvent.ACTION_UP;
      float speed = dy / Math.max(1, e.getEventTime() - e.getDownTime()) / d;
      if (axis == 2) animateTo(up && (dy > 76 * d || (dy > 27 * d && speed > .55f)) ? 1 : 0);
      if (axis == 3 && up && dy < -60 * d) signal("queue");
      if (axis == 1 && cover != null) {
        if (up && Math.abs(dx) > 50 * d) signal(dx < 0 ? "next" : "prev");
        cover.animate().translationX(0).setDuration(150).start();
      }
      watching = false;
    }
    return true;
  }

  @Override
  public void onDestroy() {
    if (settle != null) settle.cancel();
    clean();
    bridge = null;
    super.onDestroy();
  }
}
