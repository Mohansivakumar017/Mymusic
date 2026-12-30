package in.mohan.mymusic;

import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;

public final class Widget extends AppWidgetProvider {
  static PendingIntent launch(Context c) {
    return PendingIntent.getActivity(
        c, 1, new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
  }

  static PendingIntent control(Context c, String action) {
    return PendingIntent.getForegroundService(
        c, 0, new Intent(c, Playback.class).setAction(action), PendingIntent.FLAG_IMMUTABLE);
  }

  public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
    render(c, c.getSharedPreferences("player", 0).getString("label", "MyMusic"), false);
  }

  static void render(Context c, String title, boolean playing) {
    RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
    v.setTextViewText(R.id.title, title);
    v.setImageViewResource(
        R.id.play, playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play);
    v.setOnClickPendingIntent(R.id.title, launch(c));
    v.setOnClickPendingIntent(R.id.play, control(c, "toggle"));
    v.setOnClickPendingIntent(R.id.prev, control(c, "prev"));
    v.setOnClickPendingIntent(R.id.next, control(c, "next"));
    AppWidgetManager.getInstance(c).updateAppWidget(new ComponentName(c, Widget.class), v);
  }
}
