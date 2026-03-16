import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Switch } from "@/components/ui/switch";
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Clock,
  Hand,
  Mic,
  MicOff,
  Play,
  Square,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { LogType, useAddLog, useGetLogs } from "../hooks/useQueries";

type GestureState = "idle" | "active";
type CameraState = "idle" | "requesting" | "active" | "denied";

interface SpeechRecognitionResultItem {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  [index: number]: SpeechRecognitionResultItem;
  length: number;
}
interface SpeechRecognitionEventLike {
  results: { [index: number]: SpeechRecognitionResultLike; length: number };
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start(): void;
  stop(): void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

const VOICE_COMMANDS = ["open youtube", "open whatsapp", "open camera"];
const VOICE_COMMAND_LABELS: Record<string, string> = {
  "open youtube": "Open YouTube 📺",
  "open whatsapp": "Open WhatsApp 💬",
  "open camera": "Open Camera 📷",
};

function formatRelativeTime(timestamp: bigint): string {
  const ms = Number(timestamp / 1_000_000n);
  const diff = Date.now() - ms;
  if (diff < 60_000) return `${Math.floor(diff / 1000)}s ago`;
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  return `${Math.floor(diff / 3_600_000)}h ago`;
}

export function AirTouchApp() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(
    null,
  );
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [cameraState, setCameraState] = useState<CameraState>("idle");
  const [gestureState, setGestureState] = useState<GestureState>("idle");
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [detectedGesture, setDetectedGesture] = useState<string | null>(null);
  const [detectedVoice, setDetectedVoice] = useState<string | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [hasSpeechRecognition] = useState(
    () => !!(window.SpeechRecognition || window.webkitSpeechRecognition),
  );

  const { data: logs = [] } = useGetLogs();
  const { mutate: addLog } = useAddLog();

  // Camera
  const startCamera = useCallback(async () => {
    setCameraState("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraState("active");
    } catch {
      setCameraState("denied");
      toast.error("Camera access denied");
    }
  }, []);

  const stopCamera = useCallback(() => {
    const tracks = streamRef.current?.getTracks() ?? [];
    for (const t of tracks) {
      t.stop();
    }
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraState("idle");
    setGestureState("idle");
  }, []);

