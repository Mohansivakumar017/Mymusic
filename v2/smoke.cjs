// Render the real screens with a small fake library. Native playback is tested separately.
const assert = require("node:assert/strict");
const React = require("react"),
  { create, act } = require("react-test-renderer");
const ts = require("typescript"),
  fs = require("fs");
const songs = Array.from({ length: 6 }, (_, i) => ({
  id: String(i + 1),
  title: "Song " + (i + 1),
  album: "Album",
  artist: i < 3 ? "Artist A" : "Artist B",
  duration: 120000,
  added: 5,
  folder: "/Music",
  art: "content://media/" + i,
}));
let pref = {},
  commands = [],
  queue = {
    left: songs.map((t) => t.id),
    played: [],
    pass: 1,
    strict: true,
    shuffle: true,
    recent: [],
    counts: {},
    excluded: [],
    source: "All songs",
    fade: 0,
    preset: "Flat",
  };
let state = {
  rev: 1,
  id: "",
  playing: false,
  position: 0,
  duration: 120000,
  timer: 0,
  listen: 0,
  repeat: false,
};
const music = {
  info: async () =>
    JSON.stringify({ format: "WAV", "sample-rate": 44100, bitrate: 1411200 }),
  icon: async () => true,

  bar: () => {},
  request: async (cmd, raw) => {
    const a = JSON.parse(raw);
    commands.push(cmd);
    if (cmd === "prefs") return JSON.stringify(pref);
    if (cmd === "store") {
      pref = a;
      return "true";
    }
    if (cmd === "scan") return JSON.stringify(songs);
    if (cmd === "shuffle") {
      state.id = queue.left.shift();
      queue.played.push(state.id);
      state.playing = true;
      state.rev++;
    }
    if (cmd === "reorder") {
      assert.deepEqual([...a.ids].sort(), [...queue.left].sort());
      queue.left = a.ids;
    }
    if (cmd === "options") Object.assign(queue, a);
    if (cmd === "eq") {
      queue.preset = a.value;
      if (a.bands) queue.custom = a.bands;
    }
    if (cmd === "toggle") state.playing = !state.playing;
    return JSON.stringify({ ...state, queue });
  },
};
const noop = () => {},
  sub = { addEventListener: () => ({ remove: noop }) };
