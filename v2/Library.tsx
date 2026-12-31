import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  createContext,
  useContext,
} from "react";
import {
  View,
  Text,
  Image,
  Pressable,
  StyleSheet,
  FlatList,
  ScrollView,
  TextInput,
  Modal,
  StatusBar,
  Switch,
  NativeModules,
  Platform,
  PermissionsAndroid,
  Linking,
  AppState,
  BackHandler,
  Alert,
  ToastAndroid,
  PanResponder,
  Animated,
  useWindowDimensions,
  UIManager,
} from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Circle,
  Path,
} from "react-native-svg";
import {
  AudioLines,
  Search,
  Heart,
  Music2,
  ListMusic,
  ListEnd,
  Settings2,
  Ellipsis,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  ArrowDownWideNarrow,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Repeat1,
  Repeat,
  Timer,
  Plus,
  X,
  Sun,
  Moon,
  Blend,
  Folder,
  SlidersVertical,
  RefreshCw,
  MicVocal,
  LibraryBig,
  Clock3,
  ChartNoAxesColumn,
  FileText,
  ArrowDownToLine,
  ArrowUpFromLine,
  Trash2,
  Check,
  Headphones,
  RotateCcw,
  FolderClosed,
} from "lucide-react-native";

type Song = {
  id: string;
  title: string;
  album: string;
  artist: string;
  duration: number;
  added: number;
  art: string;
  folder: string;
};
type List = { key: string; name: string; ids: string[] };
type Prefs = {
  dark: boolean;
  glass: boolean;
  liked: string[];
  lists: List[];
  sort: string;
  lyrics: Record<string, string>;
};
type Queue = {
  left: string[];
  played: string[];
  pass: number;
  strict: boolean;
  shuffle: boolean;
  recent: string[];
  counts: Record<string, number>;
  excluded: string[];
  source: string;
  fade: number;
  preset: string;
};
type State = {
  id: string;
  playing: boolean;
  position: number;
  duration: number;
  rev: number;
  queue: Queue;
  timer: number;
  listen: number;
  repeat: boolean;
};
const initial: Prefs = {
  dark: true,
  glass: true,
  liked: [],
  lists: [],
  sort: "Title",
  lyrics: {},
};
const empty: State = {
  id: "",
  playing: false,
  position: 0,
  duration: 0,
  rev: 0,
  timer: 0,
  listen: 0,
  repeat: false,
  queue: {
    left: [],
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
  },
};
const M = NativeModules.Music;
const call = async (action: string, args: any = {}) =>
  JSON.parse(await M.request(action, JSON.stringify(args)));