  const showGesture = useCallback(
    (label: string) => {
      setDetectedGesture(label);
      addLog({ logType: LogType.gesture, description: label });
      setTimeout(() => setDetectedGesture(null), 2000);
    },
    [addLog],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (gestureState !== "active") return;
      touchStartRef.current = { x: e.clientX, y: e.clientY, time: Date.now() };
      holdTimerRef.current = setTimeout(() => {
        showGesture("Open Palm → Pause");
        touchStartRef.current = null;
      }, 500);
    },
    [gestureState, showGesture],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (holdTimerRef.current) {
        clearTimeout(holdTimerRef.current);
        holdTimerRef.current = null;
      }
      if (!touchStartRef.current) return;
      const dx = e.clientX - touchStartRef.current.x;
      const dt = Date.now() - touchStartRef.current.time;
      touchStartRef.current = null;
      if (dt >= 500) return;
      if (dx > 60) showGesture("Swipe Right → Next");
      else if (dx < -60) showGesture("Swipe Left → Back");
    },
    [showGesture],
  );

  // Voice recognition
  const startVoice = useCallback(() => {
    const SpeechRecognitionAPI =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognitionAPI) return;
    const rec = new SpeechRecognitionAPI();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = "en-US";
    rec.onresult = (event: SpeechRecognitionEventLike) => {
      const transcript = event.results[event.results.length - 1][0].transcript
        .trim()
        .toLowerCase();
      const matched = VOICE_COMMANDS.find((cmd) => transcript.includes(cmd));
      if (matched) {
        const label = VOICE_COMMAND_LABELS[matched];
        setDetectedVoice(label);
        addLog({ logType: LogType.voice, description: label });
        toast.success(label, { description: "Voice command recognized" });
        setTimeout(() => setDetectedVoice(null), 2000);
      }
    };
    rec.onerror = () => {
      setVoiceEnabled(false);
    };
    rec.start();
    recognitionRef.current = rec;
  }, [addLog]);

  const stopVoice = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
  }, []);

  useEffect(() => {
    if (voiceEnabled && hasSpeechRecognition) startVoice();
    else stopVoice();
    return stopVoice;
  }, [voiceEnabled, hasSpeechRecognition, startVoice, stopVoice]);

  useEffect(() => {
    return () => {
      stopCamera();
      stopVoice();
    };
  }, [stopCamera, stopVoice]);

  const toggleGesture = useCallback(async () => {
    if (gestureState === "active") {
      setGestureState("idle");
    } else {
      if (cameraState !== "active") await startCamera();
      setGestureState("active");
    }
  }, [gestureState, cameraState, startCamera]);

  return (
    <div className="w-full max-w-[430px] min-h-screen md:min-h-0 md:rounded-[2.5rem] overflow-hidden flex flex-col bg-background phone-frame relative">
      {/* Status Bar */}
      <header className="flex items-center justify-between px-5 py-3 border-b border-border/50 bg-card/80 backdrop-blur-sm sticky top-0 z-20">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center">
            <Zap className="w-3 h-3 text-primary" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-foreground">
            Air<span className="text-primary">Touch</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={`text-[10px] px-2 py-0.5 border transition-colors ${
              gestureState === "active"
                ? "border-primary/60 text-primary bg-primary/10"
                : "border-border text-muted-foreground"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full mr-1.5 inline-block ${
                gestureState === "active"
                  ? "bg-primary animate-pulse-dot"
                  : "bg-muted-foreground"
              }`}
            />
            Gesture
          </Badge>
          <Badge
            variant="outline"
            className={`text-[10px] px-2 py-0.5 border transition-colors ${
              voiceEnabled
                ? "border-chart-2 text-chart-2 bg-chart-2/10"
                : "border-border text-muted-foreground"
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full mr-1.5 inline-block ${
                voiceEnabled
                  ? "bg-chart-2 animate-pulse-dot"
                  : "bg-muted-foreground"
              }`}
            />
            Voice
          </Badge>
        </div>
      </header>

      <main className="flex-1 flex flex-col gap-0 overflow-y-auto">
        {/* Camera Preview */}
        <section
          className="relative w-full"
          style={{ aspectRatio: "4/3" }}
          data-ocid="airtouch.camera.canvas_target"
        >
          <video
            ref={videoRef}
            className="absolute inset-0 w-full h-full object-cover"
            autoPlay
            muted
            playsInline
          />

          {cameraState !== "active" && (
            <div className="absolute inset-0 bg-card flex flex-col items-center justify-center gap-4">
              <div className="absolute inset-0 grid-bg opacity-30" />
              <div className="absolute top-4 left-4 w-8 h-8 border-t-2 border-l-2 border-primary/50 rounded-tl-sm" />
              <div className="absolute top-4 right-4 w-8 h-8 border-t-2 border-r-2 border-primary/50 rounded-tr-sm" />
              <div className="absolute bottom-4 left-4 w-8 h-8 border-b-2 border-l-2 border-primary/50 rounded-bl-sm" />
              <div className="absolute bottom-4 right-4 w-8 h-8 border-b-2 border-r-2 border-primary/50 rounded-br-sm" />

              <div className="relative z-10 flex flex-col items-center gap-3">
                <div className="w-16 h-16 rounded-2xl bg-muted border border-border flex items-center justify-center">
                  <Camera className="w-7 h-7 text-muted-foreground" />
                </div>
                {cameraState === "denied" ? (
                  <p className="text-sm text-destructive font-medium">
                    Camera access denied
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Camera preview
                  </p>
                )}
                {cameraState !== "denied" && (
                  <button
                    type="button"
                    onClick={startCamera}
                    data-ocid="airtouch.camera.primary_button"
                    className="px-4 py-2 rounded-full bg-primary text-primary-foreground text-sm font-semibold glow-cyan hover:bg-primary/90 transition-all active:scale-95"
                  >
                    Grant Camera Access
                  </button>
                )}
              </div>
            </div>
          )}

          {cameraState === "active" && (
            <>
              <div className="absolute top-3 left-3 w-6 h-6 border-t-2 border-l-2 border-primary/70" />
              <div className="absolute top-3 right-3 w-6 h-6 border-t-2 border-r-2 border-primary/70" />
              <div className="absolute bottom-3 left-3 w-6 h-6 border-b-2 border-l-2 border-primary/70" />
              <div className="absolute bottom-3 right-3 w-6 h-6 border-b-2 border-r-2 border-primary/70" />

              {gestureState === "active" && (
                <div className="absolute inset-x-0 h-px bg-gradient-to-r from-transparent via-primary to-transparent animate-scan-line pointer-events-none" />
              )}

              {gestureState === "active" && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/60 backdrop-blur-sm px-3 py-1 rounded-full border border-primary/30">
                  <span className="w-2 h-2 rounded-full bg-primary animate-pulse-dot" />
                  <span className="text-xs text-primary font-medium">
                    GESTURE ACTIVE
                  </span>
                </div>
              )}
            </>
          )}

          {cameraState === "active" && gestureState === "active" && (
            <div
              className="absolute inset-0 cursor-crosshair select-none"
              onPointerDown={handlePointerDown}
              onPointerUp={handlePointerUp}
              onPointerLeave={handlePointerUp}
            />
          )}

          <AnimatePresence>
            {detectedGesture && (
              <motion.div
                key={`gesture-${detectedGesture}`}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.1 }}
                data-ocid="airtouch.gesture.success_state"
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
              >
                <div className="bg-black/70 backdrop-blur-sm border border-primary/40 rounded-2xl px-6 py-3 glow-cyan">
                  <p className="text-primary font-display text-xl font-bold glow-cyan-text text-center">
                    {detectedGesture}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {detectedVoice && (
              <motion.div
                key={`voice-${detectedVoice}`}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                data-ocid="airtouch.voice.success_state"
                className="absolute bottom-4 left-1/2 -translate-x-1/2 pointer-events-none"
              >
                <div className="bg-chart-2/20 backdrop-blur-sm border border-chart-2/40 rounded-2xl px-5 py-2.5">
                  <p className="text-chart-2 font-semibold text-base text-center whitespace-nowrap">
                    {detectedVoice}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Controls */}
        <section className="px-4 pt-4 pb-2 flex flex-col gap-3">
          <motion.button
            type="button"
            onClick={toggleGesture}
            data-ocid="airtouch.start_gesture_button"
            whileTap={{ scale: 0.97 }}
            className={`w-full flex items-center justify-center gap-3 py-3.5 rounded-2xl font-display font-semibold text-base transition-all ${
              gestureState === "active"
                ? "bg-primary/15 border border-primary/50 text-primary glow-cyan"
                : "bg-card border border-border text-foreground hover:border-primary/40 hover:text-primary"
            }`}
          >
            <div className="relative">
              {gestureState === "active" && (
                <span className="absolute inset-0 rounded-full bg-primary/30 animate-ripple" />
              )}
              {gestureState === "active" ? (
                <Square className="w-5 h-5 relative z-10" />
              ) : (
                <Play className="w-5 h-5 relative z-10" />
              )}
            </div>
            {gestureState === "active"
              ? "Stop Gesture Control"
              : "Start Gesture Control"}
          </motion.button>

          <div className="flex items-center justify-between bg-card border border-border rounded-2xl px-4 py-3.5">
            <div className="flex items-center gap-3">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors ${
                  voiceEnabled
                    ? "bg-chart-2/15 border border-chart-2/30"
                    : "bg-muted border border-border"
                }`}
              >
                {voiceEnabled ? (
                  <Mic className="w-4 h-4 text-chart-2" />
                ) : (
                  <MicOff className="w-4 h-4 text-muted-foreground" />
                )}
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground leading-none mb-0.5">
                  Voice Control
                </p>
                <p className="text-xs text-muted-foreground">
                  {hasSpeechRecognition ? "Say a command" : "Chrome only"}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {!hasSpeechRecognition && (
                <Badge
                  variant="outline"
                  className="text-[10px] border-destructive/50 text-destructive"
                >
                  Chrome Only
                </Badge>
              )}
              <Switch
                checked={voiceEnabled}
                onCheckedChange={setVoiceEnabled}
                disabled={!hasSpeechRecognition}
                data-ocid="airtouch.voice_control.toggle"
                className="data-[state=checked]:bg-chart-2"
              />
            </div>
          </div>

          <AnimatePresence>
            {voiceEnabled && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="bg-card/50 border border-border/50 rounded-xl px-4 py-3 flex flex-col gap-1.5">
                  <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-1">
                    Available Commands
                  </p>
                  {["Open YouTube", "Open WhatsApp", "Open Camera"].map(
                    (cmd) => (
                      <div key={cmd} className="flex items-center gap-2">
                        <span className="w-1 h-1 rounded-full bg-chart-2/60" />
                        <span className="text-xs text-foreground/70">
                          "{cmd}"
                        </span>
                      </div>
                    ),
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {gestureState === "active" && (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card/50 border border-border/50 rounded-xl px-4 py-3"
            >
              <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider mb-2">
                Gesture Guide
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { icon: "→", label: "Swipe Right", desc: "Next" },
                  { icon: "←", label: "Swipe Left", desc: "Back" },
                  { icon: "✋", label: "Hold", desc: "Pause" },
                ].map(({ icon, label, desc }) => (
                  <div
                    key={label}
                    className="flex flex-col items-center gap-1 bg-muted/50 rounded-lg p-2"
                  >
                    <span className="text-lg">{icon}</span>
                    <span className="text-[10px] text-foreground/70 font-medium">
                      {label}
                    </span>
                    <span className="text-[10px] text-primary/80">{desc}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}
        </section>

        {/* Activity Log */}
        <section className="px-4 pb-4 pt-1" data-ocid="airtouch.log.panel">
          <button
            type="button"
            onClick={() => setLogOpen((p) => !p)}
            className="w-full flex items-center justify-between py-3 px-4 bg-card border border-border rounded-2xl hover:border-primary/40 transition-colors"
          >
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-muted-foreground" />
              <span className="text-sm font-semibold text-foreground">
                Activity Log
              </span>
              {logs.length > 0 && (
                <Badge
                  variant="secondary"
                  className="text-[10px] px-1.5 py-0 h-4"
                >
                  {logs.length}
                </Badge>
              )}
            </div>
            {logOpen ? (
              <ChevronUp className="w-4 h-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted-foreground" />
            )}
          </button>

          <AnimatePresence>
            {logOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <ScrollArea className="mt-2 h-64 rounded-xl border border-border bg-card">
                  {logs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center h-full py-10 gap-2">
                      <Zap className="w-6 h-6 text-muted-foreground/40" />
                      <p className="text-xs text-muted-foreground">
                        No activity yet
                      </p>
                    </div>
                  ) : (
                    <div className="p-2 flex flex-col gap-1">
                      {logs.map((entry, i) => (
                        <div
                          key={`${entry.logType}-${entry.timestamp.toString()}`}
                          data-ocid={`airtouch.log.item.${i + 1}`}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-muted/40 transition-colors animate-fade-in-up"
                        >
                          <div
                            className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
                              entry.logType === LogType.gesture
                                ? "bg-primary/10 border border-primary/20"
                                : "bg-chart-2/10 border border-chart-2/20"
                            }`}
                          >
                            {entry.logType === LogType.gesture ? (
                              <Hand className="w-3.5 h-3.5 text-primary" />
                            ) : (
                              <Mic className="w-3.5 h-3.5 text-chart-2" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-foreground truncate">
                              {entry.description}
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                              {formatRelativeTime(entry.timestamp)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      </main>

      <footer className="py-3 px-4 border-t border-border/40 bg-card/50">
        <p className="text-center text-[10px] text-muted-foreground">
          © {new Date().getFullYear()}.{" "}
          <a
            href={`https://caffeine.ai?utm_source=caffeine-footer&utm_medium=referral&utm_content=${encodeURIComponent(window.location.hostname)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-primary transition-colors"
          >
            Built with ♥ using caffeine.ai
          </a>
        </p>
      </footer>
    </div>
  );
}
