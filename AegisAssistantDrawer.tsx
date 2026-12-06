import { useState, useRef, useEffect, useCallback } from 'react';
import {
  X,
  Send,
  Loader2,
  Check,
  AlertCircle,
  MessageSquare,
  Trash2,
  Mic,
  Square,
  Volume2,
  VolumeX,
  Play,
  ShieldAlert,
} from 'lucide-react';
import type {
  ActionItem,
  ActiveTab,
  ChatMessage,
  ChatToolAction,
  MailItem,
  ScheduleBlock,
  VaultField,
} from '../types/aegis';
import type { WakeWordStatus } from '../hooks/useWakeWord';

export type VoiceStage =
  | 'idle'
  | 'recording'
  | 'transcribing'
  | 'executing'
  | 'speaking';

interface AegisAssistantDrawerProps {
  isOpen: boolean;
  autoStartVoice?: boolean;
  onAutoStartConsumed?: () => void;
  pendingWakeCommand?: string | null;
  onWakeCommandConsumed?: () => void;
  onClose: () => void;
  activeTab: ActiveTab;
  autopilotLimit: number;
  executiveBriefing: string;
  actionQueue: ActionItem[];
  mailTriage: MailItem[];
  smartDayPlan: ScheduleBlock[];
  vaultFields: VaultField[];
  onExecuteTools: (actions: ChatToolAction[]) => string[];
  wakeEnabled: boolean;
  wakeStatus: WakeWordStatus;
  wakeLastHeard: string;
  onToggleWake: () => void;
  onVoiceStageChange?: (stage: VoiceStage) => void;
}

const SUGGESTED_COMMANDS = [
  'Summarize what needs my approval today',
  'Raise my autopilot limit to $100 and open Bills & Refunds',
  'Book a car service appointment Friday 2 PM and stage a $125 hotel refund claim',
  'Block 2:00 PM - 3:30 PM for investor memo review and mark morning briefing done',
];

const VOICE_OPTIONS = ['Kore', 'Zephyr', 'Charon', 'Puck', 'Fenrir'] as const;

