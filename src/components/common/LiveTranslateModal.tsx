import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  LIVE_TRANSLATE_LANGUAGES,
  buildLiveTranslateWsUrl,
  computeRmsLevel,
  decodeBase64ToFloat32Pcm,
  encodePcm16ToBase64,
  float32ToInt16Pcm,
  parseLiveTranslateServerEvent,
} from '../../lib/live-translate-audio';

interface TranscriptTurn {
  id: string;
  sourceText: string;
  translatedText: string;
  timestamp: string;
}

interface LiveTranslateModalProps {
  open: boolean;
  onClose: () => void;
  lang: string;
}

type SessionPhase = 'idle' | 'connecting' | 'live' | 'error';

export const LiveTranslateModal: React.FC<LiveTranslateModalProps> = ({
  open,
  onClose,
  lang,
}) => {
  const isVi = lang === 'vi';
  const [targetLang, setTargetLang] = useState<string>(() => (lang === 'vi' ? 'en' : 'vi'));
  const [phase, setPhase] = useState<SessionPhase>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState<number>(0);
  const [isSpeakingOutput, setIsSpeakingOutput] = useState<boolean>(false);
  const [serverAvailable, setServerAvailable] = useState<boolean | null>(null);

  const [liveInputText, setLiveInputText] = useState<string>('');
  const [liveOutputText, setLiveOutputText] = useState<string>('');
  const [turns, setTurns] = useState<TranscriptTurn[]>([]);

  // Mutable refs used inside ScriptProcessor / WebSocket callbacks (never stale closures)
  const wsRef = useRef<WebSocket | null>(null);
  const isStreamingRef = useRef<boolean>(false);
  const captureCtxRef = useRef<AudioContext | null>(null);
  const playbackCtxRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const liveInputRef = useRef<string>('');
  const liveOutputRef = useRef<string>('');
  const levelFrameCounterRef = useRef<number>(0);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  // Check backend availability when modal opens
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch('/api/live-translate/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { available?: boolean } | null) => {
        if (!cancelled) {
          setServerAvailable(Boolean(data?.available));
        }
      })
      .catch(() => {
        if (!cancelled) setServerAvailable(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  // Auto-scroll transcript list as new translations stream in
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns.length, liveInputText, liveOutputText]);

  const stopQueuedPlayback = useCallback(() => {
    for (const source of activeSourcesRef.current) {
      try {
        source.stop();
        source.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    setIsSpeakingOutput(false);
  }, []);

  const schedulePcmAudioChunk = useCallback((base64Pcm: string) => {
    const ctx = playbackCtxRef.current;
    if (!ctx || ctx.state === 'closed') return;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const floats = decodeBase64ToFloat32Pcm(base64Pcm);
    if (floats.length === 0) return;

    const buffer = ctx.createBuffer(1, floats.length, 24000);
    buffer.copyToChannel(floats, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.02, nextStartTimeRef.current);
    nextStartTimeRef.current = startAt + buffer.duration;

    activeSourcesRef.current.add(source);
    setIsSpeakingOutput(true);
    source.onended = () => {
      activeSourcesRef.current.delete(source);
      if (activeSourcesRef.current.size === 0) {
        setIsSpeakingOutput(false);
      }
    };
    source.start(startAt);
  }, []);

  const commitActiveTurn = useCallback(() => {
    const src = liveInputRef.current.trim();
    const out = liveOutputRef.current.trim();
    if (!src && !out) return;
    const nowLabel = new Date().toLocaleTimeString(isVi ? 'vi-VN' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
    setTurns((prev) => [
      ...prev.slice(-39),
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        sourceText: src,
        translatedText: out,
        timestamp: nowLabel,
      },
    ]);
    liveInputRef.current = '';
    liveOutputRef.current = '';
    setLiveInputText('');
    setLiveOutputText('');
  }, [isVi]);

  const stopSession = useCallback(
    (preserveError = false) => {
      isStreamingRef.current = false;
      setMicLevel(0);
      stopQueuedPlayback();

      if (processorRef.current) {
        try {
          processorRef.current.onaudioprocess = null;
          processorRef.current.disconnect();
        } catch {
          // Ignore disconnect errors
        }
        processorRef.current = null;
      }

      if (mediaStreamRef.current) {
        for (const track of mediaStreamRef.current.getTracks()) {
          track.stop();
        }
        mediaStreamRef.current = null;
      }

      if (captureCtxRef.current) {
        void captureCtxRef.current.close().catch(() => undefined);
        captureCtxRef.current = null;
      }

      if (playbackCtxRef.current) {
        void playbackCtxRef.current.close().catch(() => undefined);
        playbackCtxRef.current = null;
      }

      if (wsRef.current) {
        const ws = wsRef.current;
        wsRef.current = null;
        try {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'audio_end' }));
            ws.close(1000, 'User ended session');
          } else if (ws.readyState === WebSocket.CONNECTING) {
            ws.close();
          }
        } catch {
          // Ignore socket teardown errors
        }
      }

      commitActiveTurn();
      if (!preserveError) {
        setPhase('idle');
      }
    },
    [commitActiveTurn, stopQueuedPlayback]
  );

  // Stop streaming automatically if modal closes or unmounts
  useEffect(() => {
    if (!open) {
      stopSession(false);
      setErrorMessage(null);
    }
    return () => {
      stopSession(false);
    };
  }, [open, stopSession]);

  // Escape key closes modal cleanly
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSession(false);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, stopSession]);

  const startSession = useCallback(async () => {
    if (phase === 'connecting' || phase === 'live') return;
    setErrorMessage(null);
    setPhase('connecting');

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorMessage(
        isVi
          ? 'Trình duyệt hiện tại không hỗ trợ thu âm trực tiếp từ micro.'
          : 'This browser does not support live microphone capture.'
      );
      setPhase('error');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          sampleRate: 16000,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const captureCtx = new AudioContext({ sampleRate: 16000 });
      const playbackCtx = new AudioContext({ sampleRate: 24000 });
      captureCtxRef.current = captureCtx;
      playbackCtxRef.current = playbackCtx;
      nextStartTimeRef.current = 0;

      if (captureCtx.state === 'suspended') {
        await captureCtx.resume();
      }
      if (playbackCtx.state === 'suspended') {
        await playbackCtx.resume();
      }

      const wsUrl = buildLiveTranslateWsUrl(window.location, targetLang);
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        if (typeof event.data !== 'string') return;
        const parsed = parseLiveTranslateServerEvent(event.data);
        if (!parsed) return;

        switch (parsed.type) {
          case 'ready': {
            isStreamingRef.current = true;
            setPhase('live');

            const source = captureCtx.createMediaStreamSource(stream);
            const processor = captureCtx.createScriptProcessor(4096, 1, 1);
            const silentGain = captureCtx.createGain();
            silentGain.gain.value = 0;

            processor.onaudioprocess = (audioEvent) => {
              const socket = wsRef.current;
              if (!isStreamingRef.current || !socket || socket.readyState !== WebSocket.OPEN) {
                return;
              }
              const channelData = audioEvent.inputBuffer.getChannelData(0);
              const pcm16 = float32ToInt16Pcm(channelData);
              const base64 = encodePcm16ToBase64(pcm16);
              socket.send(JSON.stringify({ type: 'audio', data: base64 }));

              levelFrameCounterRef.current += 1;
              if (levelFrameCounterRef.current % 2 === 0) {
                setMicLevel(computeRmsLevel(channelData));
              }
            };

            source.connect(processor);
            processor.connect(silentGain);
            silentGain.connect(captureCtx.destination);
            processorRef.current = processor;
            break;
          }
          case 'audio':
            schedulePcmAudioChunk(parsed.data);
            break;
          case 'input_transcript':
            liveInputRef.current = `${liveInputRef.current}${parsed.text}`;
            setLiveInputText(liveInputRef.current);
            break;
          case 'output_transcript':
            liveOutputRef.current = `${liveOutputRef.current}${parsed.text}`;
            setLiveOutputText(liveOutputRef.current);
            break;
          case 'interrupted':
            stopQueuedPlayback();
            commitActiveTurn();
            break;
          case 'turn_complete':
            commitActiveTurn();
            break;
          case 'error':
            setErrorMessage(parsed.message);
            setPhase('error');
            stopSession(true);
            break;
          case 'closed':
            if (isStreamingRef.current) {
              stopSession(false);
            }
            break;
        }
      };

      ws.onerror = () => {
        setErrorMessage(
          isVi
            ? 'Không thể kết nối máy chủ phiên dịch trực tiếp. Vui lòng thử lại.'
            : 'Unable to connect to the live translation server. Please try again.'
        );
        setPhase('error');
        stopSession(true);
      };

      ws.onclose = () => {
        if (isStreamingRef.current) {
          stopSession(false);
        }
      };
    } catch (err) {
      const denied =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');
      setErrorMessage(
        denied
          ? isVi
            ? 'Quyền truy cập micro bị từ chối. Vui lòng cho phép micro trong trình duyệt để sử dụng phiên dịch trực tiếp.'
            : 'Microphone permission was denied. Please allow microphone access to start live translation.'
          : isVi
            ? 'Không thể mở micro. Vui lòng kiểm tra thiết bị âm thanh của bạn.'
            : 'Unable to access microphone. Please check your audio device.'
      );
      setPhase('error');
      stopSession(true);
    }
  }, [commitActiveTurn, isVi, phase, schedulePcmAudioChunk, stopQueuedPlayback, stopSession, targetLang]);

  if (!open) return null;

  const selectedLanguageOption = LIVE_TRANSLATE_LANGUAGES.find((l) => l.code === targetLang);
  const isLive = phase === 'live';
  const isConnecting = phase === 'connecting';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="live-translate-title"
      data-testid="live-translate-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopSession(false);
          onClose();
        }
      }}
    >
      <div
        className="w-full max-w-xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        style={{
          backgroundColor: 'var(--v-bg-primary)',
          borderColor: 'var(--v-border)',
          color: 'var(--v-text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 border-b flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--v-accent-soft)',
                color: 'var(--v-accent)',
              }}
            >
              <Languages className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="live-translate-title"
                className="font-editorial text-lg font-semibold leading-tight truncate"
              >
                {isVi ? 'Phiên Dịch Giọng Nói Trực Tiếp' : 'Real-Time Speech Translation'}
              </h2>
              <p className="text-xs truncate" style={{ color: 'var(--v-text-muted)' }}>
                {isVi
                  ? 'Nói bằng bất kỳ ngôn ngữ nào — nghe bản dịch giọng nói tức thì'
                  : 'Speak naturally in any language — hear instant translated audio'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSession(false);
              onClose();
            }}
            aria-label={isVi ? 'Đóng cửa sổ phiên dịch' : 'Close live translation'}
            data-testid="live-translate-close-btn"
            className="p-2 rounded-lg hover:opacity-75 shrink-0 min-w-[40px] min-h-[40px] flex items-center justify-center"
            style={{ color: 'var(--v-text-muted)' }}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Language & Mic Control Bar */}
          <div
            className="rounded-xl border p-4 space-y-4"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label
                  htmlFor="live-translate-target-lang"
                  className="block text-xs font-semibold mb-1.5"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {isVi ? 'Dịch sang ngôn ngữ' : 'Translate into'}
                </label>
                <select
                  id="live-translate-target-lang"
                  data-testid="live-translate-lang-select"
                  value={targetLang}
                  disabled={isLive || isConnecting}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg border text-sm font-medium min-h-[44px] disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--v-bg-primary)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  {LIVE_TRANSLATE_LANGUAGES.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {isVi ? `${opt.labelVi} (${opt.nativeName})` : `${opt.labelEn} (${opt.nativeName})`}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                data-testid="live-translate-toggle-btn"
                disabled={isConnecting || serverAvailable === false}
                onClick={() => {
                  if (isLive) {
                    stopSession(false);
                  } else {
                    void startSession();
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold min-h-[44px] transition-opacity hover:opacity-90 disabled:opacity-50"
                style={{
                  backgroundColor: isLive ? 'var(--v-rubric)' : 'var(--v-accent)',
                  color: '#ffffff',
                }}
              >
                {isConnecting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{isVi ? 'Đang kết nối...' : 'Connecting...'}</span>
                  </>
                ) : isLive ? (
                  <>
                    <MicOff className="w-4 h-4" aria-hidden="true" />
                    <span>{isVi ? 'Dừng phiên dịch' : 'Stop Translating'}</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    <span>{isVi ? 'Bắt đầu nói' : 'Start Speaking'}</span>
                  </>
                )}
              </button>
            </div>

            {/* Live Audio Meter & Output Indicator */}
            <div className="flex items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-2.5 flex-1 min-w-0">
                <span
                  className={`w-2.5 h-2.5 rounded-full shrink-0 ${isLive ? 'animate-pulse' : ''}`}
                  style={{
                    backgroundColor: isLive ? '#16a34a' : 'var(--v-border)',
                  }}
                  aria-hidden="true"
                />
                <span className="text-xs font-medium truncate" style={{ color: 'var(--v-text-muted)' }}>
                  {isLive
                    ? isVi
                      ? `Đang nghe micro → dịch sang ${selectedLanguageOption?.labelVi ?? targetLang}`
                      : `Listening → translating to ${selectedLanguageOption?.labelEn ?? targetLang}`
                    : isVi
                      ? 'Sẵn sàng thu âm từ micro'
                      : 'Ready to listen'}
                </span>
              </div>

              {isSpeakingOutput && (
                <span
                  className="inline-flex items-center gap-1.5 text-xs font-semibold shrink-0"
                  style={{ color: 'var(--v-accent)' }}
                >
                  <Volume2 className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
                  <span>{isVi ? 'Đang phát bản dịch' : 'Speaking'}</span>
                </span>
              )}
            </div>

            {isLive && (
              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--v-border)' }}
                aria-hidden="true"
              >
                <div
                  className="h-full rounded-full transition-all duration-75"
                  style={{
                    width: `${Math.max(6, Math.round(micLevel * 100))}%`,
                    backgroundColor: 'var(--v-accent)',
                  }}
                />
              </div>
            )}
          </div>

          {serverAvailable === false && !errorMessage && (
            <div
              role="alert"
              className="rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 text-xs"
              style={{
                borderColor: 'var(--v-rubric)',
                backgroundColor: 'var(--v-bg-elevated)',
              }}
            >
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--v-rubric)' }}
                aria-hidden="true"
              />
              <span>
                {isVi
                  ? 'Dịch vụ phiên dịch trực tiếp hiện chưa sẵn sàng trên máy chủ.'
                  : 'The live translation service is not configured on this server.'}
              </span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              data-testid="live-translate-error"
              className="rounded-xl border px-3.5 py-2.5 flex items-start gap-2.5 text-xs"
              style={{
                borderColor: 'var(--v-rubric)',
                backgroundColor: 'var(--v-bg-elevated)',
              }}
            >
              <AlertCircle
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--v-rubric)' }}
                aria-hidden="true"
              />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Transcript Stream */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h3
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-text-muted)' }}
              >
                {isVi ? 'Bản ghi phiên dịch trực tiếp' : 'Live Transcript'}
              </h3>
              {(turns.length > 0 || liveInputText || liveOutputText) && (
                <button
                  type="button"
                  onClick={() => {
                    setTurns([]);
                    liveInputRef.current = '';
                    liveOutputRef.current = '';
                    setLiveInputText('');
                    setLiveOutputText('');
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium hover:opacity-75"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isVi ? 'Xóa bản ghi' : 'Clear'}</span>
                </button>
              )}
            </div>

            <div
              data-testid="live-translate-transcript"
              className="rounded-xl border p-3.5 min-h-[180px] max-h-[280px] overflow-y-auto space-y-3"
              style={{
                backgroundColor: 'var(--v-bg-elevated)',
                borderColor: 'var(--v-border)',
              }}
            >
              {turns.length === 0 && !liveInputText && !liveOutputText ? (
                <p
                  className="text-sm text-center py-10 italic"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {isVi
                    ? 'Nhấn “Bắt đầu nói” và nói vào micro. Bản ghi gốc và bản dịch song song sẽ hiển thị tại đây.'
                    : 'Press “Start Speaking” and speak into your microphone. Original and translated transcripts will appear here.'}
                </p>
              ) : (
                <>
                  {turns.map((turn) => (
                    <div
                      key={turn.id}
                      className="rounded-lg border p-3 space-y-1.5"
                      style={{
                        backgroundColor: 'var(--v-bg-primary)',
                        borderColor: 'var(--v-border)',
                      }}
                    >
                      {turn.sourceText && (
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                          {turn.sourceText}
                        </p>
                      )}
                      {turn.translatedText && (
                        <p className="text-sm font-medium leading-relaxed">
                          {turn.translatedText}
                        </p>
                      )}
                      <p className="text-[10px] text-right" style={{ color: 'var(--v-text-muted)' }}>
                        {turn.timestamp}
                      </p>
                    </div>
                  ))}

                  {(liveInputText || liveOutputText) && (
                    <div
                      className="rounded-lg border p-3 space-y-1.5"
                      style={{
                        backgroundColor: 'var(--v-bg-primary)',
                        borderColor: 'var(--v-accent)',
                      }}
                    >
                      {liveInputText && (
                        <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                          {liveInputText}
                        </p>
                      )}
                      {liveOutputText && (
                        <p className="text-sm font-medium leading-relaxed">
                          {liveOutputText}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
              <div ref={transcriptEndRef} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
