package in.mohan.mymusic;

import android.content.Context;
import android.media.*;
import android.net.Uri;
import java.nio.*;
import org.json.JSONObject;

/** Read-only PCM sampling, bounded independently of track length. */
final class AudioProbe {
  static class Levels {
    int start = 0, end = 0;
    float gain = 1;
    double energy;
    long count;
    boolean audible;
    int first = Integer.MAX_VALUE, last;

    void sample(short value, int ms) {
      energy += (double) value * value;
      count++;
      if (Math.abs((int) value) > 240) {
        audible = true;
        first = Math.min(first, ms);
        last = Math.max(last, ms);
      }
    }
  }

  static JSONObject info(Context ctx, Uri uri) throws Exception {
    MediaExtractor ex = new MediaExtractor();
    try {
      ex.setDataSource(ctx, uri, null);
      for (int i = 0; i < ex.getTrackCount(); i++) {
        MediaFormat f = ex.getTrackFormat(i);
        String mime = f.getString(MediaFormat.KEY_MIME);
        if (mime == null || !mime.startsWith("audio/")) continue;
        JSONObject out =
            new JSONObject().put("format", mime.substring(6).toUpperCase(java.util.Locale.ROOT));
        for (String key : new String[] {"sample-rate", "bitrate", "channel-count"})
          if (f.containsKey(key)) out.put(key, f.getInteger(key));
        return out;
      }
      throw new Exception("Missing audio");
    } finally {
      ex.release();
    }
  }

  static Levels inspect(Context ctx, Uri uri, int duration) throws Exception {
    Levels l = new Levels();
    window(ctx, uri, 0, Math.min(duration, 9000), l);
    if (l.audible) l.start = Math.max(0, l.first - 100);
    l.audible = false;
    if (duration > 12000) window(ctx, uri, duration / 2, duration / 2 + 3500, l);
    l.audible = false;
    window(ctx, uri, Math.max(0, duration - 7000), duration, l);
    if (l.audible && duration - l.last > 450) l.end = l.last + 150;
    double rms = Math.sqrt(l.energy / Math.max(1, l.count));
    l.gain = (float) Math.max(.25, Math.min(1, 3200 / Math.max(1, rms)));
    return l;
  }

  static void window(Context ctx, Uri uri, int from, int to, Levels l) throws Exception {
    MediaExtractor ex = new MediaExtractor();
    MediaCodec codec = null;
    try {
      ex.setDataSource(ctx, uri, null);
      MediaFormat fmt = null;
      for (int i = 0; i < ex.getTrackCount(); i++) {
        MediaFormat f = ex.getTrackFormat(i);
        if (f.getString(MediaFormat.KEY_MIME).startsWith("audio/")) {
          fmt = f;
          ex.selectTrack(i);
          break;
        }
      }
      if (fmt == null) return;
      if (from > 0) ex.seekTo(from * 1000L, MediaExtractor.SEEK_TO_PREVIOUS_SYNC);
      codec = MediaCodec.createDecoderByType(fmt.getString(MediaFormat.KEY_MIME));
      codec.configure(fmt, null, null, 0);
      codec.start();
      MediaCodec.BufferInfo b = new MediaCodec.BufferInfo();
      long until = android.os.SystemClock.elapsedRealtime() + 3500;
      boolean eof = false;
      while (!Thread.currentThread().isInterrupted()
          && android.os.SystemClock.elapsedRealtime() < until) {
        int slot = eof ? -1 : codec.dequeueInputBuffer(1500);
        if (slot >= 0) {
          ByteBuffer input = codec.getInputBuffer(slot);
          long pts = ex.getSampleTime();
          int n = pts < 0 || pts >= to * 1000L ? -1 : ex.readSampleData(input, 0);
          eof = n < 0;
          codec.queueInputBuffer(
              slot,
              0,
              Math.max(0, n),
              Math.max(0, pts),
              eof ? MediaCodec.BUFFER_FLAG_END_OF_STREAM : 0);
          if (!eof) ex.advance();
        }
        int idx = codec.dequeueOutputBuffer(b, 1500);
        if (idx == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
          MediaFormat output = codec.getOutputFormat();
          if (output.containsKey("pcm-encoding")
              && output.getInteger("pcm-encoding") != AudioFormat.ENCODING_PCM_16BIT) return;
        }
        if (idx >= 0) {
          ByteBuffer buf = codec.getOutputBuffer(idx).order(ByteOrder.LITTLE_ENDIAN);
          int ms = (int) (b.presentationTimeUs / 1000);
          if (ms >= from)
            for (int at = b.offset; at < b.offset + b.size - 1; at += 10)
              l.sample(buf.getShort(at), ms);
          codec.releaseOutputBuffer(idx, false);
          if ((b.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) break;
        }
      }
    } finally {
      if (codec != null) codec.release();
      ex.release();
    }
  }
}