// Fixed automatic silence stop: stops ~1.2s after speaking ends, max 5.0s with no new info
const AFTER_SPEECH_SILENCE_MS = 1200;
const MAX_SILENCE_MS = 5000;

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Failed to read audio recording.'));
        return;
      }
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode audio recording.'));
    reader.readAsDataURL(blob);
  });
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function AegisAssistantDrawer({
  isOpen,
  autoStartVoice = false,
  onAutoStartConsumed,
  pendingWakeCommand = null,
  onWakeCommandConsumed,
  onClose,
  activeTab,
  autopilotLimit,
  executiveBriefing,
  actionQueue,
  mailTriage,
  smartDayPlan,
  vaultFields,
  onExecuteTools,
  wakeEnabled,
  wakeStatus,
  wakeLastHeard,
  onToggleWake,
  onVoiceStageChange,
}: AegisAssistantDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      text: 'I am Neptune. Say "Hey Neptune" (with Wake Mode on) or tap the microphone to speak any command. Recording stops automatically after you finish speaking (max 5 seconds), and I will reply in AI voice.',
      timestamp: 'Ready',
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [voiceStage, setVoiceStage] = useState<VoiceStage>('idle');
  const [voiceRepliesEnabled, setVoiceRepliesEnabled] = useState(true);
  const [selectedVoice, setSelectedVoice] =
    useState<(typeof VOICE_OPTIONS)[number]>('Kore');
  const [micBars, setMicBars] = useState<number[]>([18, 30, 42, 30, 18, 34, 22]);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [noInfoCountdown, setNoInfoCountdown] = useState(5);
  const [liveCaption, setLiveCaption] = useState('');
  const [playingMessageId, setPlayingMessageId] = useState<string | null>(null);
  const [voiceEngineLabel, setVoiceEngineLabel] = useState<
    'Gemini Voice' | 'Browser Voice'
  >('Gemini Voice');
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);

  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const meterAudioCtxRef = useRef<AudioContext | null>(null);
  const playbackAudioCtxRef = useRef<AudioContext | null>(null);
  const activeBufferSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const playbackAudioElRef = useRef<HTMLAudioElement | null>(null);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);
  const liveCaptionRef = useRef('');
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const watchdogTimerRef = useRef<number | null>(null);
  const isBusyRef = useRef(false);
  const hasSpokenRef = useRef(false);
  const speechRecActiveRef = useRef(false);
  const lastNewInfoAtRef = useRef<number>(0);
  const belowSilenceSinceRef = useRef<number | null>(null);
  const autoStoppingRef = useRef(false);
  const geminiTtsCooldownUntilRef = useRef<number>(0);

  useEffect(() => {
    isBusyRef.current = voiceStage !== 'idle';
    onVoiceStageChange?.(voiceStage);
  }, [voiceStage, onVoiceStageChange]);

  const ensurePlaybackUnlocked = useCallback(() => {
    try {
      if (!playbackAudioCtxRef.current) {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (Ctx) {
          playbackAudioCtxRef.current = new Ctx();
        }
      }
      if (
        playbackAudioCtxRef.current &&
        playbackAudioCtxRef.current.state === 'suspended'
      ) {
        void playbackAudioCtxRef.current.resume().catch(() => undefined);
      }
    } catch {
      // Fallback handled by HTMLAudioElement / speechSynthesis
    }
  }, []);

  const stopAudioPlayback = useCallback(() => {
    if (activeBufferSourceRef.current) {
      try {
        activeBufferSourceRef.current.stop();
      } catch {
        // Ignore already stopped
      }
      activeBufferSourceRef.current.disconnect();
      activeBufferSourceRef.current = null;
    }
    if (playbackAudioElRef.current) {
      playbackAudioElRef.current.pause();
      playbackAudioElRef.current.currentTime = 0;
      playbackAudioElRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingMessageId(null);
    setVoiceStage((prev) => (prev === 'speaking' ? 'idle' : prev));
  }, []);

  const cleanupRecordingResources = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (watchdogTimerRef.current !== null) {
      window.clearInterval(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // Ignore
      }
      speechRecRef.current = null;
    }
    if (meterAudioCtxRef.current) {
      void meterAudioCtxRef.current.close().catch(() => undefined);
      meterAudioCtxRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    hasSpokenRef.current = false;
    speechRecActiveRef.current = false;
    belowSilenceSinceRef.current = null;
    autoStoppingRef.current = false;
    setNoInfoCountdown(5);
    setMicBars([18, 30, 42, 30, 18, 34, 22]);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      cleanupRecordingResources();
      stopAudioPlayback();
      setVoiceStage('idle');
      setLiveCaption('');
      liveCaptionRef.current = '';
    }
  }, [isOpen, cleanupRecordingResources, stopAudioPlayback]);

  useEffect(() => {
    return () => {
      cleanupRecordingResources();
      stopAudioPlayback();
      if (playbackAudioCtxRef.current) {
        void playbackAudioCtxRef.current.close().catch(() => undefined);
      }
    };
  }, [cleanupRecordingResources, stopAudioPlayback]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, voiceStage, liveCaption]);

  const speakWithBrowserFallback = useCallback(
    (text: string, messageId: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        setVoiceStage('idle');
        setPlayingMessageId(null);
        return;
      }

      window.speechSynthesis.cancel();
      const cleaned = text.replace(/[*_`#>-]+/g, ' ').replace(/\s+/g, ' ').trim();
      const utterance = new SpeechSynthesisUtterance(cleaned);
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.startsWith('en') && v.localService) ??
        voices.find((v) => v.lang.startsWith('en'));
      if (preferred) utterance.voice = preferred;
      utterance.rate = 1.02;

      setVoiceEngineLabel('Browser Voice');
      setPlayingMessageId(messageId);
      setVoiceStage('speaking');

      utterance.onend = () => {
        setPlayingMessageId(null);
        setVoiceStage((prev) => (prev === 'speaking' ? 'idle' : prev));
      };
      utterance.onerror = () => {
        setPlayingMessageId(null);
        setVoiceStage((prev) => (prev === 'speaking' ? 'idle' : prev));
      };

      window.speechSynthesis.speak(utterance);
    },
    []
  );

  const playBase64Wav = useCallback(
    async (base64Audio: string, messageId: string, fallbackText: string) => {
      stopAudioPlayback();
      setVoiceEngineLabel('Gemini Voice');
      setPlayingMessageId(messageId);
      setVoiceStage('speaking');

      try {
        ensurePlaybackUnlocked();
        const ctx = playbackAudioCtxRef.current;
        if (ctx) {
          if (ctx.state === 'suspended') {
            await ctx.resume();
          }
          const arrayBuffer = base64ToArrayBuffer(base64Audio);
          const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
          const source = ctx.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(ctx.destination);
          activeBufferSourceRef.current = source;
          source.onended = () => {
            if (activeBufferSourceRef.current === source) {
              activeBufferSourceRef.current = null;
              setPlayingMessageId(null);
              setVoiceStage((prev) => (prev === 'speaking' ? 'idle' : prev));
            }
          };
          source.start(0);
          return;
        }
      } catch {
        // Fall through to HTMLAudioElement
      }

      try {
        const audio = new Audio(`data:audio/wav;base64,${base64Audio}`);
        playbackAudioElRef.current = audio;
        audio.onended = () => {
          setPlayingMessageId(null);
          setVoiceStage((prev) => (prev === 'speaking' ? 'idle' : prev));
          playbackAudioElRef.current = null;
        };
        audio.onerror = () => {
          speakWithBrowserFallback(fallbackText, messageId);
        };
        await audio.play();
      } catch {
        speakWithBrowserFallback(fallbackText, messageId);
      }
    },
    [ensurePlaybackUnlocked, speakWithBrowserFallback, stopAudioPlayback]
  );

  const synthesizeAndPlayVoice = useCallback(
    async (text: string, messageId: string) => {
      if (Date.now() < geminiTtsCooldownUntilRef.current) {
        speakWithBrowserFallback(text, messageId);
        return;
      }

      try {
        const speakRes = await fetch('/api/aegis/speak', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voiceName: selectedVoice }),
        });
        let speakData: { audioBase64?: unknown; code?: unknown; error?: unknown } = {};
        try {
          speakData = (await speakRes.json()) as {
            audioBase64?: unknown;
            code?: unknown;
            error?: unknown;
          };
        } catch {
          speakData = {};
        }

        if (
          speakRes.status === 429 ||
          speakData.code === 'TTS_QUOTA_EXCEEDED'
        ) {
          geminiTtsCooldownUntilRef.current = Date.now() + 15 * 60 * 1000;
          setTtsNotice(
            'Gemini voice daily quota reached â€” using Browser Voice. Add a billing-enabled key in Settings > Secrets for Gemini Voice.'
          );
          speakWithBrowserFallback(text, messageId);
          return;
        }

        if (!speakRes.ok || !speakData.audioBase64) {
          throw new Error(
            typeof speakData.error === 'string'
              ? speakData.error
              : 'Voice synthesis failed.'
          );
        }

        setTtsNotice(null);
        const audioBase64 = String(speakData.audioBase64);
        setMessages((prev) =>
          prev.map((m) => (m.id === messageId ? { ...m, audioBase64 } : m))
        );
        await playBase64Wav(audioBase64, messageId, text);
      } catch {
        speakWithBrowserFallback(text, messageId);
      }
    },
    [selectedVoice, playBase64Wav, speakWithBrowserFallback]
  );

  const executeCommandText = useCallback(
    async (textToSend: string, shouldSpeakReply: boolean) => {
      const trimmed = textToSend.trim();
      if (!trimmed) {
        setVoiceStage('idle');
        return;
      }

      ensurePlaybackUnlocked();

      const nowLabel = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: nowLabel,
      };

      setMessages((prev) => [...prev, userMsg]);
      setInputText('');
      setLiveCaption('');
      liveCaptionRef.current = '';
      setVoiceStage('executing');

      try {
        const workspaceSnapshot = {
          activeTab,
          autopilotLimit,
          executiveBriefing,
          actionQueue: actionQueue.map((a) => ({
            id: a.id,
            title: a.title,
            subAgent: a.subAgent,
            category: a.category,
            amount: a.amount,
            isRecovery: a.isRecovery ?? false,
            riskLevel: a.riskLevel,
            executionMode: a.executionMode,
            status: a.status,
            policyReason: a.policyReason,
            merchantOrRecipient: a.payload.merchantOrRecipient,
          })),
          mailTriage: mailTriage.map((m) => ({
            id: m.id,
            senderName: m.senderName,
            subject: m.subject,
            category: m.category,
            status: m.status,
            tierPolicy: m.tierPolicy,
            deadline: m.deadline,
            draftPreview: m.draftReply.slice(0, 220),
          })),
          smartDayPlan: smartDayPlan.map((s) => ({
            id: s.id,
            timeRange: s.timeRange,
            title: s.title,
            owner: s.owner,
            completed: s.completed,
          })),
          vaultFields: vaultFields.map((v) => ({
            id: v.id,
            label: v.label,
            category: v.category,
            value: v.isSensitivePii
              ? `â€¢â€¢â€¢â€¢ ${v.value.slice(-4)}`
              : v.value,
            isSensitivePii: v.isSensitivePii,
          })),
        };

        const historyPayload = messages
          .filter((m) => m.id !== 'welcome-msg' && !m.isError)
          .slice(-6)
          .map((m) => ({ role: m.role, text: m.text }));

        const response = await fetch('/api/aegis/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: trimmed,
            history: historyPayload,
            workspaceSnapshot,
          }),
        });

        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || 'Assistant request failed.');
        }

        const isOutOfDomain = Boolean(data.outOfDomain);
        const actions =
          !isOutOfDomain && Array.isArray(data.toolActions)
            ? (data.toolActions as ChatToolAction[])
            : [];
        const executedLabels = actions.length > 0 ? onExecuteTools(actions) : [];

        const replyText =
          typeof data.reply === 'string' && data.reply.trim()
            ? data.reply.trim()
            : 'Completed the requested actions across your workspace.';

        const assistantId = `a-${Date.now()}`;
        const assistantMsg: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          text: replyText,
          timestamp: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          }),
          executedLabels,
          outOfDomain: isOutOfDomain,
        };

        setMessages((prev) => [...prev, assistantMsg]);

        if (shouldSpeakReply) {
          await synthesizeAndPlayVoice(replyText, assistantId);
        } else {
          setVoiceStage('idle');
        }
      } catch (err: unknown) {
        const errMsg: ChatMessage = {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to reach Neptune assistant right now.',
          timestamp: nowLabel,
          isError: true,
        };
        setMessages((prev) => [...prev, errMsg]);
        setVoiceStage('idle');
      }
    },
    [
      ensurePlaybackUnlocked,
      activeTab,
      autopilotLimit,
      executiveBriefing,
      actionQueue,
      mailTriage,
      smartDayPlan,
      vaultFields,
      messages,
      onExecuteTools,
      synthesizeAndPlayVoice,
    ]
  );

  const stopVoiceRecording = useCallback(() => {
    ensurePlaybackUnlocked();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecordingResources();
      setVoiceStage('idle');
    }
  }, [cleanupRecordingResources, ensurePlaybackUnlocked]);

  const startVoiceRecording = useCallback(async () => {
    if (isBusyRef.current) return;
    ensurePlaybackUnlocked();
    stopAudioPlayback();
    setLiveCaption('');
    liveCaptionRef.current = '';
    hasSpokenRef.current = false;
    belowSilenceSinceRef.current = performance.now();
    autoStoppingRef.current = false;

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'Microphone recording is unavailable in this browser. Type your command below and Neptune will still execute it and reply in AI voice.',
          timestamp: 'Notice',
          isError: true,
        },
      ]);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
      ];
      const supportedMime =
        preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';

      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      const startedAt = performance.now();
      lastNewInfoAtRef.current = startedAt;
      hasSpokenRef.current = false;
      speechRecActiveRef.current = false;
      belowSilenceSinceRef.current = startedAt;
      autoStoppingRef.current = false;
      setRecordingSeconds(0);
      setNoInfoCountdown(5);
      setVoiceStage('recording');

      // Live Web Speech API caption preview
      try {
        const SpeechRecCtor =
          (
            window as unknown as {
              SpeechRecognition?: new () => SpeechRecognitionLike;
              webkitSpeechRecognition?: new () => SpeechRecognitionLike;
            }
          ).SpeechRecognition ||
          (
            window as unknown as {
              webkitSpeechRecognition?: new () => SpeechRecognitionLike;
            }
          ).webkitSpeechRecognition;

        if (SpeechRecCtor) {
          const rec = new SpeechRecCtor();
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = 'en-US';
          rec.onresult = (ev) => {
            let combined = '';
            for (let i = 0; i < ev.results.length; i++) {
              combined += ev.results[i][0].transcript + ' ';
            }
            const clean = combined.trim();
            if (clean && clean !== liveCaptionRef.current) {
              liveCaptionRef.current = clean;
              setLiveCaption(clean);
              hasSpokenRef.current = true;
              speechRecActiveRef.current = true;
              lastNewInfoAtRef.current = performance.now();
              belowSilenceSinceRef.current = null;
            }
          };
          rec.onerror = () => {
            speechRecActiveRef.current = false;
          };
          rec.start();
          speechRecRef.current = rec;
        }
      } catch {
        // Optional caption
      }

      // Live waveform visualizer & adaptive ambient noise calibration
      try {
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (Ctx) {
          const ctx = new Ctx();
          meterAudioCtxRef.current = ctx;
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          source.connect(analyser);
          const freqBins = new Uint8Array(analyser.frequencyBinCount);
          const timeData = new Uint8Array(analyser.fftSize);
          let ambientFloor = 8;
          let calibrationFrames = 0;

          const sampleLoop = () => {
            if (autoStoppingRef.current) return;

            analyser.getByteFrequencyData(freqBins);
            const nextBars: number[] = [];
            for (let b = 0; b < 7; b++) {
              const val = freqBins[b * 2 + 1] ?? 0;
              nextBars.push(
                Math.max(16, Math.min(100, Math.round((val / 150) * 100)))
              );
            }
            setMicBars(nextBars);

            analyser.getByteTimeDomainData(timeData);
            let sumSquares = 0;
            for (let i = 0; i < timeData.length; i++) {
              const centered = (timeData[i] - 128) / 128;
              sumSquares += centered * centered;
            }
            const rms = Math.sqrt(sumSquares / timeData.length);
            const level = Math.min(100, Math.round(rms * 320));

            // Calibrate ambient noise over first ~15 frames so room/fan hum is ignored
            if (calibrationFrames < 15) {
              ambientFloor =
                calibrationFrames === 0
                  ? level
                  : ambientFloor * 0.8 + level * 0.2;
              calibrationFrames++;
            } else if (level < ambientFloor + 6) {
              ambientFloor = ambientFloor * 0.96 + level * 0.04;
            }

            const adaptiveSpeechThreshold = Math.max(
              18,
              Math.min(50, Math.round(ambientFloor * 1.7 + 10))
            );
            const now = performance.now();

            if (level >= adaptiveSpeechThreshold) {
              // If Web Speech is not actively updating words, vocal energy counts as speech activity;
              // if Web Speech IS active, only actual new transcript words reset the 5s no-new-info timer.
              if (!speechRecActiveRef.current) {
                hasSpokenRef.current = true;
                lastNewInfoAtRef.current = now;
              }
              belowSilenceSinceRef.current = null;
            } else {
              if (belowSilenceSinceRef.current === null) {
                belowSilenceSinceRef.current = now;
              }
              const silentMs = now - belowSilenceSinceRef.current;
              if (
                hasSpokenRef.current &&
                silentMs >= AFTER_SPEECH_SILENCE_MS
              ) {
                autoStoppingRef.current = true;
                stopVoiceRecording();
                return;
              }
            }

            rafRef.current = requestAnimationFrame(sampleLoop);
          };

          rafRef.current = requestAnimationFrame(sampleLoop);
        }
      } catch {
        // Guaranteed by watchdog interval below
      }

      // Deterministic 200ms watchdog: ALWAYS stops after 5 seconds if no new information arrives
      watchdogTimerRef.current = window.setInterval(() => {
        if (autoStoppingRef.current) return;
        const elapsedNoInfo = performance.now() - lastNewInfoAtRef.current;
        const remainingSec = Math.max(
          0,
          Math.ceil((MAX_SILENCE_MS - elapsedNoInfo) / 1000)
        );
        setNoInfoCountdown(remainingSec);

        if (elapsedNoInfo >= MAX_SILENCE_MS) {
          autoStoppingRef.current = true;
          stopVoiceRecording();
        }
      }, 200);

      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        const mimeType = recorder.mimeType || 'audio/webm';
        const recordedBlob = new Blob(audioChunksRef.current, { type: mimeType });
        const capturedCaption = liveCaptionRef.current.trim();
        const userSpoke = hasSpokenRef.current || capturedCaption.length > 0;
        cleanupRecordingResources();

        if (!userSpoke) {
          setMessages((prev) => [
            ...prev,
            {
              id: `e-${Date.now()}`,
              role: 'assistant',
              text: 'Stopped listening after 5 seconds because no new speech information was received.',
              timestamp: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
              isError: true,
            },
          ]);
          setVoiceStage('idle');
          return;
        }

        // Fast-path: if live SpeechRecognition already captured a clear multi-word command, execute right away!
        const captionWords = capturedCaption.split(/\s+/).filter(Boolean);
        if (captionWords.length >= 2) {
          await executeCommandText(capturedCaption, voiceRepliesEnabled);
          return;
        }

        setVoiceStage('transcribing');
        try {
          let finalTranscript = '';

          if (recordedBlob.size >= 400) {
            const audioBase64 = await blobToBase64(recordedBlob);
            const transRes = await fetch('/api/aegis/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64, mimeType }),
            });
            const transData = await transRes.json();
            if (transRes.ok && transData.transcript) {
              finalTranscript = String(transData.transcript).trim();
            } else if (capturedCaption) {
              finalTranscript = capturedCaption;
            } else {
              throw new Error(
                transData.error || 'Could not detect clear speech in recording.'
              );
            }
          } else {
            finalTranscript = capturedCaption;
          }

          await executeCommandText(finalTranscript, voiceRepliesEnabled);
        } catch (err: unknown) {
          setMessages((prev) => [
            ...prev,
            {
              id: `e-${Date.now()}`,
              role: 'assistant',
              text:
                err instanceof Error
                  ? err.message
                  : 'Unable to transcribe audio command.',
              timestamp: new Date().toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              }),
              isError: true,
            },
          ]);
          setVoiceStage('idle');
        }
      };

      recorder.start(200);
    } catch {
      cleanupRecordingResources();
      setVoiceStage('idle');
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text: 'Microphone permission was denied or unavailable. Allow microphone access or type your task below.',
          timestamp: 'Notice',
          isError: true,
        },
      ]);
    }
  }, [
    ensurePlaybackUnlocked,
    cleanupRecordingResources,
    executeCommandText,
    stopAudioPlayback,
    stopVoiceRecording,
    voiceRepliesEnabled,
  ]);

  useEffect(() => {
    if (isOpen && pendingWakeCommand) {
      const cmd = pendingWakeCommand;
      onWakeCommandConsumed?.();
      void executeCommandText(cmd, voiceRepliesEnabled);
    } else if (isOpen && autoStartVoice) {
      onAutoStartConsumed?.();
      void startVoiceRecording();
    }
  }, [
    isOpen,
    pendingWakeCommand,
    onWakeCommandConsumed,
    autoStartVoice,
    onAutoStartConsumed,
    executeCommandText,
    startVoiceRecording,
    voiceRepliesEnabled,
  ]);

  if (!isOpen) return null;

  const isProcessing =
    voiceStage === 'transcribing' || voiceStage === 'executing';

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="aegis-chat-title"
    >
      <div className="w-full sm:max-w-md bg-white h-[100dvh] border-l border-slate-200 flex flex-col shadow-xl">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageSquare className="w-4 h-4 text-slate-900 shrink-0" />
            <div className="min-w-0">
              <h2
                id="aegis-chat-title"
                className="text-sm font-semibold text-slate-900 truncate"
              >
                Neptune Voice Assistant
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Full-site operator Â· View: {activeTab}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                ensurePlaybackUnlocked();
                if (voiceRepliesEnabled) {
                  stopAudioPlayback();
                }
                setVoiceRepliesEnabled((v) => !v);
              }}
              aria-label={
                voiceRepliesEnabled
                  ? 'Mute AI voice replies'
                  : 'Enable AI voice replies'
              }
              title={
                voiceRepliesEnabled
                  ? 'AI voice replies enabled'
                  : 'AI voice replies muted'
              }
              className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border text-xs font-medium px-2.5 transition-colors ${
                voiceRepliesEnabled
                  ? 'border-slate-300 text-slate-900 bg-slate-50 hover:bg-slate-100'
                  : 'border-slate-200 text-slate-500 bg-white hover:bg-slate-50'
              }`}
            >
              {voiceRepliesEnabled ? (
                <Volume2 className="w-4 h-4" />
              ) : (
                <VolumeX className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                stopAudioPlayback();
                setMessages([
                  {
                    id: 'welcome-msg',
                    role: 'assistant',
                    text: 'Conversation cleared. Say "Hey Neptune" or tap the microphone to speak a command.',
                    timestamp: 'Ready',
                  },
                ]);
              }}
              title="Clear conversation"
              aria-label="Clear conversation"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Neptune Assistant"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Voice Persona & Hey Neptune Wake Sub-bar */}
        <div className="px-4 sm:px-5 py-2 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <label htmlFor="aegis-voice-select" className="text-slate-500">
              Voice:
            </label>
            <select
              id="aegis-voice-select"
              value={selectedVoice}
              onChange={(e) =>
                setSelectedVoice(
                  e.target.value as (typeof VOICE_OPTIONS)[number]
                )
              }
              className="px-2 py-1 text-xs font-medium text-slate-800 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-slate-400"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleWake}
              className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                wakeEnabled
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
            >
              {wakeEnabled
                ? wakeStatus === 'denied'
                  ? 'Hey Neptune: Mic Denied'
                  : wakeStatus === 'unsupported'
                    ? 'Hey Neptune: Unsupported'
                    : wakeStatus === 'gemini-listening'
                      ? 'Hey Neptune: Audio Ready'
                      : 'Hey Neptune: Listening'
                : 'Hey Neptune: Off'}
            </button>

            {voiceStage === 'speaking' && (
              <button
                type="button"
                onClick={stopAudioPlayback}
                className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-800"
              >
                <Square className="w-3 h-3 fill-current" />
                <span>Stop ({voiceEngineLabel})</span>
              </button>
            )}
          </div>
        </div>

        {/* Gemini TTS Quota Notice */}
        {ttsNotice && (
          <div className="px-4 sm:px-5 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
            <span className="leading-snug">{ttsNotice}</span>
            <button
              type="button"
              onClick={() => {
                geminiTtsCooldownUntilRef.current = 0;
                setTtsNotice(null);
              }}
              className="shrink-0 px-2 py-1 rounded border border-amber-300 bg-white text-[11px] font-medium text-amber-900 hover:bg-amber-100 transition-colors"
            >
              Retry Gemini Voice
            </button>
          </div>
        )}

        {/* Live Wake Caption Feedback when Wake Mode is listening */}
        {wakeEnabled &&
          voiceStage === 'idle' &&
          (wakeStatus === 'listening' || wakeStatus === 'gemini-listening') && (
            <div className="px-4 sm:px-5 py-1.5 bg-emerald-50/70 border-b border-emerald-200/80 text-xs text-emerald-900 flex items-center justify-between gap-2">
              <span className="truncate">
                {wakeLastHeard
                  ? `Heard: "${wakeLastHeard}"`
                  : 'Say "Hey Neptune" followed by your command...'}
              </span>
            </div>
          )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              <div
                className={`max-w-[92%] rounded-lg px-3.5 py-2.5 text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white'
                    : msg.isError
                      ? 'bg-red-50 border border-red-200 text-red-800'
                      : msg.outOfDomain
                        ? 'bg-amber-50 border border-amber-300 text-amber-950'
                        : 'bg-slate-100 text-slate-900 border border-slate-200/80'
                }`}
              >
                {msg.isError && (
                  <div className="flex items-center gap-1.5 font-medium mb-1 text-xs">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>Assistant Notice</span>
                  </div>
                )}
                {msg.outOfDomain && (
                  <div className="flex items-center gap-1.5 font-semibold mb-1 text-xs text-amber-900">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    <span>Out-of-Domain Guard</span>
                  </div>
                )}
                <p className="whitespace-pre-wrap">{msg.text}</p>

                {msg.executedLabels && msg.executedLabels.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-slate-200 space-y-1">
                    {msg.executedLabels.map((label, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-1.5 text-xs text-emerald-700 font-medium"
                      >
                        <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                        <span>{label}</span>
                      </div>
                    ))}
                  </div>
                )}

                {msg.role === 'assistant' &&
                  !msg.isError &&
                  msg.id !== 'welcome-msg' && (
                    <div className="mt-2 pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                      {playingMessageId === msg.id ? (
                        <button
                          type="button"
                          onClick={stopAudioPlayback}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-800"
                        >
                          <Square className="w-3 h-3 fill-current" />
                          <span>Stop AI Voice</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            ensurePlaybackUnlocked();
                            if (msg.audioBase64) {
                              void playBase64Wav(
                                msg.audioBase64,
                                msg.id,
                                msg.text
                              );
                            } else {
                              void synthesizeAndPlayVoice(msg.text, msg.id);
                            }
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                        >
                          <Play className="w-3 h-3" />
                          <span>
                            {msg.audioBase64 ? 'Replay AI Voice' : 'Speak Reply'}
                          </span>
                        </button>
                      )}
                    </div>
                  )}
              </div>
              <span className="mt-1 text-[11px] font-mono tabular-nums text-slate-400">
                {msg.timestamp}
              </span>
            </div>
          ))}

          {voiceStage === 'transcribing' && (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Transcribing your voice command...</span>
            </div>
          )}

          {voiceStage === 'executing' && (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Executing task across your Neptune workspace...</span>
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Live Recording Panel */}
        {voiceStage === 'recording' && (
          <div className="px-4 sm:px-5 py-3.5 border-t border-red-200 bg-red-50 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="flex items-end gap-1 h-5 shrink-0"
                aria-hidden="true"
              >
                {micBars.map((bar, idx) => (
                  <span
                    key={idx}
                    className="w-1 bg-red-600 rounded-sm transition-transform duration-75 origin-bottom"
                    style={{
                      height: '20px',
                      transform: `scaleY(${Math.max(0.2, bar / 100)})`,
                    }}
                  />
                ))}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-red-900">
                  Listening...{' '}
                  <span className="font-mono tabular-nums">
                    {formatTimer(recordingSeconds)}
                  </span>{' '}
                  <span className="font-normal text-red-700 font-mono tabular-nums">
                    (auto-stop in {noInfoCountdown}s)
                  </span>
                </p>
                <p className="text-xs text-red-700 truncate">
                  {liveCaption ||
                    'Speak your task â€” stops automatically after 5s with no new info'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                autoStoppingRef.current = true;
                stopVoiceRecording();
              }}
              className="min-h-[44px] px-4 py-2 bg-red-700 text-white text-xs font-medium rounded-lg hover:bg-red-800 transition-colors inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Stop &amp; Run</span>
            </button>
          </div>
        )}

        {/* Quick Prompts */}
        {messages.length <= 2 && voiceStage === 'idle' && (
          <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50 space-y-2">
            <p className="text-[11px] font-medium text-slate-500">
              Suggested voice or text commands
            </p>
            <div className="flex flex-col gap-1.5">
              {SUGGESTED_COMMANDS.map((cmd, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={isProcessing}
                  onClick={() => {
                    ensurePlaybackUnlocked();
                    void executeCommandText(cmd, voiceRepliesEnabled);
                  }}
                  className="text-left px-3 py-2 text-xs text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 transition-colors"
                >
                  {cmd}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Responsive Input Bar: Microphone + Textarea + Send */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ensurePlaybackUnlocked();
            void executeCommandText(inputText, voiceRepliesEnabled);
          }}
          className="p-3 sm:p-4 border-t border-slate-200 bg-white flex items-end gap-2"
        >
          <button
            type="button"
            disabled={isProcessing}
            onClick={() => {
              if (voiceStage === 'recording') {
                autoStoppingRef.current = true;
                stopVoiceRecording();
              } else {
                void startVoiceRecording();
              }
            }}
            aria-label={
              voiceStage === 'recording'
                ? 'Stop recording and execute'
                : 'Start voice command'
            }
            className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg border transition-colors shrink-0 ${
              voiceStage === 'recording'
                ? 'bg-red-700 text-white border-red-700 hover:bg-red-800'
                : 'bg-slate-50 text-slate-900 border-slate-300 hover:bg-slate-100 disabled:opacity-50'
            }`}
          >
            {voiceStage === 'recording' ? (
              <Square className="w-4 h-4 fill-current" />
            ) : (
              <Mic className="w-4 h-4" />
            )}
          </button>

          <textarea
            rows={2}
            value={inputText}
            disabled={voiceStage === 'recording'}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                ensurePlaybackUnlocked();
                void executeCommandText(inputText, voiceRepliesEnabled);
              }
            }}
            placeholder={
              voiceStage === 'recording'
                ? 'Listening for voice command...'
                : 'Say "Hey Neptune", tap mic, or type...'
            }
            className="flex-1 min-w-0 px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900 resize-none disabled:opacity-60"
          />

          <button
            type="submit"
            disabled={
              isProcessing || voiceStage === 'recording' || !inputText.trim()
            }
            aria-label="Send command"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