const toast = (s: string) => ToastAndroid.show(s, ToastAndroid.SHORT);
const time = (ms: number) => {
  let s = Math.floor(Math.max(0, ms || 0) / 1000);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
};
const row = { flexDirection: "row", alignItems: "center" } as const;
const center = { alignItems: "center", justifyContent: "center" } as const;
const fill = StyleSheet.absoluteFillObject;
const bold = { fontWeight: "700", letterSpacing: -0.5 } as const;
const palette = (dark: boolean, glass: boolean) => ({
  dark,
  glass,
  bg: dark ? "#101016" : "#F6F5FC",
  fg: dark ? "#FAF9FF" : "#201D32",
  sub: dark ? "#B3B0C2" : "#66617A",
  line: dark ? "#FFFFFF1F" : "#28195818",
  accent: dark ? "#C1ABFF" : "#6540C2",
  ink: dark ? "#241244" : "white",
  panel: dark ? "#22212D" : "#FFFFFF",
  soft: dark ? "#312B43" : "#EAE3FF",
  high: dark ? "#FFC39C" : "#9F420D",
});
const Colors = createContext(palette(true, true));
function T({ children, size = 15, muted = false, style, lines = 1 }: any) {
  const c = useContext(Colors);
  return (
    <Text
      numberOfLines={lines}
      style={[
        {
          color: muted ? c.sub : c.fg,
          fontSize: size,
          includeFontPadding: false,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
function Btn({
  icon: I,
  label,
  onPress,
  size = 22,
  color,
  bg,
  dim = 44,
  solid = false,
  style,
}: any) {
  const c = useContext(Colors);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={
        label === "Pause" || label === "Play" ? "transportToggle" : undefined
      }
      hitSlop={3}
      onPress={onPress}
      style={({ pressed }) => [
        center,
        {
          width: dim,
          height: dim,
          borderRadius: dim / 2,
          backgroundColor: bg,
          opacity: pressed ? 0.55 : 1,
        },
        style,
      ]}
    >
      <I
        size={size}
        strokeWidth={1.95}
        color={color || c.fg}
        fill={solid ? color || c.fg : "none"}
      />
    </Pressable>
  );
}
function Gradient({
  colors,
  vertical = false,
}: {
  colors: string[];
  vertical?: boolean;
}) {
  return (
    <View pointerEvents="none" style={fill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient
            id="fade"
            x1="0%"
            y1="0%"
            x2={vertical ? "0%" : "100%"}
            y2="100%"
          >
            {colors.map((x, i) => (
              <Stop
                key={i}
                offset={i / (colors.length - 1)}
                stopColor={x.slice(0, 7)}
                stopOpacity={
                  x.length === 9 ? parseInt(x.slice(7), 16) / 255 : 1
                }
              />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fade)" />
      </Svg>
    </View>
  );
}
const swatches = [
  ["#D589FF", "#6952D7", "#251B54"],
  ["#FFCC89", "#EF6D64", "#631847"],
  ["#8DEFD5", "#2B93AC", "#20295B"],
  ["#FC93B4", "#A63378", "#321C4E"],
  ["#90B8FF", "#5161BE", "#312050"],
];
function Cover({
  song,
  size,
  radius = 13,
}: {
  song?: Song;
  size: number;
  radius?: number;
}) {
  const [bad, set] = useState("");
  const n = Number(song?.id || 0) % 5;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        overflow: "hidden",
        backgroundColor: "#352B53",
      }}
    >
      <Gradient colors={swatches[n]} />
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Circle cx="50" cy="50" r="38" fill="#161225" fillOpacity={0.66} />
        {[16, 19, 22, 26, 29, 32, 35].map((r) => (
          <Circle
            key={r}
            cx="50"
            cy="50"
            r={r}
            fill="none"
            stroke="#FEFAFF"
            strokeOpacity={0.17}
            strokeWidth=".6"
          />
        ))}
        <Circle cx="50" cy="50" r="12" fill={swatches[n][0]} />
        <Circle cx="50" cy="50" r="3" fill="#1A152B" />
        <Path
          d="M50 50L21 25A38 38 0 0 1 45 12Z M50 50L79 75A38 38 0 0 1 55 88Z"
          fill="#FFFFFF"
          fillOpacity=".12"
        />
      </Svg>
      {song && bad !== song.art && (
        <Image
          source={{ uri: song.art }}
          onError={() => set(song.art)}
          style={fill}
        />
      )}
    </View>
  );
}
function Panel({ children, style, song }: any) {
  const c = useContext(Colors);
  return (
    <View
      style={[
        {
          borderRadius: 24,
          overflow: "hidden",
          backgroundColor: c.panel,
          borderColor: c.line,
          borderWidth: 1,
        },
        style,
      ]}
    >
      {c.glass && (
        <View pointerEvents="none" style={fill}>
          {song && (
            <Image
              source={{ uri: song.art }}
              style={[fill, { opacity: 0.28 }]}
              blurRadius={28}
            />
          )}
          <Gradient
            colors={
              c.dark
                ? ["#C7BAFF27", "#8870E20D", "#FFA1C218"]
                : ["#FFFFFFEE", "#DDCEFF66", "#FFFFFF9A"]
            }
          />
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 15,
              right: 15,
              height: 1,
              backgroundColor: c.dark ? "#FFFFFF44" : "#FFFFFF",
            }}
          />
        </View>
      )}
      {children}
    </View>
  );
}
function Action({ children, onPress, secondary = false, icon: I }: any) {
  const c = useContext(Colors);
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        row,
        center,
        {
          paddingHorizontal: 17,
          height: 46,
          gap: 8,
          borderRadius: 25,
          backgroundColor: secondary ? c.soft : c.accent,
          opacity: pressed ? 0.65 : 1,
        },
      ]}
    >
      {I && <I color={secondary ? c.accent : c.ink} size={19} />}
      <T style={{ color: secondary ? c.accent : c.ink, ...bold }}>{children}</T>
    </Pressable>
  );
}
function Item({ icon: I, title, sub, onPress, end, danger = false }: any) {
  const c = useContext(Colors);
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        row,
        {
          opacity: pressed ? 0.58 : 1,
          minHeight: 58,
          paddingVertical: 10,
          gap: 13,
          paddingHorizontal: 14,
        },
      ]}
    >
      {I && <I color={danger ? "#ED6582" : c.accent} size={21} />}
      <View style={{ flex: 1, gap: 4 }}>
        <T style={{ fontWeight: "600", color: danger ? "#ED6582" : c.fg }}>
          {title}
        </T>
        {!!sub && (
          <T muted lines={4} size={13}>
            {sub}
          </T>
        )}
      </View>
      {end ?? (onPress ? <ChevronRight color={c.sub} size={17} /> : null)}
    </Pressable>
  );
}
function Seek({ position, duration, seek }: any) {
  const c = useContext(Colors),
    [w, width] = useState(1),
    [drag, set] = useState<number | null>(null);
  const x = (e: any) => Math.max(0, Math.min(1, e.nativeEvent.locationX / w));
  const frac = drag ?? Math.min(1, position / Math.max(1, duration));
  return (
    <View>
      <View
        style={{ height: 34, justifyContent: "center" }}
        onLayout={(e) => width(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => set(x(e))}
        onResponderMove={(e) => set(x(e))}
        onResponderTerminate={() => set(null)}
        onResponderRelease={(e) => {
          seek(Math.round(x(e) * duration));
          set(null);
        }}
      >
        <View
          pointerEvents="none"
          style={{ height: 6, borderRadius: 4, backgroundColor: c.line }}
        >
          <View
            style={{
              width: frac * w,
              height: 6,
              borderRadius: 4,
              backgroundColor: c.accent,
            }}
          />
          <View
            style={{
              width: 14,
              height: 14,
              backgroundColor: c.accent,
              borderRadius: 10,
              position: "absolute",
              top: -4,
              left: frac * (w - 14),
            }}
          />
        </View>
      </View>
      <View style={[row, { justifyContent: "space-between" }]}>
        <T muted size={12}>
          {time(frac * duration)}
        </T>
        <T muted size={12}>
          {time(duration)}
        </T>
      </View>
    </View>
  );
}
function Blank({ icon: I = Music2, title, sub, children }: any) {
  const c = useContext(Colors);
  return (
    <View
      style={[center, { marginHorizontal: 14, paddingVertical: 42, gap: 15 }]}
    >
      <View
        style={[
          center,
          { backgroundColor: c.soft, borderRadius: 27, width: 76, height: 76 },
        ]}
      >
        <I color={c.accent} size={36} />
      </View>
      <T size={21} style={bold}>
        {title}
      </T>
      <T
        muted
        lines={5}
        style={{ textAlign: "center", lineHeight: 22, maxWidth: 310 }}
      >
        {sub}
      </T>
      {children}
    </View>
  );
}
const permission =
  Number(Platform.Version) >= 33
    ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO
    : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
const tabs = ["Songs", "Albums", "Artists", "Folders"];
const sections = ["Library", "Playlists", "Queue", "Settings"];
const sorts = ["Title", "Artist", "Newest", "Duration"];
const timerOptions = [0, 5, 10, 15, 30, 45, 60, 90];
const remove = (arr: string[], id: string) => arr.filter((t) => t !== id);
const toggle = (arr: string[], id: string) =>
  arr.includes(id) ? remove(arr, id) : [id, ...arr];
const byName = (a: string, b: string) =>
  a.toLowerCase().localeCompare(b.toLowerCase());
const folderName = (f: string) => f.split("/").filter(Boolean).pop() || f;
const loadSongs = (ids: string[], by: Map<string, Song>) =>
  ids.map((i) => by.get(i)).filter((s): s is Song => !!s);
export default function Library() {
  const { width, height } = useWindowDimensions();
  const [prefs, setPrefs] = useState(initial),
    [state, setState] = useState(empty),
    [songs, setSongs] = useState<Song[]>([]);
  const [status, setStatus] = useState("Loading"),
    [page, setPage] = useState(0),
    [tab, setTab] = useState(0);
  const [detail, open] = useState(""),
    [search, setSearch] = useState(false),
    [term, query] = useState("");
  const [sheet, show] = useState(""),
    [full, expand] = useState(false),
    [chosen, choose] = useState<Song>(),
    [draft, edit] = useState("");
  const [lyricMode, lyrics] = useState(false),
    [pendingSong, queueSong] = useState<string>("");
  const observed = useRef(0),
    rev = useRef(0),
    busy = useRef(false),
    index = useRef(0),
    applied = useRef(0),
    active = useRef(true);
  const c = useMemo(
    () => palette(prefs.dark, prefs.glass),
    [prefs.dark, prefs.glass],
  );
  const q = state.queue;
  const visible = useMemo(
    () => songs.filter((s) => !q.excluded.includes(s.folder)),
    [songs, q.excluded],
  );
  const by = useMemo(() => new Map(visible.map((s) => [s.id, s])), [visible]);
  const current = by.get(state.id);
  const list = prefs.lists.find((l) => l.key === detail);
  const save = (diff: Partial<Prefs>) => {
    const next = { ...prefs, ...diff };
    setPrefs(next);
    call("store", next).catch(() => toast("Unable to save settings"));
  };
  async function send(cmd: string, args: any = {}) {
    const stamp = ++index.current;
    try {
      const s = await call(cmd, { ...args, rev: rev.current });
      if (stamp < applied.current) return;
      applied.current = stamp;
      rev.current = s.rev;
      setState((old) => ({ ...s, queue: s.queue || old.queue }));
      if (
        s.catalogVersion != null &&
        s.catalogVersion !== observed.current &&
        !busy.current
      ) {
        observed.current = s.catalogVersion;
        scan();
      }
      if (s.error) toast(s.error);
    } catch (e) {
      toast("Could not update playback");
    }
  }
  async function scan(ask = false) {
    if (busy.current) return;
    busy.current = true;
    try {
      let allowed = await PermissionsAndroid.check(permission);
      if (!allowed && ask)
        allowed = (await PermissionsAndroid.request(permission)) === "granted";
      if (!allowed) {
        setStatus("Access");
        return;
      }
      const result = await call("scan");
      setSongs(result);
      setStatus("Ready");
      await send("state");
    } catch (e) {
      setStatus("Failed");
    } finally {
      busy.current = false;
    }
  }
  useEffect(() => {
    UIManager.setLayoutAnimationEnabledExperimental?.(true);
    call("prefs")
      .then((p) => setPrefs({ ...initial, ...p }))
      .catch(() => {});
    scan();
    const sub = AppState.addEventListener("change", (s) => {
      active.current = s === "active";
      if (active.current) {
        scan();
        send("state");
      }
    });
    const timer = setInterval(() => {
      if (active.current && !busy.current) send("state");
    }, 600);
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  useEffect(() => {
    M.bar(!prefs.dark);
  }, [prefs.dark]);
  function navigate(n: number) {
    setSearch(false);
    query("");
    open("");
    setPage(n);
    expand(false);
    show("");
  }
  function back() {
    if (sheet) show("");
    else if (full) expand(false);
    else if (search) {
      setSearch(false);
      query("");
    } else if (detail) open("");
    else if (page) navigate(0);
    else return false;
    return true;
  }
  useEffect(() => {
    let b = BackHandler.addEventListener("hardwareBackPress", back);
    return () => b.remove();
  });
  const collection = useMemo(() => {
    if (page === 2) return loadSongs(q.left, by);
    if (page === 1) {
      if (detail === "liked") return loadSongs(prefs.liked, by);
      if (detail === "recent") return loadSongs(q.recent, by);
      if (detail === "top")
        return visible
          .filter((s) => q.counts[s.id])
          .sort((a, b) => q.counts[b.id] - q.counts[a.id]);
      if (list) return loadSongs(list.ids, by);
    }
    return detail
      ? visible.filter(
          (s) => [s.title, s.album, s.artist, s.folder][tab] === detail,
        )
      : visible;
  }, [page, tab, visible, by, q, detail, prefs.liked, list]);
  const filtered = useMemo(() => {
    let f = term
      ? collection.filter((s) =>
          [s.title, s.album, s.artist]
            .join(" ")
            .toLowerCase()
            .includes(term.trim().toLowerCase()),
        )
      : collection;
    if (page !== 0) return f;
    return [...f].sort((a, b) =>
      prefs.sort === "Newest"
        ? b.added - a.added
        : prefs.sort === "Duration"
          ? b.duration - a.duration
          : byName(
              prefs.sort === "Artist" ? a.artist : a.title,
              prefs.sort === "Artist" ? b.artist : b.title,
            ),
    );
  }, [collection, term, prefs.sort, page]);
  const groups = useMemo(() => {
    const map = new Map<string, { name: string; song: Song; count: number }>();
    if (!detail && tab && page === 0)
      for (const s of filtered) {
        const key = [s.title, s.album, s.artist, s.folder][tab];
        let g = map.get(key);
        if (g) g.count++;
        else map.set(key, { name: key, song: s, count: 1 });
      }
    return [...map.values()].sort((a, b) => byName(a.name, b.name));
  }, [filtered, tab, page, detail]);
  const name =
    page === 1
      ? list?.name ||
        (
          {
            liked: "Liked songs",
            top: "Most played",
            recent: "Recently played",
          } as Record<string, string>
        )[detail]
      : tab === 3
        ? folderName(detail)
        : detail;
  const scope =
    !detail && !term
      ? { all: true }
      : {
          all: false,
          name: term ? "Search results" : name,
          ids: filtered.map((s) => s.id),
        };
  function start(id?: string) {
    if (!filtered.length) return;
    send(id ? "select" : "shuffle", { ...scope, id });
  }
  function toggleLike(id: string) {
    save({ liked: toggle(prefs.liked, id) });
  }
  function more(s: Song) {
    choose(s);
    show("Track");
  }
  function newList(id = "") {
    queueSong(id);
    edit("");
    show("New playlist");
  }
  function confirm(title: string, body: string, act: () => void) {
    Alert.alert(title, body, [
      { text: "Cancel" },
      { text: "Continue", onPress: act },
    ]);
  }
  const bottom = Number(Platform.Version) >= 35 ? 56 : 9;
  const top = (StatusBar.currentHeight || 24) + 10;
  const artSize = Math.max(145, Math.min(width - 64, height * 0.405, 480));
  const slide = useRef(new Animated.Value(0)).current;
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 || g.dy > 14,
        onPanResponderMove: (_, g) => slide.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 90) expand(false);
          else if (Math.abs(g.dx) > 60) send(g.dx < 0 ? "next" : "prev");
          Animated.spring(slide, { toValue: 0, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () => slide.setValue(0),
      }),
    [],
  );
  const playButton = (dim = 46) => (
    <Btn
      icon={state.playing ? Pause : Play}
      solid
      size={dim * 0.45}
      label={state.playing ? "Pause" : "Play"}
      dim={dim}
      bg={c.accent}
      color={c.ink}
      onPress={() => send("toggle")}
    />
  );
  const liked = (s: Song) => (
    <Btn
      icon={Heart}
      label="Favorite"
      solid={prefs.liked.includes(s.id)}
      color={prefs.liked.includes(s.id) ? "#F66792" : c.sub}
      onPress={() => toggleLike(s.id)}
    />
  );
  const titleStyle = { ...bold, fontSize: 30, letterSpacing: -1.2 };
  const smallLabel = (s: string) => (
    <T
      size={12}
      style={{
        color: c.accent,
        fontWeight: "700",
        letterSpacing: 1.35,
        marginTop: 18,
        marginBottom: 10,
      }}
    >
      {s.toUpperCase()}
    </T>
  );
  function track({ item: s, index: i }: { item: Song; index: number }) {
    const playing = state.id === s.id && page !== 2;
    return (
      <Pressable
        onLongPress={() => more(s)}
        onPress={() => (page === 2 ? send("jump", { id: s.id }) : start(s.id))}
        style={({ pressed }) => [
          row,
          { height: 73, opacity: pressed ? 0.55 : 1, gap: 12 },
        ]}
      >
        <Cover song={s} size={52} />
        <View style={{ flex: 1, gap: 5 }}>
          <View style={[row, { gap: 6 }]}>
            {playing && <AudioLines size={16} color={c.accent} />}
            <T
              style={{
                flexShrink: 1,
                fontWeight: "600",
                color: playing ? c.accent : c.fg,
              }}
              size={16}
            >
              {s.title}
            </T>
          </View>
          <T size={13} muted>
            {s.artist}
            {detail === "top" ? "  ·  " + q.counts[s.id] + " plays" : ""}
          </T>
        </View>
        {page === 2 ? (
          <View style={row}>
            <Btn
              label="Move up"
              icon={ChevronUp}
              dim={38}
              onPress={() => send("move", { from: i, to: i - 1 })}
            />
            <Btn
              label="Move down"
              icon={ChevronDown}
              dim={38}
              onPress={() => send("move", { from: i, to: i + 1 })}
            />
          </View>
        ) : (
          <>
            {prefs.liked.includes(s.id) && (
              <Heart size={13} color="#F66792" fill="#F66792" />
            )}
            <T muted size={12}>
              {time(s.duration)}
            </T>
            <Btn
              icon={Ellipsis}
              label={"Options for " + s.title}
              dim={34}
              size={21}
              color={c.sub}
              onPress={() => more(s)}
            />
          </>
        )}
      </Pressable>
    );
  }

  function access() {
    return (
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          ...center,
          paddingHorizontal: 18,
        }}
      >
        <Panel
          style={{
            width: "100%",
            padding: 22,
            minHeight: 176,
            justifyContent: "center",
          }}
        >
          <Gradient colors={["#5534AE", "#352773", "#1C1B37"]} />
          <View
            style={{
              ...fill,
              alignItems: "flex-end",
              justifyContent: "center",
              right: -34,
              transform: [{ rotate: "19deg" }],
            }}
          >
            <Cover size={178} radius={90} />
          </View>
          <AudioLines size={34} color="#E0CEFF" />
          <T size={28} style={{ ...bold, color: "white", marginTop: 10 }}>
            MyMusic
          </T>
          <T style={{ color: "#E1D8FA", marginTop: 5 }}>On this device</T>
        </Panel>
        <Blank
          icon={Headphones}
          title={
            status === "Loading"
              ? "Reading your music…"
              : status === "Access"
                ? "Find your music"
                : status === "Failed"
                  ? "Library unavailable"
                  : "No tracks yet"
          }
          sub={
            status === "Access"
              ? "Allow access to audio so MyMusic can find and play songs on this phone. Your files stay on your device."
              : status === "Loading"
                ? "Looking for audio files on this device."
                : "Add songs to your Music folder, then scan again."
          }
        >
          {status !== "Loading" && (
            <Action
              icon={status === "Access" ? Music2 : RefreshCw}
              onPress={() => scan(true)}
            >
              {status === "Access" ? "Allow audio access" : "Scan again"}
            </Action>
          )}
          {(status === "Access" || status === "Failed") && (
            <Pressable onPress={() => Linking.openSettings()}>
              <T style={{ color: c.accent }}>Open Android settings</T>
            </Pressable>
          )}
        </Blank>
      </ScrollView>
    );
  }
  function libraryHeader() {
    return (
      <>
        {page === 0 && !detail && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 7, paddingVertical: 12 }}
          >
            {tabs.map((v, i) => (
              <Pressable
                key={v}
                onPress={() => setTab(i)}
                style={{
                  borderRadius: 22,
                  backgroundColor: i === tab ? c.fg : c.panel,
                  paddingHorizontal: 16,
                  paddingVertical: 10,
                }}
              >
                <T
                  size={14}
                  style={{ fontWeight: "600", color: i === tab ? c.bg : c.sub }}
                >
                  {v}
                </T>
              </Pressable>
            ))}
          </ScrollView>
        )}
        {page === 0 && !detail && !term && !!visible.length && (
          <Panel style={{ marginVertical: 8 }} song={current}>
            <View
              style={{
                position: "absolute",
                right: -48,
                top: -15,
                transform: [{ rotate: "17deg" }],
              }}
            >
              <Cover song={current || visible[0]} size={190} radius={100} />
            </View>
            <Gradient
              colors={
                c.dark
                  ? ["#332855F8", "#3F2B7295", "#251A5900"]
                  : ["#E3D9FFF8", "#E3D9FF88", "#E3D9FF00"]
              }
            />
            <View style={{ padding: 18, alignItems: "flex-start", gap: 8 }}>
              <T
                size={12}
                style={{
                  color: c.dark ? "#E1D4FF" : c.accent,
                  letterSpacing: 1.4,
                  fontWeight: "700",
                }}
              >
                ON DEVICE
              </T>
              <T size={25} style={{ ...bold, marginBottom: 5 }}>
                {visible.length} {visible.length === 1 ? "song" : "songs"}
              </T>
              <Action
                icon={Shuffle}
                onPress={() => {
                  send("shuffle", { all: true });
                  if (state.playing) toast("Remaining songs shuffled");
                }}
              >
                Shuffle all
              </Action>
            </View>
          </Panel>
        )}
        {detail && (
          <View
            style={[
              row,
              { justifyContent: "space-between", marginVertical: 12 },
            ]}
          >
            <T muted>{filtered.length} tracks</T>
            <Action icon={Shuffle} onPress={() => start()}>
              Shuffle
            </Action>
          </View>
        )}
        {page === 0 && (
          <View
            style={[
              row,
              { justifyContent: "space-between", marginVertical: 7 },
            ]}
          >
            <T size={20} style={bold}>
              {term ? "Results" : detail || tab === 0 ? "Songs" : tabs[tab]}
            </T>
            {(!tab || detail) && (
              <Pressable
                onPress={() => show("Sort by")}
                style={[row, { gap: 7, height: 40 }]}
              >
                <ArrowDownWideNarrow size={17} color={c.sub} />
                <T size={14} muted>
                  {prefs.sort}
                </T>
              </Pressable>
            )}
          </View>
        )}
        {page === 2 && (
          <>
            <Panel style={{ marginVertical: 14, padding: 16 }} song={current}>
              <View style={[row, { gap: 14 }]}>
                <Cover size={62} song={current} />
                <View style={{ flex: 1, gap: 6 }}>
                  <T style={bold}>{current?.title || "Ready to play"}</T>
                  <T muted size={13}>
                    {q.source} · Round {q.pass}
                  </T>
                </View>
                {playButton(40)}
              </View>
              <View
                style={{
                  marginVertical: 14,
                  height: 5,
                  borderRadius: 4,
                  backgroundColor: c.line,
                  overflow: "hidden",
                }}
              >
                <View
                  style={{
                    height: 5,
                    width: ((100 * q.played.length) /
                      Math.max(1, q.played.length + q.left.length) +
                      "%") as any,
                    backgroundColor: c.accent,
                  }}
                />
              </View>
              <View style={[row, { justifyContent: "space-between" }]}>
                <T muted size={13}>
                  {q.played.length} played · {q.left.length} left
                </T>
                <T size={13} style={{ color: c.accent }}>
                  {q.strict ? "Full separation" : "Fresh rounds"}
                </T>
              </View>
            </Panel>
            <View style={[row, { justifyContent: "space-between" }]}>
              <T style={bold} size={21}>
                Up next
              </T>
              <Btn
                icon={Shuffle}
                label="Shuffle remaining"
                onPress={() => {
                  send(
                    "shuffle",
                    q.source === "All songs"
                      ? { all: true }
                      : {
                          all: false,
                          ids: [...q.played, ...q.left],
                          name: q.source,
                        },
                  );
                  toast("Remaining songs shuffled");
                }}
              />
            </View>
          </>
        )}
      </>
    );
  }
  function playlists() {
    return (
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 24 }}
      >
        {smallLabel("Your collection")}
        <Panel song={current}>
          {[
            ["Liked songs", "liked", Heart, prefs.liked.length],
            ["Recently played", "recent", Clock3, q.recent.length],
            [
              "Most played",
              "top",
              ChartNoAxesColumn,
              Object.keys(q.counts).length,
            ],
          ].map(([label, key, I, count]: any) => (
            <Item
              key={key}
              icon={I}
              title={label}
              sub={count + " tracks"}
              onPress={() => open(key)}
            />
          ))}
        </Panel>
        <View
          style={[
            row,
            { marginTop: 18, marginBottom: 8, justifyContent: "space-between" },
          ]}
        >
          <T size={21} style={bold}>
            My playlists
          </T>
          <Btn
            label="Create playlist"
            icon={Plus}
            color={c.accent}
            bg={c.soft}
            dim={38}
            onPress={() => newList()}
          />
        </View>
        {prefs.lists.map((l) => (
          <Item
            key={l.key}
            icon={ListMusic}
            title={l.name}
            sub={l.ids.length + " songs"}
            onPress={() => open(l.key)}
            end={
              <Btn
                label="Delete playlist"
                icon={Trash2}
                color={c.sub}
                size={18}
                onPress={() =>
                  confirm(
                    "Delete playlist?",
                    l.name +
                      " will be removed. Your music files will stay on your device.",
                    () => save({ lists: prefs.lists.filter((x) => x !== l) }),
                  )
                }
              />
            }
          />
        ))}
        {!prefs.lists.length && (
          <Blank
            icon={ListMusic}
            title="Make your first playlist"
            sub="Use the menu beside a song to add it to a playlist."
          >
            <Action onPress={() => newList()} icon={Plus}>
              New playlist
            </Action>
          </Blank>
        )}
      </ScrollView>
    );
  }
  const switcher = (value: boolean, onChange: () => void) => (
    <Switch
      value={value}
      onValueChange={onChange}
      thumbColor={value ? c.accent : c.sub}
      trackColor={{ false: c.line, true: c.dark ? "#61518E" : "#CEC0FF" }}
    />
  );
  async function restore() {
    try {
      const data = await M.file("open", "");
      if (!data) return;
      const obj = JSON.parse(data);
      const valid = (a: any) =>
        Array.isArray(a) && a.every((x) => typeof x === "string");
      const p = obj.preferences;
      if (
        obj.format !== "mymusic-v2" ||
        !p ||
        !valid(p.liked) ||
        !Array.isArray(p.lists) ||
        !p.lists.every(
          (l: any) =>
            typeof l?.name === "string" &&
            typeof l.key === "string" &&
            valid(l.ids),
        ) ||
        !sorts.includes(p.sort) ||
        !p.lyrics ||
        typeof p.lyrics !== "object" ||
        !Object.values(p.lyrics).every((x) => typeof x === "string") ||
        typeof p.dark !== "boolean" ||
        typeof p.glass !== "boolean"
      )
        throw Error();
      confirm(
        "Restore library?",
        "Replace your playlists, likes, lyrics and appearance with this backup?",
        () => save(p),
      );
    } catch {
      toast("This file is not a MyMusic backup");
    }
  }
  function settings() {
    return (
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 32 }}
      >
        {smallLabel("Appearance")}
        <Panel song={current}>
          <Item
            icon={prefs.dark ? Moon : Sun}
            title="Dark mode"
            end={switcher(prefs.dark, () => save({ dark: !prefs.dark }))}
          />
          <Item
            icon={Blend}
            title="Liquid Glass"
            sub="Translucent surfaces and soft reflections"
            end={switcher(prefs.glass, () => save({ glass: !prefs.glass }))}
          />
        </Panel>
        {smallLabel("Playback")}
        <Panel song={current}>
          <Item
            icon={Shuffle}
            title="Full separation"
            sub={
              q.strict
                ? "Play every other song before a repeat. Keep the same shuffled order each round."
                : "Shuffle a fresh order each round. Hold recent tracks back at the start."
            }
            end={switcher(q.strict, () => send("strict"))}
          />
          <Item
            icon={RotateCcw}
            title="Reset shuffle history"
            onPress={() =>
              confirm(
                "Start a new round?",
                "This makes previously played songs available again.",
                () => send("reset"),
              )
            }
          />
          <Item
            icon={SlidersVertical}
            title="Equalizer"
            sub={q.preset}
            onPress={() => show("Equalizer")}
          />
          <Item
            icon={AudioLines}
            title="Transitions"
            sub={
              q.fade ? q.fade + " second crossfade" : "Gapless where supported"
            }
            onPress={() => show("Transitions")}
          />
          <Item
            icon={Timer}
            title="Sleep timer"
            sub={
              state.timer
                ? time(state.timer - Date.now()) + " remaining"
                : "Off"
            }
            onPress={() => show("Sleep timer")}
          />
        </Panel>
        {smallLabel("Library")}
        <Panel>
          <Item
            icon={RefreshCw}
            title="Scan for music"
            sub={visible.length + " songs on this device"}
            onPress={() => scan(true).then(() => toast("Scan finished"))}
          />
          <Item
            icon={FolderClosed}
            title="Included folders"
            sub={q.excluded.length + " excluded"}
            onPress={() => show("Included folders")}
          />
          <Item
            icon={ArrowDownToLine}
            title="Export library"
            sub="Playlists, likes, imported lyrics and appearance"
            onPress={async () => {
              try {
                if (
                  await M.file(
                    "save",
                    JSON.stringify({
                      format: "mymusic-v2",
                      preferences: prefs,
                    }),
                  )
                )
                  toast("Library saved");
              } catch {
                toast("Unable to save backup");
              }
            }}
          />
          <Item
            icon={ArrowUpFromLine}
            title="Restore library"
            onPress={restore}
          />
        </Panel>
        {smallLabel("Listening")}
        <Panel>
          <Item
            icon={Headphones}
            title={
              Math.floor(state.listen / 3600000) +
              " h " +
              (Math.floor(state.listen / 60000) % 60) +
              " min listened"
            }
            sub={Object.keys(q.counts).length + " unique songs"}
          />
        </Panel>
        <T muted size={12} style={{ textAlign: "center", paddingTop: 22 }}>
          MyMusic 2.0 · Offline
        </T>
      </ScrollView>
    );
  }
  function sheetContent() {
    const pick = (fn: () => void) => {
      fn();
      show("");
    };
    const opts = (
      ar: any[],
      curr: any,
      fn: (v: any) => void,
      label: (v: any) => string = String,
    ) =>
      ar.map((v) => (
        <Item
          key={v}
          title={label(v)}
          end={curr === v ? <Check color={c.accent} /> : false}
          onPress={() => pick(() => fn(v))}
        />
      ));
    if (sheet === "Sort by")
      return opts(sorts, prefs.sort, (sort) => save({ sort }));
    if (sheet === "Sleep timer")
      return opts(
        timerOptions,
        state.timer ? null : 0,
        (value) => send("timer", { value }),
        (n) => (n ? n + " minutes" : "Off"),
      );
    if (sheet === "Equalizer")
      return opts(["Flat", "Bass", "Vocals", "Bright"], q.preset, (value) =>
        send("eq", { value }),
      );
    if (sheet === "Transitions")
      return opts(
        [0, 2, 4, 6, 8],
        q.fade,
        (value) => send("fade", { value }),
        (n) =>
          n ? "Crossfade · " + n + " seconds" : "Gapless where supported",
      );
    if (sheet === "Included folders")
      return [...new Set(songs.map((s) => s.folder))].map((f) => (
        <Item
          key={f}
          title={folderName(f)}
          sub={f}
          end={switcher(!q.excluded.includes(f), () =>
            send("exclude", { folders: toggle(q.excluded, f) }),
          )}
        />
      ));
    if (sheet === "New playlist")
      return (
        <View style={{ gap: 20, padding: 14 }}>
          <TextInput
            autoFocus
            placeholder="Playlist name"
            placeholderTextColor={c.sub}
            value={draft}
            onChangeText={edit}
            maxLength={60}
            style={{
              color: c.fg,
              fontSize: 18,
              padding: 14,
              borderRadius: 14,
              backgroundColor: c.soft,
            }}
          />
          <Action
            onPress={() => {
              if (!draft.trim()) return;
              save({
                lists: [
                  ...prefs.lists,
                  {
                    key: String(Date.now()),
                    name: draft.trim(),
                    ids: pendingSong ? [pendingSong] : [],
                  },
                ],
              });
              show("");
              toast("Playlist created");
            }}
          >
            Create playlist
          </Action>
        </View>
      );
    if (!chosen) return null;
    const song = chosen;
    if (sheet === "Add to playlist")
      return (
        <>
          <Item
            title="New playlist"
            icon={Plus}
            onPress={() => newList(song.id)}
          />
          {prefs.lists.map((l) => (
            <Item
              key={l.key}
              title={l.name}
              sub={
                l.ids.includes(song.id)
                  ? "Already added"
                  : l.ids.length + " tracks"
              }
              onPress={() => {
                if (!l.ids.includes(song.id)) {
                  save({
                    lists: prefs.lists.map((x) =>
                      x === l ? { ...l, ids: l.ids.concat(song.id) } : x,
                    ),
                  });
                  toast("Added to " + l.name);
                }
                show("");
              }}
            />
          ))}
        </>
      );
    return (
      <>
        <Item
          title={song.title}
          sub={song.artist + " · " + song.album}
          end={<Cover song={song} size={52} />}
        />
        <Item
          icon={Heart}
          title={
            prefs.liked.includes(song.id) ? "Remove from likes" : "Like song"
          }
          onPress={() => {
            toggleLike(song.id);
            show("");
          }}
        />
        <Item
          icon={ListMusic}
          title="Add to playlist"
          onPress={() => show("Add to playlist")}
        />
        {q.left.includes(song.id) && (
          <Item
            icon={ListEnd}
            title="Play next"
            onPress={() => {
              send("move", { from: q.left.indexOf(song.id), to: 0 });
              show("");
            }}
          />
        )}
        {list?.ids.includes(song.id) && (
          <Item
            title="Remove from playlist"
            danger
            icon={Trash2}
            onPress={() => {
              save({
                lists: prefs.lists.map((l) =>
                  l === list ? { ...l, ids: remove(l.ids, song.id) } : l,
                ),
              });
              show("");
            }}
          />
        )}
        <Item
          icon={FileText}
          title="Import lyrics"
          sub="Choose an offline .lrc or .txt file"
          onPress={async () => {
            try {
              const f = await M.file("open", "");
              if (f && f.length < 200000 && !f.includes("\u0000")) {
                save({ lyrics: { ...prefs.lyrics, [song.id]: f } });
                show("");
                toast("Lyrics saved");
              } else if (f) toast("Choose a smaller text file");
            } catch {
              toast("Unable to read lyrics");
            }
          }}
        />
        <Item icon={Folder} title="Location" sub={song.folder} end={false} />
      </>
    );
  }
  function player(s: Song) {
    const lines = (prefs.lyrics[s.id] || "").split(/\r?\n/).map((str) => {
      const m = str.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
      return {
        at: m ? Number(m[1]) * 60000 + Number(m[2]) * 1000 : -1,
        str: m ? m[3] : str,
      };
    });
    const activeLine = lines.reduce(
      (v, l, i) => (l.at >= 0 && l.at <= state.position ? i : v),
      -1,
    );
    return (
      <Animated.View
        style={[
          fill,
          { backgroundColor: c.bg, transform: [{ translateY: slide }] },
        ]}
      >
        {c.glass && (
          <>
            <Image
              style={[fill, { opacity: 0.44 }]}
              source={{ uri: s.art }}
              blurRadius={40}
            />
            <Gradient
              colors={
                c.dark
                  ? ["#6846AA66", "#33264D66", "#101016FF"]
                  : ["#D3C2FF7A", "#FFDBE377", "#F6F5FCFF"]
              }
            />
          </>
        )}
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "space-between",
            paddingTop: top,
            paddingBottom: bottom + 12,
            paddingHorizontal: 25,
            gap: 14,
          }}
        >
          <View
            style={[row, { justifyContent: "space-between" }]}
            {...pan.panHandlers}
          >
            <Btn
              icon={ChevronDown}
              label="Collapse"
              onPress={() => expand(false)}
            />
            <View style={[center, { flex: 1, gap: 5 }]}>
              <T
                size={11}
                style={{
                  fontWeight: "700",
                  letterSpacing: 1.8,
                  color: c.accent,
                }}
              >
                NOW PLAYING
              </T>
              <T muted size={13}>
                {q.source}
              </T>
            </View>
            <Btn icon={Ellipsis} label="Song options" onPress={() => more(s)} />
          </View>
          {lyricMode ? (
            <Panel style={{ height: artSize, padding: 20 }}>
              {prefs.lyrics[s.id] ? (
                <ScrollView nestedScrollEnabled>
                  {lines.map((l, i) => (
                    <Pressable
                      key={i}
                      onPress={() => {
                        if (l.at >= 0) send("seek", { value: l.at });
                      }}
                    >
                      <T
                        size={19}
                        lines={6}
                        style={{
                          fontWeight: "600",
                          lineHeight: 30,
                          color: activeLine === i ? c.accent : c.fg,
                        }}
                      >
                        {l.str}
                      </T>
                    </Pressable>
                  ))}
                </ScrollView>
              ) : (
                <Blank
                  title="Offline lyrics"
                  sub="Import a text or LRC file from the song menu."
                >
                  <Action onPress={() => more(s)}>Song menu</Action>
                </Blank>
              )}
            </Panel>
          ) : (
            <View
              style={[
                center,
                {
                  elevation: 9,
                  alignSelf: "center",
                  borderRadius: 30,
                  backgroundColor: c.panel,
                },
              ]}
              {...pan.panHandlers}
            >
              <Cover song={s} size={artSize} radius={30} />
            </View>
          )}
          <View>
            <View style={[row, { gap: 12 }]}>
              <View style={{ flex: 1, gap: 7 }}>
                <T size={25} style={bold}>
                  {s.title}
                </T>
                <T muted size={16}>
                  {s.artist} · {s.album}
                </T>
              </View>
              {liked(s)}
            </View>
            <Seek
              position={state.position}
              duration={state.duration}
              seek={(value: number) => send("seek", { value })}
            />
          </View>
          <View style={[row, { justifyContent: "space-between" }]}>
            <Btn
              label="Shuffle mode"
              icon={Shuffle}
              color={q.shuffle ? c.accent : c.sub}
              onPress={() => {
                send("mix");
                toast(
                  q.shuffle
                    ? "Remaining songs in title order"
                    : "Remaining songs shuffled",
                );
              }}
            />
            <Btn
              label="Previous"
              icon={SkipBack}
              size={29}
              solid
              onPress={() => send("prev")}
            />
            {playButton(70)}
            <Btn
              label="Next"
              icon={SkipForward}
              size={29}
              solid
              onPress={() => send("next")}
            />
            <Btn
              label="Repeat one"
              icon={state.repeat ? Repeat1 : Repeat}
              color={state.repeat ? c.accent : c.sub}
              onPress={() => send("repeat")}
            />
          </View>
          <Panel
            song={s}
            style={[
              row,
              { justifyContent: "space-around", padding: 4, borderRadius: 32 },
            ]}
          >
            <Btn
              icon={MicVocal}
              label="Lyrics"
              color={lyricMode ? c.accent : c.fg}
              onPress={() => lyrics(!lyricMode)}
            />
            <Btn
              icon={Timer}
              label="Sleep timer"
              color={state.timer ? c.accent : c.fg}
              onPress={() => show("Sleep timer")}
            />
            <Btn
              icon={SlidersVertical}
              label="Equalizer"
              onPress={() => show("Equalizer")}
            />
            <Btn icon={ListMusic} label="Queue" onPress={() => navigate(2)} />
          </Panel>
        </ScrollView>
      </Animated.View>
    );
  }
  const noAccess = status !== "Ready" || !songs.length;
  return (
    <Colors.Provider value={c}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar
          translucent
          backgroundColor="transparent"
          barStyle={prefs.dark ? "light-content" : "dark-content"}
        />
        {c.glass && (
          <View pointerEvents="none" style={{ ...fill, height: height * 0.52 }}>
            <Gradient
              vertical
              colors={
                prefs.dark
                  ? ["#302547A9", "#10101600"]
                  : ["#E6DDFFEE", "#F6F5FC00"]
              }
            />
          </View>
        )}
        <View
          style={[
            row,
            {
              paddingHorizontal: 17,
              paddingTop: top,
              paddingBottom: 6,
              gap: 7,
            },
          ]}
        >
          {search ? (
            <>
              <Btn icon={ChevronLeft} label="Close search" onPress={back} />
              <TextInput
                style={{ flex: 1, fontSize: 18, color: c.fg }}
                placeholder="Songs, artists, albums"
                placeholderTextColor={c.sub}
                value={term}
                onChangeText={query}
                autoFocus
              />
              {!!term && (
                <Btn icon={X} label="Clear" onPress={() => query("")} />
              )}
            </>
          ) : (
            <>
              {detail ? (
                <Btn label="Back" icon={ChevronLeft} onPress={back} dim={32} />
              ) : page === 0 ? (
                <AudioLines size={29} strokeWidth={2.5} color={c.accent} />
              ) : null}
              <T style={[titleStyle, { flex: 1, fontSize: detail ? 23 : 29 }]}>
                {detail ? name : page === 0 ? "MyMusic" : sections[page]}
              </T>
              {(page === 0 || detail) && !noAccess && (
                <Btn
                  icon={Search}
                  label="Search"
                  onPress={() => setSearch(true)}
                />
              )}
              {page === 0 && !detail && (
                <Btn
                  icon={Settings2}
                  label="Settings"
                  onPress={() => navigate(3)}
                  bg={c.panel}
                  dim={40}
                />
              )}
            </>
          )}
        </View>
        <View style={{ flex: 1 }}>
          {page === 3 ? (
            settings()
          ) : noAccess ? (
            access()
          ) : page === 1 && !detail ? (
            playlists()
          ) : (
            <FlatList
              key={page + "-" + tab + detail}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                paddingHorizontal: 18,
                paddingBottom: 20,
              }}
              data={(page === 0 && tab && !detail ? groups : filtered) as any[]}
              keyExtractor={(item) => item.id || item.name}
              ListHeaderComponent={libraryHeader()}
              renderItem={
                page === 0 && tab && !detail
                  ? ({ item }) => (
                      <Pressable
                        onPress={() => {
                          open(item.name);
                          query("");
                          setSearch(false);
                        }}
                        style={[row, { gap: 12, paddingVertical: 10 }]}
                      >
                        <Cover song={item.song} size={54} />
                        <View style={{ flex: 1, gap: 4 }}>
                          <T style={bold}>
                            {tab === 3 ? folderName(item.name) : item.name}
                          </T>
                          <T muted size={13}>
                            {item.count} tracks
                          </T>
                        </View>
                        <ChevronRight size={20} color={c.sub} />
                      </Pressable>
                    )
                  : track
              }
              ListEmptyComponent={
                <Blank
                  title={
                    page === 2
                      ? "End of this round"
                      : term
                        ? "No matches"
                        : "No songs here"
                  }
                  sub={
                    page === 2
                      ? "The next round starts automatically when the last song ends."
                      : term
                        ? "Try another title, artist or album."
                        : "Check included folders or add songs from your library."
                  }
                />
              }
            />
          )}
        </View>
        {current && !noAccess && (
          <Panel
            song={current}
            style={{ marginHorizontal: 12, borderRadius: 22 }}
          >
            <View style={[row, { padding: 9, gap: 10 }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Now playing " + current.title}
                style={[row, { flex: 1, gap: 10 }]}
                onPress={() => {
                  lyrics(false);
                  slide.setValue(height * 0.74);
                  expand(true);
                  Animated.spring(slide, {
                    toValue: 0,
                    useNativeDriver: true,
                    stiffness: 225,
                    damping: 29,
                    mass: 1,
                  }).start();
                }}
              >
                <Cover song={current} size={46} radius={13} />
                <View style={{ flex: 1, gap: 4 }}>
                  <T style={{ fontWeight: "700" }}>{current.title}</T>
                  <T muted size={13}>
                    {current.artist}
                  </T>
                </View>
              </Pressable>
              {playButton(40)}
              <Btn
                icon={SkipForward}
                solid
                label="Next song"
                dim={37}
                size={21}
                onPress={() => send("next")}
              />
            </View>
            <View
              style={{
                backgroundColor: c.accent,
                height: 3,
                width: (Math.min(
                  100,
                  (state.position * 100) / Math.max(1, state.duration),
                ) + "%") as any,
              }}
            />
          </Panel>
        )}
        <View style={[row, { paddingBottom: bottom, paddingTop: 5 }]}>
          {sections.map((label, i) => {
            const I = [LibraryBig, ListMusic, ListEnd, Settings2][i],
              color = i === page ? c.accent : c.sub;
            return (
              <Pressable
                key={label}
                accessibilityRole="tab"
                accessibilityState={{ selected: page === i }}
                onPress={() => navigate(i)}
                style={[center, { gap: 5, flex: 1, height: 59 }]}
              >
                <I
                  color={color}
                  size={22}
                  strokeWidth={page === i ? 2.4 : 1.8}
                />
                <T
                  size={12}
                  style={{ color, fontWeight: page === i ? "700" : "500" }}
                >
                  {label}
                </T>
              </Pressable>
            );
          })}
        </View>
        {full && current && player(current)}
        <Modal
          visible={!!sheet}
          transparent
          animationType="slide"
          onRequestClose={() => show("")}
          statusBarTranslucent
        >
          <View
            style={{
              flex: 1,
              justifyContent: "flex-end",
              backgroundColor: "#05031180",
            }}
          >
            <Pressable
              accessibilityLabel="Dismiss"
              style={{ flex: 1 }}
              onPress={() => show("")}
            />
            <Panel
              song={current}
              style={{
                borderBottomLeftRadius: 0,
                borderBottomRightRadius: 0,
                padding: 12,
                paddingBottom: bottom + 14,
                maxHeight: height * 0.78,
              }}
            >
              <View
                style={[
                  row,
                  { paddingLeft: 14, justifyContent: "space-between" },
                ]}
              >
                <T style={bold} size={21}>
                  {sheet}
                </T>
                <Btn icon={X} label="Close" onPress={() => show("")} />
              </View>
              <ScrollView keyboardShouldPersistTaps="handled">
                {sheetContent()}
              </ScrollView>
            </Panel>
          </View>
        </Modal>
      </View>
    </Colors.Provider>
  );
}
