package in.mohan.mymusic;

import android.content.*;
import android.database.Cursor;
import android.net.Uri;
import android.provider.MediaStore;
import java.io.File;
import java.util.*;
import org.json.*;

final class Catalog {
  static final Uri AUDIO = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;

  static Uri uri(String id) {
    return ContentUris.withAppendedId(AUDIO, Long.parseLong(id));
  }

  static LinkedHashMap<String, JSONObject> scan(Context context) throws Exception {
    LinkedHashMap<String, JSONObject> songs = new LinkedHashMap<>();
    String[] fields = {
      "_id",
      "title",
      "artist",
      "album",
      "album_id",
      "duration",
      "date_added",
      "_data",
      "_display_name",
      "_size",
      "mime_type"
    };
    try (Cursor c =
        context
            .getContentResolver()
            .query(AUDIO, fields, "duration > 0", null, "title COLLATE NOCASE ASC")) {
      if (c == null) throw new IllegalStateException("Media library unavailable");
      while (c.moveToNext()) {
        String id = c.getString(0),
            path = c.getString(7),
            folder = path == null ? null : new File(path).getParent();
        if (folder == null) folder = "Other";
        String artist = c.getString(2);
        if (artist == null || artist.equals("<unknown>")) artist = "Unknown artist";
        songs.put(
            id,
            new JSONObject()
                .put("id", id)
                .put("title", c.getString(1) == null ? c.getString(8) : c.getString(1))
                .put("artist", artist)
                .put("album", c.getString(3) == null ? "Unknown album" : c.getString(3))
                .put("art", "content://media/external/audio/albumart/" + c.getLong(4))
                .put("duration", c.getLong(5))
                .put("added", c.getLong(6))
                .put("file", c.getString(8))
                .put("bytes", c.getLong(9))
                .put("format", c.getString(10))
                .put("folder", folder));
      }
    }
    return songs;
  }

  static ArrayList<String> list(JSONArray a) {
    ArrayList<String> ids = new ArrayList<>();
    if (a != null) for (int i = 0; i < a.length(); i++) ids.add(a.optString(i));
    return ids;
  }
}
