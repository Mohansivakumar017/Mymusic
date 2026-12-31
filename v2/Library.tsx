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
  DeviceEventEmitter,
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
  requireNativeComponent,
} from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  Rect,
  Circle,
  Path,
} from "react-native-svg";
import {
  House,
  Minus,
  GripVertical,
  ImagePlus,
  AudioLines,
  Search,
  Heart,
  Music2,
  ListMusic,
  ListEnd,
  Settings as Settings2,
  Ellipsis,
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
  file?: string;
  bytes?: number;
  format?: string;
};
type List = { key: string; name: string; ids: string[] };
type Prefs = {
  icon?: string;
  dark: boolean;
  strength: number;
  dynamic: boolean;
  home: boolean;
  touch: boolean;
  edits: Record<string, Partial<Song>>;
  glass: boolean;
  accent: string;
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
  normalize?: boolean;
  trim?: boolean;
  bluetooth?: boolean;
  gentle?: boolean;
  lastPlayed?: Record<string, number>;
  monthly?: Record<string, number>;
  custom?: number[];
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
  month?: string;
  monthMs?: number;
  loopA?: number;
  loopB?: number;
};
const initial: Prefs = {
  dark: true,
  strength: 2,
  dynamic: true,
  home: false,
  touch: true,
  edits: {},
  glass: true,
  accent: "Rose",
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
const tints = [
  // Name, dark and light action colors, two ambient hues.
  ["Rose", "#FF6482", "#C6164B", "#FF2157", "#964DFF"],
  ["Tangerine", "#FFA054", "#B94405", "#FF6900", "#FE3C65"],
  ["Honey", "#FFD153", "#956000", "#FFB112", "#FF623E"],
  ["Mint", "#53E4B2", "#007C59", "#00D796", "#00A6DB"],
  ["Lagoon", "#50DBF5", "#00728E", "#00C0EA", "#0073FF"],
  ["Ocean", "#65ABFF", "#005CD3", "#177BFF", "#6658FF"],
  ["Iris", "#BC9AFF", "#7034D3", "#9952FF", "#578BFF"],
  ["Orchid", "#FF89DA", "#B41885", "#F833C6", "#7C4AFF"],
  ["Black", "#000000", "#000000", "#000000", "#000000"],
];
const palette = (
  dark: boolean,
  glass: boolean,
  name = "Rose",
  strength = 2,
) => {
  const [tint, night, day, glow, echo] =
    tints.find((a) => a[0] === name) || tints[0];
  const mono = tint === "Black";
  const fg = dark ? "#FFFFFF" : "#000000",
    bg = dark ? "#000000" : "#FFFFFF";
  if (mono)
    return {
      dark,
      mono,
      strength,
      glass: false,
      tint,
      accent: fg,
      glow: bg,
      echo: bg,
      bg,
      fg,
      sub: fg,
      line: fg,
      ink: bg,
      panel: bg,
      soft: bg,
      high: fg,
    };
  const accent = dark ? night : day;
  return {
    dark,
    mono,
    strength,
    glass,
    tint,
    accent,
    glow,
    echo,
    bg: dark ? "#09090D" : "#F2F2F7",
    fg: dark ? "#FFFFFF" : "#131319",
    sub: dark ? "#C2BEC9" : "#575762",
    line: dark ? "#FFFFFF22" : "#2420351C",
    ink: dark ? "#140D18" : "#FFFFFF",
    panel: dark ? "#1C1C20" : "#FFFFFF",
    soft: accent + (dark ? "29" : "17"),
    high: dark ? "#FFC39C" : "#9F420D",
  };
};
const Colors = createContext(palette(true, true));
const MusicFrost = requireNativeComponent<any>("MusicFrost");
function Atmosphere() {
  const c = useContext(Colors);
  if (!c.glass) return null;
  return (
    <View style={fill} pointerEvents="none">
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 400 850"
        preserveAspectRatio="none"
      >
        {[
          [350, 110, 330, c.glow],
          [22, 385, 310, c.echo],
          [390, 795, 295, c.glow],
        ].map(([x, y, r, hue], i) => (
          <React.Fragment key={i}>
            <Defs>
              <RadialGradient
                id={"light" + i}
                cx="50%"
                cy="50%"
                rx="50%"
                ry="50%"
              >
                <Stop
                  offset="0"
                  stopColor={String(hue)}
                  stopOpacity={((i === 1 ? 0.34 : 0.49) * c.strength) / 2}
                />
                <Stop offset="1" stopColor={String(hue)} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={x} cy={y} r={r} fill={"url(#light" + i + ")"} />
          </React.Fragment>
        ))}
      </Svg>
      <Gradient
        vertical
        colors={[c.bg + "48", c.bg + "1C", c.bg + "A0", c.bg + "39"]}
      />
    </View>
  );
}
// Rounded, filled music symbols drawn in a shared 24-point grid.
function glyph(d: string) {
  return function Symbol({ size = 24, color }: any) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Path fill={color} d={d} />
      </Svg>
    );
  };
}
const LibraryBig = glyph(
  "M7.5 6Q7.5 4.6 9 4.3L20 2Q22 1.6 22 3.4V16C22 20.6 14 21.5 14 17.5Q14 14.8 19.7 14.1V7.6L9.8 9.6V18.4C9.8 23 1.8 24 1.8 19.9Q1.8 17.3 7.5 16.6Z",
);
const Play = glyph(
  "M5 4.4Q5 1.8 7.6 3L21 10.5Q23.5 12 21 13.5L7.6 21Q5 22.2 5 19.6Z",
);
const Pause = glyph(
  "M4 5Q4 3 6 3H8Q10 3 10 5V19Q10 21 8 21H6Q4 21 4 19ZM14 5Q14 3 16 3H18Q20 3 20 5V19Q20 21 18 21H16Q14 21 14 19Z",
);
const SkipForward = glyph(
  "M1 6Q1 4 3 5.3L11.5 11V6Q11.5 4 13.5 5.3L22.5 11Q24 12 22.5 13L13.5 18.7Q11.5 20 11.5 18V13L3 18.7Q1 20 1 18Z",
);
const SkipBack = glyph(
  "M23 6Q23 4 21 5.3L12.5 11V6Q12.5 4 10.5 5.3L1.5 11Q0 12 1.5 13L10.5 18.7Q12.5 20 12.5 18V13L21 18.7Q23 20 23 18Z",
);
function T({ children, size = 15, muted = false, style, lines = 1 }: any) {
  const c = useContext(Colors);
  const weight = Number(StyleSheet.flatten(style)?.fontWeight || 400);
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
        {
          fontFamily:
            weight >= 700
              ? "Inter700Bold"
              : weight >= 500
                ? "Inter600SemiBold"
                : "Inter400Regular",
          fontWeight: "normal",
        },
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
  const c = useContext(Colors);
  if (c.mono) return null;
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
const Cover = React.memo(function Cover({
  song,
  size,
  radius = 13,
}: {
  song?: Song;
  size: number;
  radius?: number;
}) {
  const [bad, set] = useState("");
  const c = useContext(Colors);
  if (c.mono)
    return (
      <View
        style={[
          center,
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: c.bg,
            borderColor: c.fg,
            borderWidth: 1,
          },
        ]}
      >
        <Svg width={size * 0.9} height={size * 0.9} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={46} fill={c.fg} />
          {[17, 24, 31, 38, 41].map((r) => (
            <Circle
              key={r}
              cx={50}
              cy={50}
              r={r}
              fill="none"
              stroke={c.bg}
              strokeWidth={1.5}
            />
          ))}
          <Circle cx={50} cy={50} r={12} fill={c.bg} />
          <Circle cx={50} cy={50} r={3} fill={c.fg} />
        </Svg>
      </View>
    );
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
});
function Panel({ children, style, song, floating }: any) {
  const c = useContext(Colors);
  return (
    <View
      style={[
        {
          borderRadius: c.glass ? 26 : 18,
          overflow: "hidden",
          backgroundColor: c.glass
            ? c.dark
              ? "#16131F7A"
              : "#FFFFFF8A"
            : c.panel,
          borderWidth: 1,
          borderColor: c.mono
            ? c.fg
            : c.glass
              ? c.dark
                ? "#FFFFFF36"
                : "#FFFFFFCA"
              : "transparent",
          borderTopColor: c.mono
            ? c.fg
            : c.glass
              ? c.dark
                ? "#FFFFFF79"
                : "#FFFFFF"
              : "transparent",
        },
        style,
      ]}
    >
      {c.glass && (
        <View pointerEvents="none" style={fill}>
          {!floating && song?.art ? (
            <Image
              source={{ uri: song.art }}
              style={[fill, { opacity: c.dark ? 0.18 : 0.12 }]}
              blurRadius={34}
            />
          ) : null}
          {floating && (
            <View
              style={[
                fill,
                { backgroundColor: c.dark ? "#14131D68" : "#FFFFFF62" },
              ]}
            />
          )}
          <Gradient
            colors={
              c.dark
                ? ["#FFFFFF25", "#FFFFFF08", c.echo + "0C", "#FFFFFF1F"]
                : ["#FFFFFFD2", "#FFFFFF3F", c.glow + "09", "#FFFFFF99"]
            }
          />
          <View
            style={{
              position: "absolute",
              left: 16,
              right: 16,
              top: 0,
              height: 1,
              opacity: 0.72,
            }}
          >
            <Gradient
              colors={["#FFFFFF00", "#FFFFFFAD", "#FFFFFF07", "#FFFFFF50"]}
            />
          </View>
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
      accessibilityLabel={onPress ? title : undefined}
      accessible={!!onPress}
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
      {I && (
        <View
          style={[
            center,
            {
              width: 31,
              height: 31,
              borderRadius: 9,
              borderWidth: c.mono ? 1 : 0,
              borderColor: c.fg,
              backgroundColor: c.mono
                ? c.bg
                : danger
                  ? "#FF453A"
                  : (
                      {
                        "Dark mode": "#5350BE",
                        "Liquid Glass": "#089FC5",
                        Equalizer: "#FA823C",
                        Transitions: "#3478F6",
                        "Full separation": "#25A96F",
                      } as Record<string, string>
                    )[title] || c.glow,
            },
          ]}
        >
          <I color={c.mono ? c.fg : "white"} size={19} strokeWidth={2.2} />
        </View>
      )}
      <View style={{ flex: 1, gap: 4 }}>
        <T
          style={{
            fontWeight: "600",
            color: !c.mono && danger ? "#ED6582" : c.fg,
          }}
        >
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
function clockAt(value: number) {
  const [pos, set] = useState(value);
  useEffect(() => {
    set(value);
    const sub = DeviceEventEmitter.addListener("PlaybackClock", set);
    return () => sub.remove();
  }, [value]);
  return pos;
}
function Progress({ state }: { state: State }) {
  const pos = clockAt(state.position),
    c = useContext(Colors);
  return (
    <View
      style={{
        height: 3,
        backgroundColor: c.accent,
        width: (Math.min(100, (pos * 100) / Math.max(1, state.duration)) +
          "%") as any,
      }}
    />
  );
}
function TimerControl({ until, press }: { until: number; press: () => void }) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    if (!until) return;
    set(Date.now());
    const interval = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [until]);
  return (
    <Item
      icon={Timer}
      title="Sleep timer"
      sub={until > now ? time(until - now) + " remaining" : "Off"}
      onPress={press}
    />
  );
}
function TrackLyrics({
  text,
  position,
  jump,
}: {
  text: string;
  position: number;
  jump: (ms: number) => void;
}) {
  const c = useContext(Colors),
    pos = clockAt(position);
  const lines = useMemo(
    () =>
      text
        .split(/\r?\n/)
        .flatMap((line) => {
          const stamps = Array.from(
            line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g),
          );
          return stamps.length
            ? stamps.map((m) => ({
                ms: Number(m[1]) * 60000 + Number(m[2]) * 1000,
                text: line.replace(/\[[^\]]+\]/g, "").trim(),
              }))
            : [{ ms: -1, text: line }];
        })
        .filter((l) => l.text.trim())
        .sort((a, b) => a.ms - b.ms),
    [text],
  );
  const i = lines.reduce((a, l, j) => (l.ms >= 0 && l.ms <= pos ? j : a), -1);
  const ref = useRef<FlatList>(null);
  useEffect(() => {
    if (i >= 0)
      ref.current?.scrollToIndex({
        index: i,
        animated: true,
        viewPosition: 0.42,
      });
  }, [i]);
  return (
    <FlatList
      ref={ref}
      nestedScrollEnabled
      data={lines}
      keyExtractor={(_, k) => String(k)}
      onScrollToIndexFailed={(a) =>
        ref.current?.scrollToOffset({ offset: a.averageItemLength * a.index })
      }
      renderItem={({ item, index }) => (
        <Pressable onPress={() => item.ms >= 0 && jump(item.ms)}>
          <T
            size={i === index ? 21 : 18}
            lines={10}
            style={{
              lineHeight: 29,
              paddingVertical: 6,
              fontWeight: i === index ? "700" : "500",
              color: i === index ? c.accent : c.sub,
              textDecorationLine: i === index && c.mono ? "underline" : "none",
            }}
          >
            {item.text}
          </T>
        </Pressable>
      )}
    />
  );
}
function Pulse({ active }: { active: boolean }) {
  const c = useContext(Colors),
    v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, {
          toValue: 1,
          duration: 330,
          useNativeDriver: true,
        }),
        Animated.timing(v, {
          toValue: 0,
          duration: 385,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active]);
  return (
    <View style={[row, { gap: 2 }]}>
      {[0.35, 0.9, 0.55, 1].map((n, i) => (
        <Animated.View
          key={i}
          style={{
            height: 16,
            width: 2.5,
            borderRadius: 2,
            backgroundColor: c.accent,
            transform: [
              {
                scaleY: v.interpolate({
                  inputRange: [0, 1],
                  outputRange: [n, 1.3 - n],
                }),
              },
            ],
          }}
        />
      ))}
    </View>
  );
}
function Handle({ idx, move }: { idx: number; move: (to: number) => void }) {
  const c = useContext(Colors),
    [by, change] = useState(0);
  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_, g) => change(Math.round(g.dy / 73)),
        onPanResponderRelease: (_, g) => {
          change(0);
          move(idx + Math.round(g.dy / 73));
        },
        onPanResponderTerminate: () => change(0),
      }),
    [idx, move],
  );
  return (
    <View
      {...pan.panHandlers}
      accessibilityLabel="Drag to reorder"
      style={[center, { width: 39, height: 56 }]}
    >
      {by ? (
        <T style={bold}>{by > 0 ? "+" + by : by}</T>
      ) : (
        <GripVertical size={20} color={c.sub} />
      )}
    </View>
  );
}
type QuickRef = { open: (song: Song) => void; dismiss: () => boolean };
// Keep the common actions laid out between taps. Opening does not update the library,
// decode artwork, mount a dialog window, or schedule animation frames.
const QuickTrack = React.forwardRef<
  QuickRef,
  {
    fallback: Song;
    height: number;
    bottom: number;
    draw: (song: Song, close: () => void) => React.ReactNode;
  }
