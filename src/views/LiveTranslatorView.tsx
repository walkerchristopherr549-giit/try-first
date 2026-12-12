import React, { useEffect, useRef, useState } from 'react';
import { Copy, Download, Languages, Mic, MicOff, Volume2, WifiOff } from 'lucide-react';
import { TRANSLATION_LANGUAGES } from '../data/languages';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface CaptionEntry {
  id: string;
  kind: 'input' | 'output';
  text: string;
}

const SAMPLE_WORKSHOP_PHRASES = [
  'Never pay an upfront Mobile Money fee before checking the official employer website.',
  'Always preview similarly named documents before pressing Submit on the class portal.',
  'Double-check the registered SIM owner name and UGX fee before confirming a transfer.',
];

function pcmFloat32ToBase64(float32: Float32Array): string {
  const pcm16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const clamped = Math.max(-1, Math.min(1, float32[i]));
    pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
  }
  const bytes = new Uint8Array(pcm16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToFloat3224k(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const pcm16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(pcm16.length);
  for (let i = 0; i < pcm16.length; i++) {
    float32[i] = pcm16[i] / 0x8000;
  }
  return float32;
}

export const LiveTranslatorView: React.FC = () => {
  const isOnline = useOnlineStatus();
  const [targetLang, setTargetLang] = useState('lg');
  const [langFilter, setLangFilter] = useState('');
  const [voiceMode, setVoiceMode] = useState<'mirror' | 'Zephyr' | 'Kore' | 'Puck'>('mirror');
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [captions, setCaptions] = useState<CaptionEntry[]>([]);
  const [micLevelPct, setMicLevelPct] = useState(0);
  const [copiedMsg, setCopiedMsg] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const captionsBoxRef = useRef<HTMLDivElement | null>(null);

  const filteredLanguages = TRANSLATION_LANGUAGES.filter(
    (l) =>
      l.name.toLowerCase().includes(langFilter.toLowerCase()) ||
      l.region.toLowerCase().includes(langFilter.toLowerCase()) ||
      l.code.toLowerCase().includes(langFilter.toLowerCase())
  );

  const selectedLangObj =
    TRANSLATION_LANGUAGES.find((l) => l.code === targetLang) ?? TRANSLATION_LANGUAGES[0];

  const stopSession = () => {
    try {
      processorRef.current?.disconnect();
    } catch {
      // ignore
    }
    processorRef.current = null;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (inputCtxRef.current) {
      void inputCtxRef.current.close();
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      void outputCtxRef.current.close();
      outputCtxRef.current = null;
    }

    if (wsRef.current) {
      if (wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }

    nextPlayTimeRef.current = 0;
    setMicLevelPct(0);
    setStatus((prev) => (prev === 'error' ? 'error' : 'idle'));
  };

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, []);

  useEffect(() => {
    if (captionsBoxRef.current) {
      captionsBoxRef.current.scrollTop = captionsBoxRef.current.scrollHeight;
    }
  }, [captions]);

  const schedulePlaybackChunk = (base64Audio: string) => {
    const ctx = outputCtxRef.current;
    if (!ctx) return;
    const samples = base64ToFloat3224k(base64Audio);
    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);

    const now = ctx.currentTime;
    if (nextPlayTimeRef.current < now) {
      nextPlayTimeRef.current = now + 0.02;
    }
    src.start(nextPlayTimeRef.current);
    nextPlayTimeRef.current += buffer.duration;
  };

  const appendCaption = (kind: 'input' | 'output', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setCaptions((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.kind === kind) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text} ${clean}`.trim() },
        ];
      }
      return [...prev, { id: `${Date.now()}_${Math.random()}`, kind, text: clean }];
    });
  };

  const startSession = async () => {
    setErrorMsg(null);
    if (!isOnline) {
      setStatus('error');
      setErrorMsg('Live speech translation requires an active internet connection.');
      return;
    }

    setStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextPlayTimeRef.current = outputCtx.currentTime;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const voiceParam = voiceMode === 'mirror' ? '' : `&voice=${encodeURIComponent(voiceMode)}`;
      const ws = new WebSocket(
        `${protocol}//${window.location.host}/api/live-translate?targetLang=${encodeURIComponent(targetLang)}${voiceParam}`
      );
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus('live');
        const source = inputCtx.createMediaStreamSource(stream);
        const processor = inputCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (event) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const channel = event.inputBuffer.getChannelData(0);
          let sum = 0;
          for (let i = 0; i < channel.length; i++) {
            sum += channel[i] * channel[i];
          }
          const rms = Math.sqrt(sum / channel.length);
          setMicLevelPct(Math.min(100, Math.round(rms * 420)));

          const base64 = pcmFloat32ToBase64(channel);
          ws.send(JSON.stringify({ audio: base64 }));
        };

        source.connect(processor);
        processor.connect(inputCtx.destination);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            inputTranscript?: string;
            outputTranscript?: string;
            audio?: string;
            error?: string;
            interrupted?: boolean;
          };

          if (msg.error) {
            setErrorMsg(msg.error);
            setStatus('error');
            stopSession();
            return;
          }
          if (msg.inputTranscript) {
            appendCaption('input', msg.inputTranscript);
          }
          if (msg.outputTranscript) {
            appendCaption('output', msg.outputTranscript);
          }
          if (msg.audio) {
            schedulePlaybackChunk(msg.audio);
          }
          if (msg.interrupted && outputCtxRef.current) {
            nextPlayTimeRef.current = outputCtxRef.current.currentTime;
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onerror = () => {
        setErrorMsg('Live translation socket connection failed. Check connection and retry.');
        setStatus('error');
        stopSession();
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          stopSession();
        }
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microphone access is needed for live conversation translation.';
      setErrorMsg(msg);
      setStatus('error');
      stopSession();
    }
  };

  const formatTranscript = () =>
    captions
      .map((c) => `[${c.kind === 'input' ? 'Heard' : selectedLangObj.name}] ${c.text}`)
      .join('\n');

  const handleCopyTranscript = async () => {
    if (captions.length === 0) return;
    await navigator.clipboard.writeText(formatTranscript());
    setCopiedMsg(true);
    setTimeout(() => setCopiedMsg(false), 1800);
  };

  const handleDownloadTranscript = () => {
    if (captions.length === 0) return;
    const blob = new Blob([formatTranscript()], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tryfirst-live-captions-${targetLang}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 lg:px-8 pt-6 lg:pt-10 space-y-6">
      <section className="bg-white rounded-3xl border border-[#DCE4F2] p-6 lg:p-8 space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#00687C]">
          <Languages className="w-4 h-4" aria-hidden="true" />
          <span>Real-Time Spoken Conversation Translator · {TRANSLATION_LANGUAGES.length} Languages</span>
        </div>

        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0D1B3E]">
          Live Voice Translation &amp; Captions
        </h1>

        <p className="text-sm text-[#42527A] max-w-2xl leading-relaxed">
          Speak naturally in your language and hear natural translated audio with live captions in {TRANSLATION_LANGUAGES.length} supported languages—built for multilingual workshops, peer study groups, and field testing.
        </p>

        {!isOnline && (
          <div className="rounded-xl bg-[#FDECF4] border border-[#E61E78]/40 p-3.5 text-xs font-semibold text-[#9E0B4E] flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Offline right now — all six TryFirst practice missions still work offline, while live audio translation resumes when connected.</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div>
            <label htmlFor="lang-search" className="block text-xs font-semibold text-[#0D1B3E] mb-1">
              Filter Languages ({TRANSLATION_LANGUAGES.length} available)
            </label>
            <input
              id="lang-search"
              type="search"
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value)}
              placeholder="Search Luganda, Swahili, French, Arabic..."
              disabled={status === 'live' || status === 'connecting'}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] text-sm text-[#0D1B3E]"
            />
          </div>

          <div>
            <label htmlFor="target-lang-select" className="block text-xs font-semibold text-[#0D1B3E] mb-1">
              Translate Spoken Audio Into
            </label>
            <select
              id="target-lang-select"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              disabled={status === 'live' || status === 'connecting'}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE4F2] bg-[#F6F8FC] text-sm text-[#0D1B3E]"
            >
              {filteredLanguages.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name} ({lang.region})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#DCE4F2]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#42527A]">Voice output:</span>
            {(['mirror', 'Zephyr', 'Kore', 'Puck'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                disabled={status === 'live' || status === 'connecting'}
                onClick={() => setVoiceMode(mode)}
                className={`min-h-[38px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                  voiceMode === mode
                    ? 'bg-[#1652F0] text-white border-[#1652F0]'
                    : 'bg-[#F6F8FC] text-[#0D1B3E] border-[#DCE4F2]'
                }`}
              >
                {mode === 'mirror' ? 'Mirror Speaker' : mode}
              </button>
            ))}
          </div>

          {status === 'live' || status === 'connecting' ? (
            <button
              type="button"
              onClick={stopSession}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-2.5 rounded-xl bg-[#E61E78] hover:bg-[#C31663] text-white text-sm font-bold cursor-pointer"
            >
              <MicOff className="w-4 h-4" aria-hidden="true" />
              {status === 'connecting' ? 'Cancel Connection' : 'Stop Live Translation'}
            </button>
          ) : (
            <button
              type="button"
              onClick={startSession}
              disabled={!isOnline}
              className="inline-flex items-center justify-center gap-2 min-h-[48px] px-6 py-2.5 rounded-xl bg-[#1652F0] hover:bg-[#0F3EC2] text-white text-sm font-bold cursor-pointer disabled:opacity-50"
            >
              <Mic className="w-4 h-4" aria-hidden="true" />
              Start Conversation in {selectedLangObj.name}
            </button>
          )}
        </div>

        {/* Live Microphone Input Level Meter */}
        {status === 'live' && (
          <div className="rounded-xl bg-[#F6F8FC] border border-[#DCE4F2] p-3 space-y-1.5 text-xs">
            <div className="flex justify-between font-semibold text-[#00687C]">
              <span>Microphone input active (16 kHz PCM)</span>
              <span className="font-mono-tabular">{micLevelPct}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-[#DCE4F2] overflow-hidden">
              <div
                className="h-full bg-[#00A8C6] transition-all"
                style={{ width: `${micLevelPct}%` }}
              />
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-[#FDECF4] border border-[#E61E78]/40 p-3.5 text-xs font-semibold text-[#9E0B4E]"
          >
            {errorMsg}
          </div>
        )}
      </section>

      {/* Live Captions & Audio Feed */}
      <section
        aria-label="Live conversation captions"
        className="bg-white rounded-3xl border border-[#DCE4F2] p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-[#1652F0]" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-[#0D1B3E]">
              Live Captions ({selectedLangObj.name})
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-[#00687C]">
              State: {status === 'live' ? 'Listening & Translating' : status === 'connecting' ? 'Connecting...' : 'Ready'}
            </span>
            {captions.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={handleCopyTranscript}
                  className="inline-flex items-center gap-1 font-semibold text-[#1652F0] hover:underline cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  {copiedMsg ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTranscript}
                  className="inline-flex items-center gap-1 font-semibold text-[#00687C] hover:underline cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Save .txt
                </button>
                <button
                  type="button"
                  onClick={() => setCaptions([])}
                  className="font-semibold text-[#42527A] hover:text-[#0D1B3E] cursor-pointer"
                >
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {captions.length === 0 ? (
          <div className="rounded-2xl bg-[#F6F8FC] border border-[#DCE4F2] p-5 space-y-3 text-xs text-[#42527A]">
            <p className="text-sm text-[#0D1B3E]">
              Tap <strong>Start Conversation</strong>, allow microphone access, and speak naturally. Both what was heard and the translated audio captions appear here in real time.
            </p>
            <div className="pt-2 border-t border-[#DCE4F2] space-y-1.5">
              <p className="font-bold text-[#0D1B3E]">Suggested Workshop Phrases to Read Aloud:</p>
              <ul className="list-disc list-inside space-y-1">
                {SAMPLE_WORKSHOP_PHRASES.map((phrase) => (
                  <li key={phrase}>{phrase}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : (
          <div ref={captionsBoxRef} className="space-y-3 max-h-[380px] overflow-y-auto pr-1" aria-live="polite">
            {captions.map((c) => (
              <div
                key={c.id}
                className={`rounded-2xl p-4 border text-sm ${
                  c.kind === 'input'
                    ? 'bg-[#F6F8FC] border-[#DCE4F2] text-[#0D1B3E]'
                    : 'bg-[#E6F9FC] border-[#B5EEF7] text-[#0D1B3E]'
                }`}
              >
                <p className="text-[11px] font-bold text-[#42527A] mb-1">
                  {c.kind === 'input' ? 'Heard (Original)' : `Translated (${selectedLangObj.name})`}
                </p>
                <p className="leading-relaxed">{c.text}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