const native = {
  requireNativeComponent: (name) => name,
  DeviceEventEmitter: { addListener: () => ({ remove: noop }) },
  View: "View",
  Text: "Text",
  Image: "Image",
  Pressable: "Pressable",
  Modal: ({ visible, children }) => (visible ? children : null),
  ScrollView: "ScrollView",
  Switch: "Switch",
  TextInput: "TextInput",
  StyleSheet: {
    flatten: (x) => (Array.isArray(x) ? Object.assign({}, ...x) : x),
    absoluteFillObject: {},
  },
  Platform: { Version: 35 },
  FlatList: ({ data, renderItem, ListHeaderComponent }) =>
    React.createElement(
      "List",
      null,
      ListHeaderComponent,
      ...data.map((item, index) =>
        React.createElement(
          React.Fragment,
          { key: index },
          renderItem({ item, index }),
        ),
      ),
    ),
  StatusBar: "StatusBar",
  PermissionsAndroid: { PERMISSIONS: {}, check: async () => true },
  AppState: sub,
  BackHandler: sub,
  UIManager: {},
  ToastAndroid: { show: noop },
  NativeModules: { Music: music },
  Animated: {
    loop: () => ({ start: noop, stop: noop }),
    sequence: noop,
    Value: class {
      setValue() {}
      interpolate() {
        return 1;
      }
    },
    spring: () => ({ start: noop }),
    timing: () => ({ start: (cb) => cb?.({ finished: true }) }),
    View: "Animated.View",
  },
  PanResponder: { create: () => ({}) },
  useWindowDimensions: () => ({ width: 380, height: 810 }),
};
const svg = new Proxy(
  { __esModule: true, default: "Svg" },
  { get: (t, p) => t[p] || p },
);
const code = ts.transpileModule(fs.readFileSync("Library.tsx", "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    jsx: ts.JsxEmit.ReactJSX,
    esModuleInterop: true,
    target: ts.ScriptTarget.ES2020,
  },
}).outputText;
let output = {};
new Function("require", "exports", code)(
  (name) =>
    name === "react-native"
      ? native
      : name.includes("svg") || name.includes("lucide")
        ? svg
        : require(name),
  output,
);
async function test() {
  let tree;
  await act(async () => {
    tree = create(React.createElement(output.default));
  });
  const press = async (text) =>
    act(async () => {
      const b = tree.root
        .findAllByType("Pressable")
        .find(
          (p) =>
            p.props.accessibilityLabel === text ||
            p.findAllByType("Text").some((t) => t.children.join("") === text),
        );
      assert(b, "Missing " + text);
      b.props.onPress();
    });
  await press("Shuffle all");
  assert.equal(state.id, "1");
  await press("Settings");
  await press("Ocean");
  assert.equal(pref.accent, "Ocean");
  for (const i of [0, 1, 0, 1])
    await act(async () =>
      tree.root.findAllByType("Switch")[i].props.onValueChange(),
    );
  assert(pref.dark && pref.glass && pref.accent === "Ocean");
  await press("Black");
  assert.equal(pref.accent, "Black");
  await press("Ocean");
  await press("Glass intensity");
  await press("Vivid");
  assert.equal(pref.strength, 3);
  await press("Sound & automation");
  for (const name of [
    "Volume normalization",
    "Skip edge silence",
    "Bluetooth autoplay",
    "Fade sleep timer",
  ])
    await act(async () =>
      tree.root
        .findAllByType("Switch")
        .find((x) => x.props.accessibilityLabel === name)
        .props.onValueChange(),
    );
  assert(queue.normalize && queue.trim && queue.bluetooth && !queue.gentle);
  await press("Close");
  await press("App icon");
  await press("Midnight");
  assert.equal(pref.icon, "Midnight");
  await press("Equalizer");
  await press("Custom");
  await press("Raise Bass");
  assert.equal(queue.custom[0], 1);
  await press("Close");
  await press("Listening statistics");
  await press("Close");
  await press("Library");
  await press("Queue");
  await press("Order remaining songs");
  await press("Artist separation");
  let prev = songs[0].artist;
  for (const id of queue.left) {
    let next = songs[Number(id) - 1].artist;
    assert.notEqual(next, prev);
    prev = next;
  }
  for (const mode of ["Discovery", "Forgotten songs", "Random"]) {
    await press("Order remaining songs");
    await press(mode);
  }
  await press("Home");
  await press("Search");
  await press("Playlists");
  await press("Library");
  await press("Albums");
  await press("Artists");
  await press("Folders");
  await press("Songs");
  await press("Options for Song 2");
  await press("Audio details");
  await press("Close");
  await press("Options for Song 2");
  await press("Edit song");
  await act(async () =>
    tree.root
      .findAllByType("TextInput")
      .find((x) => x.props.accessibilityLabel === "title")
      .props.onChangeText("Test edit"),
  );
  await press("Save changes");
  assert.equal(pref.edits["2"].title, "Test edit");
  await press("Options for Test edit");
  await press("Like song");
  assert.deepEqual(pref.liked, ["2"]);
  await press("Pause");
  assert(!state.playing);
  await press("Play");
  assert(state.playing);
  await act(async () =>
    tree.root
      .findAllByType("Pressable")
      .filter((p) =>
        p.findAllByType("Text").some((t) => t.children.join("") === "Song 1"),
      )
      .pop()
      .props.onPress(),
  );
  await press("Lyrics");
  await press("Lyrics");
  await press("Song options");
  await press("A–B loop");
  await press("Set A here");
  await press("Clear loop");
  await press("Close");
  await press("Collapse");
  assert.equal(commands.filter((x) => x === "shuffle").length, 1);
  assert(!commands.includes("select"));
  await act(async () => tree.unmount());
  console.log(
    "Library, shuffle, appearance combinations, navigation, favorites, transport and full player passed",
  );
}
test().catch((e) => {
  console.error(e);
  process.exit(1);
});