>(function QuickTrack({ fallback, height, bottom, draw }, ref) {
  const c = useContext(Colors);
  const [song, set] = useState<Song>();
  const visible = !!song;
  const scroller = useRef<ScrollView>(null);
  function close() {
    set(undefined);
  }
  React.useImperativeHandle(
    ref,
    () => ({
      open(s) {
        scroller.current?.scrollTo?.({ y: 0, animated: false });
        set(s);
      },
      dismiss() {
        if (!song) return false;
        close();
        return true;
      },
    }),
    [song],
  );
  return (
    <View
      testID={visible ? "music-sheet" : "menu-ready"}
      collapsable={false}
      importantForAccessibility={visible ? "yes" : "no-hide-descendants"}
      pointerEvents={visible ? "auto" : "none"}
      accessibilityViewIsModal={visible}
      style={[fill, { opacity: visible ? 1 : 0, justifyContent: "flex-end" }]}
    >
      <Pressable
        accessibilityLabel={visible ? "Dismiss" : "Inactive"}
        style={[fill, { backgroundColor: c.mono ? c.bg : "#00000083" }]}
        onPress={close}
      />
      <View
        style={{
          marginHorizontal: 9,
          marginBottom: bottom,
          maxHeight: height * 0.85,
          backgroundColor: c.panel,
          borderColor: c.glass ? (c.dark ? "#ffffff3a" : "#ffffff") : c.line,
          borderWidth: 1,
          borderRadius: 25,
          overflow: "hidden",
        }}
      >
        <View
          style={[
            row,
            {
              paddingHorizontal: 17,
              paddingVertical: 13,
              gap: 10,
              borderBottomWidth: 1,
              borderColor: c.line,
            },
          ]}
        >
          <LibraryBig color={c.accent} size={24} />
          <View style={{ flex: 1, gap: 4 }}>
            <T size={17} style={bold}>
              {(song || fallback).title}
            </T>
            <T muted size={13}>
              {(song || fallback).artist} · {(song || fallback).album}
            </T>
          </View>
          <Btn
            label={visible ? "Close" : "Inactive"}
            icon={X}
            dim={34}
            bg={c.soft}
            onPress={close}
          />
        </View>
        <ScrollView
          ref={scroller}
          keyboardShouldPersistTaps="handled"
          style={{ flexShrink: 1 }}
          contentContainerStyle={{ paddingHorizontal: 4, paddingBottom: 9 }}
        >
          {draw(song || fallback, close)}
        </ScrollView>
      </View>
    </View>
  );
});
function Popup({ children, close, bottom, height, title }: any) {
  const c = useContext(Colors),
    v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1,
      duration: 145,
      useNativeDriver: true,
    }).start();
  }, []);
  return (
    <View
      testID="music-sheet"
      collapsable={false}
      accessibilityViewIsModal
      style={[fill, { justifyContent: "flex-end" }]}
    >
      <Pressable
        accessibilityLabel="Dismiss"
        onPress={close}
        style={[fill, { backgroundColor: c.mono ? "#000000" : "#04050A80" }]}
      />
      <Animated.View
        style={{
          maxHeight: height * 0.84,
          marginHorizontal: 8,
          marginBottom: bottom,
          backgroundColor: c.panel,
          borderRadius: 28,
          overflow: "hidden",
          borderWidth: 1,
          borderColor: c.glass ? (c.dark ? "#ffffff50" : "#ffffff") : c.line,
          transform: [
            {
              translateY: v.interpolate({
                inputRange: [0, 1],
                outputRange: [56, 0],
              }),
            },
          ],
        }}
      >
        {c.glass && (
          <Gradient colors={[c.glow + "24", c.panel, c.echo + "15"]} />
        )}
        <View
          style={{
            alignSelf: "center",
            width: 36,
            borderRadius: 3,
            height: 4,
            marginTop: 9,
            backgroundColor: c.line,
          }}
        />
        <View
          style={[
            row,
            {
              paddingHorizontal: 18,
              paddingTop: 4,
              paddingBottom: 6,
              justifyContent: "space-between",
            },
          ]}
        >
          <T size={21} style={bold}>
            {title}
          </T>
          <Btn icon={X} dim={34} bg={c.soft} label="Close" onPress={close} />
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{ flexShrink: 1 }}
          contentContainerStyle={{ paddingHorizontal: 4, paddingBottom: 16 }}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}
