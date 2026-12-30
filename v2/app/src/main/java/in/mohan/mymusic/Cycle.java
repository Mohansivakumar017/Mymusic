package in.mohan.mymusic;

import java.util.*;

/** One occurrence per ID per pass. The displayed library is never the queue. */
final class Cycle {
  final ArrayList<String> played = new ArrayList<>(), left = new ArrayList<>();
  final Random rng;
  boolean strict = false, shuffled = true;
  int pass = 1;

  Cycle(Random rng) {
    this.rng = rng;
  }

  void reconcile(Collection<String> ids) {
    Set<String> missing = new LinkedHashSet<>(ids);
    played.removeIf(s -> !missing.remove(s));
    left.removeIf(s -> !missing.remove(s));
    if (!missing.isEmpty()) {
      left.addAll(missing);
      if (shuffled) Collections.shuffle(left, rng);
    }
  }

  void copyRound(Cycle other) {
    played.clear();
    played.addAll(other.played);
    left.clear();
    left.addAll(other.left);
    pass = other.pass;
  }

  void mix() {
    shuffled = true;
    Collections.shuffle(left, rng);
  }

  void refill() {
    if (!left.isEmpty() || played.isEmpty()) return;
    pass++;
    if (!shuffled || strict) left.addAll(played);
    else {
      // Hold the most recent quarter back from the start of the next pass.
      int n = played.size(), block = Math.min(n / 2, Math.max(1, n / 4));
      List<String> initial = new ArrayList<>(played.subList(0, n - block));
      Collections.shuffle(initial, rng);
      left.addAll(initial.subList(0, block));
      List<String> rest = new ArrayList<>(initial.subList(block, initial.size()));
      rest.addAll(played.subList(n - block, n));
      Collections.shuffle(rest, rng);
      left.addAll(rest);
    }
    played.clear();
  }

  String take() {
    refill();
    if (left.isEmpty()) return null;
    String id = left.remove(0);
    played.add(id);
    return id;
  }

  void select(String id) {
    left.remove(id);
    played.remove(id);
    played.add(id);
  }

  void move(int from, int to) {
    if (from >= 0 && to >= 0 && from < left.size() && to < left.size())
      left.add(to, left.remove(from));
  }
}
