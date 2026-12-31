package in.mohan.mymusic;

import static org.junit.Assert.*;

import java.util.*;
import org.junit.Test;

public class CycleTest {
  @Test
  public void preloadIsStableAndDoesNotConsumeTheQueue() {
    for (boolean strict : new boolean[] {false, true}) {
      Cycle c = new Cycle(new Random(501));
      c.strict = strict;
      assertNull(c.peek());
      c.reconcile(ids(9));
      for (int i = 0; i < 90; i++) {
        int pass = c.pass, count = c.played.size();
        String expected = c.peek();
        assertEquals(expected, c.peek());
        assertEquals(pass, c.pass);
        assertEquals(count, c.played.size());
        assertEquals(expected, c.take());
      }
      c.peek();
      c.reconcile(Arrays.asList("new"));
      assertEquals("new", c.take());
      assertEquals("new", c.peek());
    }
  }

  static List<String> ids(int n) {
    ArrayList<String> items = new ArrayList<>();
    for (int i = 0; i < n; i++) items.add(String.valueOf(i));
    return items;
  }

  @Test
  public void strictGivesEveryOtherSongBeforeRepeat() {
    for (int n : new int[] {1, 2, 3, 10, 1000}) {
      Cycle c = new Cycle(new Random(867));
      c.strict = true;
      c.reconcile(ids(n));
      c.select("0");
      Map<String, Integer> last = new HashMap<>();
      last.put("0", 0);
      for (int i = 1; i < 10 * n; i++) {
        String song = c.take();
        if (last.containsKey(song)) assertEquals(n, i - last.get(song));
        last.put(song, i);
      }
      assertEquals(n, last.size());
    }
  }

  @Test
  public void freshRoundsProtectRecentSongs() {
    for (int n = 1; n <= 100; n++) {
      Cycle c = new Cycle(new Random(n));
      c.reconcile(ids(n));
      Set<String> tail = new HashSet<>();
      for (int r = 1; r <= 30; r++) {
        Set<String> unique = new HashSet<>();
        int block = Math.min(n / 2, Math.max(1, n / 4));
        for (int i = 0; i < n; i++) {
          String id = c.take();
          assertTrue(unique.add(id));
          if (i < block) assertFalse(tail.contains(id));
        }
        assertEquals(n, unique.size());
        assertEquals(r, c.pass);
        tail = new HashSet<>(c.played.subList(n - block, n));
      }
    }
  }

  @Test
  public void rescanningAndRemixingDoesNotReintroducePlayedSongs() {
    Cycle c = new Cycle(new Random(7));
    c.reconcile(ids(1000));
    c.select("347");
    for (int i = 0; i < 250; i++) c.take();
    List<String> old = new ArrayList<>(c.played);
    String deleted = c.left.get(5);
    List<String> update = ids(1001);
    update.remove(deleted);
    c.reconcile(update);
    c.mix();
    c.move(10, 0);
    assertEquals(old, c.played);
    assertTrue(Collections.disjoint(old, c.left));
    assertEquals(749, c.left.size());
    assertTrue(c.left.contains("1000"));
    assertFalse(c.left.contains(deleted));
  }

  @Test
  public void stableOnRestoreAndEmptySafe() {
    Cycle c = new Cycle(new Random(5));
    assertNull(c.take());
    c.reconcile(ids(72));
    for (int k = 0; k < 24; k++) c.take();
    Cycle copy = new Cycle(new Random(80));
    copy.left.addAll(c.left);
    copy.played.addAll(c.played);
    copy.reconcile(ids(72));
    assertEquals(c.left, copy.left);
    assertEquals(c.played, copy.played);
    copy.reconcile(Collections.emptyList());
    assertNull(copy.take());
  }

  @Test
  public void playlistVisitsPreserveTheMainRound() {
    Cycle c = new Cycle(new Random(50)), library = new Cycle(new Random(42));
    c.reconcile(ids(100));
    String first = c.take();
    library.copyRound(c);
    c.reconcile(ids(6));
    library.select("2");
    c.copyRound(library);
    assertFalse(c.left.contains(first));
    assertFalse(c.left.contains("2"));
    assertEquals(100, c.left.size() + c.played.size());
  }

  @Test
  public void manualChoiceDoesNotDuplicateAnEntry() {
    Cycle c = new Cycle(new Random(6));
    c.reconcile(ids(6));
    c.select("3");
    c.select("3");
    c.select("2");
    assertEquals(2, c.played.size());
    assertEquals(4, c.left.size());
    assertTrue(Collections.disjoint(c.left, c.played));
  }
}