function AudioInfo({ song, last }: { song: Song; last: number }) {
  const [data, set] = useState<any>(null);
  useEffect(() => {
    M.info(song.id)
      .then((v: string) => set(JSON.parse(v)))
      .catch(() => set({}));
  }, [song.id]);
  const rate = data?.bitrate || ((song.bytes || 0) * 8000) / song.duration;
  return (
    <View style={{ paddingHorizontal: 14 }}>
      {[
        ["Format", data?.format || song.format || "Unknown"],
        [
          "Quality",
          [
            rate ? Math.round(rate / 1000) + " kbps" : "",
            data?.["sample-rate"] ? data["sample-rate"] / 1000 + " kHz" : "",
            data?.["channel-count"] ? data["channel-count"] + " ch" : "",
          ]
            .filter(Boolean)
            .join(" · ") || "Unavailable",
        ],
        ["File", song.file],
        [
          "Size",
          song.bytes ? (song.bytes / 1048576).toFixed(2) + " MB" : "Unknown",
        ],
        ["Location", song.folder],
        [
          "Last played",
          last ? new Date(last).toLocaleString() : "No recorded play",
        ],
      ].map(([k, v]) => (
        <View key={k} style={{ paddingVertical: 9, gap: 3 }}>
          <T muted size={12}>
            {k}
          </T>
          <T lines={6}>{v}</T>
        </View>
      ))}
    </View>
  );
}
function EqRow({
  name,
  value,
  change,
}: {
  name: string;
  value: number;
  change: (v: number) => void;
}) {
  const c = useContext(Colors);
  return (
    <View style={[row, { paddingHorizontal: 16, gap: 8 }]}>
      <T style={{ flex: 1 }}>{name}</T>
      <Btn
        icon={Minus}
        label={"Lower " + name}
        onPress={() => change(Math.max(-12, value - 1))}
        color={c.accent}
      />
      <T style={{ textAlign: "center", width: 58 }}>{value} dB</T>
      <Btn
        icon={Plus}
        label={"Raise " + name}
        color={c.accent}
        onPress={() => change(Math.min(12, value + 1))}
      />
    </View>
  );
}
function Loop({ state, send }: any) {
  const p = clockAt(state.position),
    a = state.loopA ?? -1,
    b = state.loopB ?? -1;
  return (
    <>
      <Item
        title="Set A here"
        sub={time(p)}
        onPress={() => send("loop", { start: p })}
      />
      <Item
        title="Set B and repeat"
        sub={a < 0 ? "Set the start first" : time(a) + " – " + time(p)}
        onPress={() =>
          p > a + 300 && a >= 0
            ? send("loop", { start: a, end: p })
            : toast("Choose a later end point")
        }
      />
      <Item
        title="Clear loop"
        sub={b > 0 ? time(a) + " – " + time(b) : "Off"}
        onPress={() => send("loop")}
      />
    </>
  );
}
function Editor({ song, save }: any) {
  const c = useContext(Colors),
    [data, set] = useState<any>({
      title: song.title,
      artist: song.artist,
      album: song.album,
      art: song.art,
    });
  return (
    <View style={{ padding: 12, gap: 10 }}>
      <View style={center}>
        <Cover song={{ ...song, ...data }} size={100} />
      </View>
      <Item
        title="Change artwork"
        icon={ImagePlus}
        onPress={async () => {
          try {
            const art = await M.file("cover", "");
            if (art) set({ ...data, art });
          } catch {
            toast("Choose an image file");
          }
        }}
      />
      {["title", "artist", "album"].map((k) => (
        <View key={k}>
          <T muted size={13}>
            {k.toUpperCase()}
          </T>
          <TextInput
            accessibilityLabel={k}
            maxLength={150}
            style={{
              fontFamily: "Inter400Regular",
              color: c.fg,
              borderBottomWidth: 1,
              borderColor: c.line,
              fontSize: 16,
            }}
            value={data[k]}
            onChangeText={(v) => set({ ...data, [k]: v })}
          />
        </View>
      ))}
      <T muted lines={3}>
        Saved inside MyMusic. Your original file stays untouched.
      </T>
      <Action
        onPress={() =>
          data.title.trim() ? save(data) : toast("Enter a title")
        }
      >
        Save changes
      </Action>
      <Item title="Restore original tags" onPress={() => save(null)} />
    </View>
  );
}
function Seek({ position: initialPosition, duration, seek }: any) {
  const position = clockAt(initialPosition);
  const c = useContext(Colors),
    [w, width] = useState(1),
    [drag, set] = useState<number | null>(null);
  const x = (e: any) => Math.max(0, Math.min(1, e.nativeEvent.locationX / w));
  const frac = drag ?? Math.min(1, position / Math.max(1, duration));
  return (
    <View>
      <View
        style={{ height: 42, justifyContent: "center" }}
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
          style={{
            height: 8,
            borderRadius: 5,
            borderWidth: c.mono ? 1 : 0,
            borderColor: c.fg,
            backgroundColor: c.mono ? c.bg : c.line,
          }}
        >
          <View
            style={{
              width: frac * w,
              height: c.mono ? 6 : 8,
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
const sections = [
  "Library",
  "Playlists",
  "Queue",
  "Settings",
  "Home",
  "Search",
];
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
    [raw, setSongs] = useState<Song[]>([]);
  const songs = useMemo(
    () =>
      raw.map((s) => (prefs.edits[s.id] ? { ...s, ...prefs.edits[s.id] } : s)),
    [raw, prefs.edits],
  );
  const [history, origin] = useState(0);

  const [mode, setMode] = useState("Current order");
  const [artTint, updateArt] = useState("");
  const [artId, identifyArt] = useState("");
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
    () => palette(prefs.dark, prefs.glass, prefs.accent, prefs.strength),
    [prefs.dark, prefs.glass, prefs.accent, prefs.strength],
  );
  const q = state.queue;
  const tap = () => {
    if (prefs.touch) M.haptic?.();
  };

  const visible = useMemo(
    () => songs.filter((s) => !q.excluded.includes(s.folder)),
    [songs, q.excluded],
  );
  const by = useMemo(() => new Map(visible.map((s) => [s.id, s])), [visible]);
  const current = by.get(state.id);
  useEffect(() => {
    const next = by.get(q.left[0]);
    if (!c.mono && next?.art) Image.prefetch?.(next.art).catch(() => {});
  }, [q.left[0], by, c.mono]);
  useEffect(() => {
    if (!current?.art || !prefs.dynamic || c.mono || !M.tint) return;
    let live = true;
    M.tint(current.art)
      .then((color: string) => {
        if (live) {
          updateArt(color);
          identifyArt(current.id);
        }
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [current?.art, prefs.dynamic, c.mono, current?.id]);
  const list = prefs.lists.find((l) => l.key === detail);
  const save = (diff: Partial<Prefs>) => {
    const next = { ...prefs, ...diff };
    setPrefs(next);
    call("store", next).catch(() => toast("Unable to save settings"));
  };
  async function send(cmd: string, args: any = {}) {
    if (["mix", "move", "shuffle", "reset", "select"].includes(cmd))
      setMode("Current order");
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
      .then((p) => {
        setPrefs({ ...initial, ...p });
        if (p.home) setPage(4);
      })
      .catch(() => {});
    scan();
    const sub = AppState.addEventListener("change", (s) => {
      active.current = s === "active";
      if (active.current) {
        scan();
        send("state");
      }
    });
    const changes = DeviceEventEmitter.addListener("PlaybackChanged", () => {
      if (active.current && !busy.current) send("state");
    });
    const motion = DeviceEventEmitter.addListener(
      "PlayerMotion",
      (action: string) => {
        if (action === "closed") expand(false);
        else if (action === "queue") {
          setPage(2);
          open("");
          expand(false);
          setSearch(false);
          query("");
        } else send(action);
      },
    );
    return () => {
      changes.remove();
      motion.remove();
      sub.remove();
    };
  }, []);
  useEffect(() => {
    M.bar(!prefs.dark);
  }, [prefs.dark]);
  function navigate(n: number) {
    if (n === 2 || n === 3) origin(page === 2 || page === 3 ? 0 : page);
    setSearch(false);
    query("");
    open("");
    setPage(n);
    if (n === 5) setSearch(true);
    expand(false);
    show("");
  }
  function back() {
    if (quick.current?.dismiss()) return true;
    if (sheet) show("");
    else if (full) collapse();
    else if (page === 5) navigate(0);
    else if (page === 2 || page === 3) navigate(history);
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
      if (detail === "added")
        return [...visible].sort((a, b) => b.added - a.added).slice(0, 50);
      if (detail === "forgotten")
        return [...visible]
          .sort(
            (a, b) => (q.lastPlayed?.[a.id] || 0) - (q.lastPlayed?.[b.id] || 0),
          )
          .slice(0, 50);
      if (detail === "discovery")
        return [...visible]
          .sort(
            (a, b) =>
              (q.counts[a.id] || 0) - (q.counts[b.id] || 0) ||
              b.added - a.added,
          )
          .slice(0, 50);
      if (detail === "duplicates") {
        const ids = new Map<string, number>();
        const key = (s: Song) =>
          s.title.trim().toLowerCase() + "|" + Math.round(s.duration / 1000);
        visible.forEach((s) => ids.set(key(s), (ids.get(key(s)) || 0) + 1));
        return visible.filter((s) => ids.get(key(s))! > 1);
      }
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
          [s.title, s.album, s.artist, s.folder, s.file]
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
            added: "Recently added",
            forgotten: "Forgotten songs",
            discovery: "Discovery",
            duplicates: "Possible duplicates",
            liked: "Liked songs",
            top: "Most played",
            recent: "Recently played",
          } as Record<string, string>
        )[detail]
      : tab === 3
        ? folderName(detail)
        : detail;
  const scope = () =>
    !detail && !term
      ? { all: true }
      : {
          all: false,
          name: term ? "Search results" : name,
          ids: filtered.map((s) => s.id),
        };
  function start(id?: string) {
    if (!filtered.length) return;
    send(id ? "select" : "shuffle", { ...scope(), id });
  }
  function toggleLike(id: string) {
    save({ liked: toggle(prefs.liked, id) });
  }
  const quick = useRef<QuickRef>(null);
  function more(s: Song) {
    quick.current?.open(s);
    tap();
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
  const scale = useRef(new Animated.Value(1)).current;
  const scene = useRef(new Animated.Value(1)).current;
  const artwork = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    scene.setValue(0);
    Animated.timing(scene, {
      toValue: 1,
      duration: 205,
      useNativeDriver: true,
    }).start();
  }, [page, tab, detail, scene]);
  useEffect(() => {
    artwork.setValue(0);
    Animated.timing(artwork, {
      toValue: 1,
      duration: 260,
      useNativeDriver: true,
    }).start();
  }, [state.id, artwork]);
  useEffect(() => {
    Animated.spring(scale, {
      toValue: state.playing ? 1 : 0.9,
      stiffness: 205,
      damping: 23,
      mass: 1,
      useNativeDriver: true,
    }).start();
  }, [state.playing]);
  function collapse() {
    tap();
    if (M.motion) M.motion(false);
    else expand(false);
  }
  const playButton = (dim = 46) => (
    <Btn
      icon={state.playing ? Pause : Play}
      solid
      size={dim * 0.45}
      label={state.playing ? "Pause" : "Play"}
      dim={dim}
      bg={c.accent}
      color={c.ink}
      onPress={() => {
        tap();
        send("toggle");
      }}
    />
  );
  const liked = (s: Song) => (
    <Btn
      icon={Heart}
      label="Favorite"
      solid={prefs.liked.includes(s.id)}
      color={!c.mono && prefs.liked.includes(s.id) ? "#F66792" : c.sub}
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
            {playing && <Pulse active={state.playing} />}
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
            <Handle
              idx={i}
              move={(to) =>
                send("move", {
                  from: i,
                  to: Math.min(q.left.length - 1, Math.max(0, to)),
                })
              }
            />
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
              <Heart
                size={13}
                color={c.mono ? c.fg : "#F66792"}
                fill={c.mono ? c.fg : "#F66792"}
              />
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
          paddingBottom: dockHeight,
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
          <Gradient colors={[c.glow, c.echo, "#1C1B37"]} />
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
          <AudioLines size={34} color={c.mono ? c.fg : "#FFFFFF"} />
          <T
            size={28}
            style={{ ...bold, color: c.mono ? c.fg : "white", marginTop: 10 }}
          >
            MyMusic
          </T>
          <T style={{ color: c.mono ? c.fg : "#FFFFFF", marginTop: 5 }}>
            On this device
          </T>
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
          <View
            style={[
              row,
              {
                borderRadius: 15,
                padding: 4,
                marginTop: 7,
                marginBottom: 9,
                backgroundColor: c.mono
                  ? c.bg
                  : c.dark
                    ? "#FFFFFF18"
                    : "#22223212",
              },
            ]}
          >
            {tabs.map((v, i) => (
              <Pressable
                key={v}
                accessibilityRole="tab"
                accessibilityState={{ selected: i === tab }}
                onPress={() => setTab(i)}
                style={[
                  center,
                  {
                    flex: 1,
                    height: 34,
                    borderRadius: 12,
                    backgroundColor:
                      i === tab
                        ? c.mono
                          ? c.fg
                          : c.dark
                            ? "#FFFFFF32"
                            : "#FFFFFF"
                        : "transparent",
                  },
                ]}
              >
                <T
                  size={13}
                  style={{
                    fontWeight: i === tab ? "700" : "500",
                    color: i === tab ? (c.mono ? c.bg : c.fg) : c.sub,
                  }}
                >
                  {v}
                </T>
              </Pressable>
            ))}
          </View>
        )}
        {page === 0 && !detail && !term && !!visible.length && (
          <Panel style={{ marginVertical: 8 }} song={current}>
            <Gradient
              colors={[
                c.glow + (c.glass ? "10" : "0F"),
                c.glow + "28",
                c.echo + "36",
              ]}
            />
            {[2, 1, 0].map((i) => (
              <View
                key={i}
                style={{
                  position: "absolute",
                  right: Math.max(12, width * 0.058) - i * 12,
                  top: 24 - i * 4,
                  transform: [{ rotate: i * 12 - 7 + "deg" }],
                  elevation: 5 + i,
                  backgroundColor: c.panel,
                  borderRadius: 17,
                }}
              >
                <Cover
                  song={
                    i === 0 && current ? current : visible[i % visible.length]
                  }
                  size={Math.min(111, width * 0.27)}
                  radius={17}
                />
              </View>
            ))}
            <View style={{ padding: 18, alignItems: "flex-start", gap: 8 }}>
              <T
                size={12}
                style={{
                  color: c.sub,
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
                  tap();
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
        {page === 5 && !term && (
          <View style={{ marginVertical: 16 }}>
            <T size={20} style={bold}>
              Search your music
            </T>
            <T muted lines={2}>
              Songs, artists, albums, files and folders
            </T>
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
                  height: 7,
                  borderWidth: c.mono ? 1 : 0,
                  borderColor: c.fg,
                  borderRadius: 4,
                  backgroundColor: c.mono ? c.bg : c.line,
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
            <Item
              title="Order remaining songs"
              sub={
                mode +
                " · " +
                time(filtered.reduce((m, s) => m + s.duration, 0)) +
                " left"
              }
              icon={Shuffle}
              onPress={() => show("Order songs")}
            />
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
  function homeScreen() {
    const recent = loadSongs(q.recent, by);
    const openList = (key: string) => {
      navigate(1);
      open(key);
    };
    const shelves: [string, string, Song[]][] = [
      ["Recently played", "recent", recent],
      [
        "Recently added",
        "added",
        [...visible].sort((a, b) => b.added - a.added),
      ],
      ["Favorites", "liked", loadSongs(prefs.liked, by)],
      [
        "On repeat",
        "top",
        visible
          .filter((s) => q.counts[s.id])
          .sort((a, b) => q.counts[b.id] - q.counts[a.id]),
      ],
    ];
    const hero = current || recent[0] || visible[0];
    return (
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 10,
          paddingBottom: dockHeight,
        }}
      >
        {hero && (
          <Panel song={hero} style={{ padding: 16 }}>
            <Gradient colors={[c.glow + "30", c.echo + "10", c.glow + "1D"]} />
            <View style={[row, { gap: 16 }]}>
              <Cover
                song={hero}
                size={Math.min(116, width * 0.28)}
                radius={20}
              />
              <View style={{ flex: 1, gap: 7, alignItems: "flex-start" }}>
                <T
                  size={11}
                  style={{
                    color: c.accent,
                    letterSpacing: 1.3,
                    fontWeight: "700",
                  }}
                >
                  {current
                    ? state.playing
                      ? "NOW PLAYING"
                      : "CONTINUE LISTENING"
                    : "FROM YOUR LIBRARY"}
                </T>
                <T size={19} style={bold}>
                  {hero.title}
                </T>
                <T size={13} muted>
                  {hero.artist}
                </T>
                <Action
                  icon={current && state.playing ? Pause : Play}
                  onPress={() =>
                    current
                      ? send("toggle")
                      : send("select", { all: true, id: hero.id })
                  }
                >
                  {current && state.playing ? "Pause" : "Play"}
                </Action>
              </View>
            </View>
          </Panel>
        )}
        <View style={[row, { justifyContent: "space-between", marginTop: 18 }]}>
          <Action icon={Shuffle} onPress={() => send("shuffle", { all: true })}>
            Shuffle all
          </Action>
          <Pressable
            style={[row, { gap: 5, padding: 6 }]}
            onPress={() => show("Listening statistics")}
          >
            <ChartNoAxesColumn size={20} color={c.accent} />
            <T style={{ color: c.accent, fontWeight: "600" }}>
              Listening stats
            </T>
          </Pressable>
        </View>
        {shelves.map(([label, key, items]) =>
          items.length ? (
            <View key={key}>
              <Pressable
                onPress={() => openList(key)}
                style={[row, { gap: 6, marginTop: 24, marginBottom: 12 }]}
              >
                <T size={20} style={bold}>
                  {label}
                </T>
                <ChevronRight size={19} color={c.sub} />
              </Pressable>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 14 }}
              >
                {items.slice(0, 10).map((s) => (
                  <Pressable
                    key={s.id}
                    onLongPress={() => more(s)}
                    onPress={() => send("select", { all: true, id: s.id })}
                    style={{ width: 119, gap: 5 }}
                  >
                    <Cover song={s} size={119} radius={15} />
                    <T size={14} style={{ fontWeight: "600" }}>
                      {s.title}
                    </T>
                    <T size={12} muted>
                      {s.artist}
                    </T>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null,
        )}
        <View style={{ height: 20 }} />
        <Panel>
          <Item
            icon={Shuffle}
            title="Discovery"
            sub="New and rarely played tracks"
            onPress={() => openList("discovery")}
          />
          <Item
            icon={Clock3}
            title="Forgotten songs"
            sub="Music you haven’t heard lately"
            onPress={() => openList("forgotten")}
          />
        </Panel>
      </ScrollView>
    );
  }
  function playlists() {
    return (
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingBottom: dockHeight + 12,
        }}
      >
        {smallLabel("Your collection")}
        <Panel song={current}>
          {[
            ["Liked songs", "liked", Heart, prefs.liked.length],
            ["Recently added", "added", Plus, Math.min(50, visible.length)],
            [
              "Forgotten songs",
              "forgotten",
              Clock3,
              Math.min(50, visible.length),
            ],
            ["Discovery", "discovery", Shuffle, Math.min(50, visible.length)],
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
  const switcher = (value: boolean, onChange: () => void, label?: string) =>
    c.mono ? (
      <Pressable
        accessibilityLabel={label}
        accessibilityRole="switch"
        accessibilityState={{ checked: value }}
        onPress={onChange}
        style={{
          width: 50,
          height: 29,
          borderRadius: 18,
          borderWidth: 1,
          borderColor: c.fg,
          padding: 3,
          alignItems: value ? "flex-end" : "flex-start",
          backgroundColor: value ? c.fg : c.bg,
        }}
      >
        <View
          style={{
            borderRadius: 11,
            width: 21,
            height: 21,
            backgroundColor: value ? c.bg : c.fg,
          }}
        />
      </Pressable>
    ) : (
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        thumbColor="#FFFFFF"
        trackColor={{ false: c.line, true: c.accent }}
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
        (p.accent !== undefined &&
          !tints.some(([name]) => name === p.accent)) ||
        typeof p.glass !== "boolean"
      )
        throw Error();
      // Never let an imported preferences object override a song's identity or file location.
      const normalized: Prefs = {
        ...initial,
        dark: p.dark,
        glass: p.glass,
        liked: p.liked,
        lists: p.lists,
        sort: p.sort,
        lyrics: p.lyrics,
        accent: p.accent || initial.accent,
        edits: {},
      };
      if ([1, 2, 3].includes(p.strength)) normalized.strength = p.strength;
      for (const key of ["home", "dynamic", "touch"] as const)
        if (typeof p[key] === "boolean") normalized[key] = p[key];
      if (p.edits && typeof p.edits === "object") {
        for (const [id, edit] of Object.entries(p.edits) as [string, any][]) {
          if (!/^\d+$/.test(id) || !edit) continue;
          const meta: Partial<Song> = {};
          for (const key of ["title", "artist", "album"] as const)
            if (typeof edit[key] === "string")
              meta[key] = edit[key].slice(0, 150);
          if (
            typeof edit.art === "string" &&
            /^file:\/\/\/data\/(?:user\/\d+|data)\/in\.mohan\.mymusic\.player\/files\/covers\/art\d+\.jpg$/.test(
              edit.art,
            )
          )
            meta.art = edit.art;
          normalized.edits[id] = meta;
        }
      }
      confirm(
        "Restore library?",
        "Replace your playlists, likes, lyrics and appearance with this backup?",
        () => save(normalized),
      );
    } catch {
      toast("This file is not a MyMusic backup");
    }
  }
  function settings() {
    return (
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingBottom: dockHeight + 12,
        }}
      >
        {smallLabel("Appearance")}
        <Panel song={current}>
          <Item
            icon={prefs.dark ? Moon : Sun}
            title="Dark mode"
            end={switcher(
              prefs.dark,
              () => save({ dark: !prefs.dark }),
              "Switch dark mode",
            )}
          />
          <Item
            icon={Blend}
            title="Liquid Glass"
            sub={
              c.mono
                ? "Black keeps surfaces solid"
                : "Blur, tinted light and floating controls"
            }
            end={
              c.mono ? (
                <T>Off</T>
              ) : (
                switcher(
                  prefs.glass,
                  () => save({ glass: !prefs.glass }),
                  "Switch glass",
                )
              )
            }
          />
        </Panel>
        {smallLabel("App color")}
        <Panel style={{ padding: 12 }}>
          <View style={[row, { justifyContent: "space-between" }]}>
            {tints.map(([name, night, day]) => {
              const selected = name === c.tint;
              const size = Math.min(38, Math.floor((width - 66) / 9));
              return (
                <Pressable
                  key={name}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={name}
                  onPress={() => {
                    tap();
                    save({ accent: name });
                  }}
                  style={[center, { width: size, height: 46 }]}
                >
                  <View
                    style={[
                      center,
                      {
                        width: size,
                        height: size,
                        borderRadius: size / 2,
                        borderColor: selected ? c.accent : "transparent",
                        borderWidth: 2,
                      },
                    ]}
                  >
                    <View
                      style={[
                        center,
                        {
                          width: size - 9,
                          height: size - 9,
                          borderRadius: size,
                          borderWidth: name === "Black" || c.mono ? 1 : 0,
                          borderColor: c.fg,
                          backgroundColor: c.mono ? c.bg : c.dark ? night : day,
                        },
                      ]}
                    >
                      {c.mono && !selected ? (
                        <T size={9} style={{ fontWeight: "600" }}>
                          {name.slice(0, 2)}
                        </T>
                      ) : (
                        selected && (
                          <Check
                            color={c.mono ? c.fg : c.ink}
                            size={16}
                            strokeWidth={3.2}
                          />
                        )
                      )}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <T
            size={13}
            style={{
              textAlign: "center",
              color: c.accent,
              fontWeight: "600",
              marginTop: 4,
            }}
          >
            {c.tint}
          </T>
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
            title="Transitions"
            icon={AudioLines}
            sub={
              q.fade ? q.fade + " second crossfade" : "Gapless where supported"
            }
            onPress={() => show("Transitions")}
          />
          <Item
            title="Sound & automation"
            icon={Headphones}
            sub="Volume, silence, Bluetooth and timer fade"
            onPress={() => show("Sound & automation")}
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
          <TimerControl until={state.timer} press={() => show("Sleep timer")} />
        </Panel>
        {smallLabel("Personalization")}
        <Panel>
          <Item
            title="Glass intensity"
            sub={["", "Subtle", "Balanced", "Vivid"][prefs.strength]}
            icon={Blend}
            onPress={() => show("Glass intensity")}
          />
          <Item
            title="Album colors"
            icon={Music2}
            sub="Tint Now Playing using the artwork"
            end={switcher(
              prefs.dynamic,
              () => save({ dynamic: !prefs.dynamic }),
              "Album colors",
            )}
          />
          <Item
            title="Haptic feedback"
            icon={AudioLines}
            end={switcher(
              prefs.touch,
              () => save({ touch: !prefs.touch }),
              "Haptics",
            )}
          />
          <Item
            title="Open on Home"
            icon={House}
            end={switcher(
              prefs.home,
              () => save({ home: !prefs.home }),
              "Start on Home",
            )}
          />
          <Item
            title="App icon"
            icon={LibraryBig}
            onPress={() => show("App icon")}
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
            icon={ListMusic}
            title="Find duplicates"
            sub="Review matching titles and lengths"
            onPress={() => {
              navigate(1);
              open("duplicates");
            }}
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
            title="Listening statistics"
            icon={ChartNoAxesColumn}
            onPress={() => show("Listening statistics")}
          />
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
          MyMusic 2.2 · Offline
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
    if (sheet === "Audio details" && chosen)
      return <AudioInfo song={chosen} last={q.lastPlayed?.[chosen.id] || 0} />;
    if (sheet === "Edit song" && chosen)
      return (
        <Editor
          song={chosen}
          save={(data: Partial<Song> | null) => {
            const edits = { ...prefs.edits };
            if (data) edits[chosen.id] = data;
            else delete edits[chosen.id];
            save({ edits });
            show("");
          }}
        />
      );
    if (sheet === "App icon")
      return opts(["Rose", "Midnight"], prefs.icon || "Rose", (icon) => {
        M.icon(icon)
          .then(() => {
            save({ icon });
            toast("Launcher icon updated");
          })
          .catch(() => toast("Launcher did not allow the change"));
      });
    if (sheet === "A–B loop") return <Loop state={state} send={send} />;
    if (sheet === "Glass intensity")
      return opts(
        [1, 2, 3],
        prefs.strength,
        (strength) => save({ strength }),
        (n) => ["", "Subtle", "Balanced", "Vivid"][n],
      );
    if (sheet === "Order songs") {
      const order = (type: string) => {
        const unplayed = loadSongs(q.left, by);
        for (let i = unplayed.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [unplayed[i], unplayed[j]] = [unplayed[j], unplayed[i]];
        }
        if (type === "Forgotten songs")
          unplayed.sort(
            (a, b) => (q.lastPlayed?.[a.id] || 0) - (q.lastPlayed?.[b.id] || 0),
          );
        if (type === "Discovery")
          unplayed.sort(
            (a, b) =>
              (q.counts[a.id] || 0) - (q.counts[b.id] || 0) ||
              b.added - a.added,
          );
        if (type === "Artist separation") {
          let last = current?.artist;
          for (let i = 0; i < unplayed.length; i++) {
            if (unplayed[i].artist === last) {
              let j = i + 1;
              while (j < unplayed.length && unplayed[j].artist === last) j++;
              if (j < unplayed.length)
                [unplayed[i], unplayed[j]] = [unplayed[j], unplayed[i]];
            }
            last = unplayed[i].artist;
          }
        }
        send("reorder", { ids: unplayed.map((s) => s.id) });
        setMode(type);
      };
      return (
        <>
          <View style={{ padding: 14 }}>
            <T muted lines={4}>
              Reorder the remaining songs once. Played songs stay out until the
              next round.
            </T>
          </View>
          {opts(
            ["Random", "Artist separation", "Forgotten songs", "Discovery"],
            mode,
            order,
          )}
        </>
      );
    }
    if (sheet === "Sound & automation")
      return (
        <>
          {(
            [
              [
                "normalize",
                "Volume normalization",
                "Reduce louder tracks using sampled loudness",
              ],
              [
                "trim",
                "Skip edge silence",
                "Detect long quiet intros and endings",
              ],
              [
                "bluetooth",
                "Bluetooth autoplay",
                "Resume when audio connects while MyMusic is running",
              ],
              [
                "gentle",
                "Fade sleep timer",
                "Lower the volume over the last 15 seconds",
              ],
            ] as const
          ).map(([k, label, desc]) => (
            <Item
              key={k}
              title={label}
              sub={desc}
              end={switcher(
                q[k] ?? k === "gentle",
                () => send("options", { [k]: !(q[k] ?? k === "gentle") }),
                label,
              )}
            />
          ))}
          <View style={{ padding: 14 }}>
            <T muted lines={4} size={12}>
              Audio analysis runs on this device. Unsupported files play
              unchanged. Quiet music may need silence skipping turned off.
            </T>
          </View>
        </>
      );
    if (sheet === "Listening statistics") {
      const ms =
        loadSongs(q.left, by).reduce((sum, s) => sum + s.duration, 0) +
        Math.max(0, state.duration - state.position);
      const duration = (n: number) =>
        Math.floor(n / 3600000) + " h " + (Math.floor(n / 60000) % 60) + " min";
      const months = {
        ...q.monthly,
        ...(state.month ? { [state.month]: state.monthMs || 0 } : {}),
      };
      return (
        <>
          <Item
            icon={Music2}
            title={visible.length + " songs"}
            sub={Object.keys(q.counts).length + " unique songs played"}
          />
          <Item
            icon={Shuffle}
            title={q.source + " · Round " + q.pass}
            sub={
              q.played.length +
              " played · " +
              q.left.length +
              " remaining · about " +
              duration(ms) +
              " left"
            }
          />
          <Item
            icon={Headphones}
            title={duration(state.listen) + " listened"}
            sub="All time on this installation"
          />
          {Object.keys(months)
            .sort()
            .reverse()
            .map((month) => (
              <Item
                key={month}
                title={month}
                end={<T>{duration(months[month])}</T>}
              />
            ))}
          <Item
            title="Last played"
            sub="Tap any track below, or open Audio details from its menu."
          />
          {loadSongs(q.recent, by)
            .slice(0, 30)
            .map((s) => (
              <Item
                key={s.id}
                title={s.title}
                sub={
                  q.lastPlayed?.[s.id]
                    ? new Date(q.lastPlayed[s.id]).toLocaleString()
                    : s.artist
                }
                onPress={() => {
                  choose(s);
                  show("Audio details");
                }}
              />
            ))}
        </>
      );
    }
    if (sheet === "Equalizer") {
      const bands = q.custom || [0, 0, 0, 0, 0];
      return (
        <>
          {["Flat", "Bass", "Vocals", "Bright", "Custom"].map((value) => (
            <Item
              key={value}
              title={value}
              end={q.preset === value ? <Check color={c.accent} /> : false}
              onPress={() => send("eq", { value })}
            />
          ))}
          {q.preset === "Custom" && (
            <>
              <View style={{ paddingHorizontal: 16 }}>
                <T muted lines={3} size={12}>
                  Your five ranges map to the bands supported by this device.
                  Adjustments save automatically.
                </T>
              </View>
              {["Bass", "Low mids", "Mids", "High mids", "Treble"].map(
                (name, i) => (
                  <EqRow
                    key={name}
                    name={name}
                    value={bands[i]}
                    change={(v) =>
                      send("eq", {
                        value: "Custom",
                        bands: bands.map((n, j) => (j === i ? v : n)),
                      })
                    }
                  />
                ),
              )}
            </>
          )}
        </>
      );
    }
    if (sheet === "Sort by")
      return opts(sorts, prefs.sort, (sort) => save({ sort }));
    if (sheet === "Sleep timer")
      return opts(
        timerOptions,
        state.timer ? null : 0,
        (value) => send("timer", { value }),
        (n) => (n ? n + " minutes" : "Off"),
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
    return null;
  }
  function drawActions(song: Song, close: () => void) {
    function action(name: string) {
      close();
      choose(song);
      show(name);
    }
    return (
      <>
        <Item
          icon={Heart}
          title={
            prefs.liked.includes(song.id) ? "Remove from likes" : "Like song"
          }
          onPress={() => {
            toggleLike(song.id);
            close();
          }}
        />
        <Item
          icon={ListMusic}
          title="Add to playlist"
          onPress={() => action("Add to playlist")}
        />
        {q.left.includes(song.id) && (
          <Item
            icon={ListEnd}
            title="Play next"
            onPress={() => {
              send("move", { from: q.left.indexOf(song.id), to: 0 });
              close();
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
              close();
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
                close();
                toast("Lyrics saved");
              } else if (f) toast("Choose a smaller text file");
            } catch {
              toast("Unable to read lyrics");
            }
          }}
        />
        <Item
          icon={FileText}
          title="Audio details"
          onPress={() => action("Audio details")}
        />
        <Item
          icon={ImagePlus}
          title="Edit song"
          onPress={() => action("Edit song")}
        />
        {song.id === state.id && (
          <Item
            icon={Repeat}
            title="A–B loop"
            onPress={() => action("A–B loop")}
          />
        )}
      </>
    );
  }
  function player(s: Song) {
    const tint =
      prefs.dynamic && !c.mono && artTint && artId === s.id ? artTint : "";
    return (
      <View
        testID="player-expanded"
        collapsable={false}
        onLayout={() => {
          if (!opened.current) {
            opened.current = true;
            M.motion?.(true);
          }
        }}
        style={[fill, { backgroundColor: c.bg }]}
      >
        <Atmosphere />
        {!!tint && (
          <Gradient
            vertical
            colors={[tint + (c.dark ? "6B" : "4A"), c.bg + "14", c.bg + "00"]}
          />
        )}
        {c.glass && (
          <Image
            style={[
              fill,
              { opacity: ((c.dark ? 0.25 : 0.18) * c.strength) / 2 },
            ]}
            source={{ uri: s.art }}
            blurRadius={46}
          />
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
          <View style={[row, { justifyContent: "space-between" }]}>
            <Btn icon={ChevronDown} label="Collapse" onPress={collapse} />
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
                <TrackLyrics
                  text={prefs.lyrics[s.id]}
                  position={state.position}
                  jump={(value) => send("seek", { value })}
                />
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
                  alignSelf: "center",
                },
              ]}
            >
              <Animated.View
                testID="large-art"
                collapsable={false}
                style={{
                  elevation: c.mono ? 0 : 8,
                  borderRadius: 26,
                  backgroundColor: c.panel,
                  opacity: artwork,
                  transform: [
                    { scale },
                    {
                      scale: artwork.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.94, 1],
                      }),
                    },
                  ],
                }}
              >
                <Cover song={s} size={artSize} radius={26} />
              </Animated.View>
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
      </View>
    );
  }
  const opened = useRef(false);
  const dockHeight =
    bottom + 89 + (current && songs.length && status === "Ready" ? 76 : 0);
  const sceneKey = [
    page,
    tab,
    detail,
    c.dark,
    c.tint,
    state.id,
    status,
    visible.length,
    term,
  ].join("/");
  const noAccess = status !== "Ready" || !songs.length;
  return (
    <Colors.Provider value={c}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar
          translucent
          backgroundColor="transparent"
          barStyle={prefs.dark ? "light-content" : "dark-content"}
        />
        <Atmosphere />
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
                selectionColor={c.accent}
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
              {detail || page === 2 || page === 3 ? (
                <Btn label="Back" icon={ChevronLeft} onPress={back} dim={32} />
              ) : page === 0 ? (
                <LibraryBig size={32} color={c.accent} />
              ) : null}
              <T style={[titleStyle, { flex: 1, fontSize: detail ? 23 : 33 }]}>
                {detail ? name : page === 0 ? "MyMusic" : sections[page]}
              </T>
              {(page === 0 || detail) && !noAccess && (
                <Btn
                  icon={Search}
                  color={c.accent}
                  bg={c.soft}
                  dim={40}
                  label="Search library"
                  onPress={() => setSearch(true)}
                />
              )}
              {page !== 2 && page !== 3 && !detail && (
                <Btn
                  label="Queue"
                  icon={ListEnd}
                  dim={40}
                  color={c.accent}
                  bg={c.soft}
                  onPress={() => navigate(2)}
                />
              )}
              {page !== 3 && page !== 2 && !detail && (
                <Btn
                  icon={Settings2}
                  label="Settings"
                  onPress={() => navigate(3)}
                  bg={c.soft}
                  color={c.accent}
                  dim={40}
                />
              )}
            </>
          )}
        </View>
        {useMemo(
          () => (
            <Animated.View
              testID="music-scene"
              collapsable={false}
              style={{
                flex: 1,
                opacity: scene,
                transform: [
                  {
                    translateY: scene.interpolate({
                      inputRange: [0, 1],
                      outputRange: [9, 0],
                    }),
                  },
                ],
              }}
            >
              {page === 4 && !noAccess ? (
                homeScreen()
              ) : page === 3 ? (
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
                    paddingBottom: dockHeight + 12,
                  }}
                  data={
                    (page === 0 && tab && !detail ? groups : filtered) as any[]
                  }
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
            </Animated.View>
          ),
          [
            page,
            tab,
            detail,
            term,
            status,
            songs,
            prefs,
            q,
            state.id,
            state.playing,
            state.timer,
            mode,
            width,
            height,
            search,
            state.listen,
          ],
        )}
        <View
          pointerEvents="box-none"
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            paddingBottom: bottom,
          }}
        >
          <View style={fill} pointerEvents="none">
            {/* Stop the sharp list exactly at the dock. Composite its blurred copy once. */}
            <View style={[fill, { backgroundColor: c.bg }]} />
            <View
              style={{
                position: "absolute",
                top: -31,
                height: 31,
                left: 0,
                right: 0,
              }}
            >
              <Gradient vertical colors={[c.bg + "00", c.bg + "55", c.bg]} />
            </View>
            {c.glass && (
              <>
                <MusicFrost
                  style={[fill, { opacity: c.strength * 0.28 }]}
                  sceneKey={sceneKey}
                />
                <Gradient
                  vertical
                  colors={[c.bg + "BA", c.glow + "18", c.bg + "6A", c.bg]}
                />
              </>
            )}
          </View>
          {current && !noAccess && (
            <Panel
              song={current}
              floating
              style={{ marginHorizontal: 12, borderRadius: c.glass ? 26 : 17 }}
            >
              <View style={[row, { padding: 9, gap: 10 }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={"Now playing " + current.title}
                  style={[row, { flex: 1, gap: 10 }]}
                  onPress={() => {
                    tap();
                    lyrics(false);
                    opened.current = false;
                    expand(true);
                  }}
                >
                  <View testID="mini-art" collapsable={false}>
                    <Cover song={current} size={46} radius={13} />
                  </View>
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
              <Progress state={state} />
            </Panel>
          )}
          <Panel
            floating
            style={[
              row,
              {
                marginHorizontal: c.glass ? 12 : 0,
                marginTop: 7,
                borderRadius: c.glass ? 38 : 0,
                padding: 5,
              },
            ]}
          >
            {[4, 0, 1, 5].map((i) => {
              const label = sections[i],
                I = [LibraryBig, ListMusic, ListEnd, Settings2, House, Search][
                  i
                ],
                color =
                  i === page && c.mono ? c.bg : i === page ? c.accent : c.sub;
              return (
                <Pressable
                  key={label}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: page === i }}
                  onPress={() => navigate(i)}
                  accessibilityLabel={label}
                  style={[
                    center,
                    {
                      gap: 3,
                      flex: 1,
                      height: 55,
                      borderRadius: 28,
                      backgroundColor:
                        i === page && c.mono
                          ? c.fg
                          : i === page && c.glass
                            ? c.soft
                            : "transparent",
                    },
                  ]}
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
          </Panel>
        </View>
        {useMemo(
          () => full && current && player(current),
          [
            full,
            current,
            state,
            prefs,
            lyricMode,
            width,
            height,
            artTint,
            artId,
          ],
        )}
        {visible.length > 0 && (
          <QuickTrack
            ref={quick}
            fallback={visible[0]}
            bottom={bottom}
            height={height}
            draw={drawActions}
          />
        )}
        {!!sheet && (
          <Popup
            key={sheet}
            close={() => show("")}
            bottom={bottom}
            height={height}
            title={sheet}
          >
            {sheetContent()}
          </Popup>
        )}
      </View>
    </Colors.Provider>
  );
}
