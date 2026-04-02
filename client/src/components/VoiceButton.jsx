import { useState, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import './VoiceButton.css';

function float32ToInt16(buffer) {
  const out = new Int16Array(buffer.length);
  for (let i = 0; i < buffer.length; i++) {
    const s = Math.max(-1, Math.min(1, buffer[i]));
    out[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return out;
}

function arrayBufferToBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export default function VoiceButton() {
  const { token } = useAuth();
  const [state, setState] = useState('idle');
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');

  const wsRef = useRef(null);
  const audioCtxRef = useRef(null);
  const processorRef = useRef(null);
  const streamRef = useRef(null);
  const playbackCtxRef = useRef(null);
  const playbackQueueRef = useRef([]);
  const isPlayingRef = useRef(false);
  const currentAiTextRef = useRef('');
  const retryCountRef = useRef(0);
  const retryTimerRef = useRef(null);
  const isReconnectingRef = useRef(false);

  const playNextChunk = useCallback(() => {
    if (playbackQueueRef.current.length === 0) { isPlayingRef.current = false; return; }
    isPlayingRef.current = true;
    if (!playbackCtxRef.current || playbackCtxRef.current.state === 'closed')
      playbackCtxRef.current = new AudioContext({ sampleRate: 24000 });
    const ctx = playbackCtxRef.current;
    const float32 = playbackQueueRef.current.shift();
    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(float32, 0);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(ctx.destination);
    src.onended = playNextChunk;
    src.start();
  }, []);

  const enqueueAudio = useCallback((base64Data) => {
    const binary = atob(base64Data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const int16 = new Int16Array(bytes.buffer);
    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768;
    playbackQueueRef.current.push(float32);
    if (!isPlayingRef.current) playNextChunk();
  }, [playNextChunk]);

  const stopMic = useCallback(() => {
    processorRef.current?.disconnect();
    processorRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close();
    audioCtxRef.current = null;
  }, []);

  const startMic = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000, channelCount: 1 } });
    streamRef.current = stream;
    audioCtxRef.current = new AudioContext({ sampleRate: 16000 });
    const source = audioCtxRef.current.createMediaStreamSource(stream);
    processorRef.current = audioCtxRef.current.createScriptProcessor(4096, 1, 1);
    processorRef.current.onaudioprocess = (e) => {
      if (wsRef.current?.readyState !== WebSocket.OPEN) return;
      const pcm = float32ToInt16(e.inputBuffer.getChannelData(0));
      wsRef.current.send(JSON.stringify({ type: 'audio', data: arrayBufferToBase64(pcm.buffer) }));
    };
    source.connect(processorRef.current);
    processorRef.current.connect(audioCtxRef.current.destination);
  }, []);

  const endSession = useCallback(() => {
    clearTimeout(retryTimerRef.current);
    isReconnectingRef.current = false;
    retryCountRef.current = 0;
    stopMic();
    wsRef.current?.close(1000);
    wsRef.current = null;
    playbackQueueRef.current = [];
    isPlayingRef.current = false;
    setState('idle');
  }, [stopMic]);

  const connectWebSocket = useCallback((preserveMessages) => {
    setState('connecting');
    setError('');
    currentAiTextRef.current = '';
    if (!preserveMessages) setMessages([]);

    const ws = new WebSocket(`ws://localhost:8080/voice?token=${token}`);
    wsRef.current = ws;

    ws.onmessage = async (event) => {
      const msg = JSON.parse(event.data);

      if (msg.type === 'status' && msg.message === 'connected') {
        retryCountRef.current = 0;
        isReconnectingRef.current = false;
        await startMic();
        setState('listening');
      }
      if (msg.type === 'audio') {
        setState('responding');
        enqueueAudio(msg.data);
      }
      if (msg.type === 'transcript') {
        currentAiTextRef.current += msg.text;
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === 'ai') return [...prev.slice(0, -1), { role: 'ai', text: currentAiTextRef.current }];
          return [...prev, { role: 'ai', text: currentAiTextRef.current }];
        });
      }
      if (msg.type === 'turn_complete') {
        currentAiTextRef.current = '';
        playbackQueueRef.current = [];
        isPlayingRef.current = false;
        setState('idle_connected');
      }
      if (msg.type === 'error') {
        setError(msg.message || 'Connection failed');
        endSession();
      }
    };

    ws.onerror = () => {
      // Let onclose handle retry logic
    };

    ws.onclose = (e) => {
      stopMic();
      const isClean = e.code === 1000 || e.code === 1001;
      if (isClean || isReconnectingRef.current) return;

      const MAX_RETRIES = 3;
      if (retryCountRef.current < MAX_RETRIES) {
        isReconnectingRef.current = true;
        retryCountRef.current += 1;
        const attempt = retryCountRef.current;
        const delay = Math.pow(2, attempt - 1) * 1000; // 1s, 2s, 4s
        setState('reconnecting');
        setError(`Connection lost. Reconnecting... (${attempt}/${MAX_RETRIES})`);
        retryTimerRef.current = setTimeout(() => {
          isReconnectingRef.current = false;
          connectWebSocket(true);
        }, delay);
      } else {
        retryCountRef.current = 0;
        isReconnectingRef.current = false;
        setState('idle');
        setError('Connection lost. Please try again.');
      }
    };
  }, [token, startMic, stopMic, enqueueAudio, endSession]);

  const startSession = useCallback(() => {
    retryCountRef.current = 0;
    isReconnectingRef.current = false;
    connectWebSocket(false);
  }, [connectWebSocket]);

  const doneSpeaking = useCallback(() => {
    stopMic();
    setState('processing');
    wsRef.current?.send(JSON.stringify({ type: 'audioStreamEnd' }));
  }, [stopMic]);

  const stateLabel = {
    idle: 'Tap to ask FinVoice',
    idle_connected: 'Tap to speak',
    connecting: 'Connecting...',
    reconnecting: 'Reconnecting...',
    listening: 'Listening...',
    processing: 'Thinking...',
    responding: 'Speaking...',
  }[state];

  const handleOrbClick = () => {
    if (state === 'idle') return startSession();
    if (state === 'idle_connected') { startMic().then(() => setState('listening')); return; }
    if (state === 'listening') return doneSpeaking();
  };

  return (
    <div className={`orb-section${messages.length > 0 ? ' has-messages' : ''}`}>
      <div className="orb-wrapper">
        <div className={`orb-ring orb-ring-1 ${state}`} />
        <div className={`orb-ring orb-ring-2 ${state}`} />

        <button
          className={`orb-btn ${state}`}
          onClick={handleOrbClick}
          disabled={state === 'connecting' || state === 'reconnecting' || state === 'processing' || state === 'responding'}
        >
          <div className="orb-inner">
            {state === 'listening'    && <span className="orb-icon">🎙</span>}
            {state === 'responding'   && <span className="orb-icon">🔊</span>}
            {state === 'processing'   && <span className="orb-icon">💭</span>}
            {state === 'idle'         && <span className="orb-icon">✦</span>}
            {state === 'idle_connected' && <span className="orb-icon">✦</span>}
            {state === 'connecting'   && <span className="orb-icon">◌</span>}
            {state === 'reconnecting' && <span className="orb-icon">↻</span>}
          </div>
        </button>
      </div>

      <p className="orb-label">{stateLabel}</p>
      {state === 'listening'      && <p className="orb-hint">Click orb when done speaking</p>}
      {state === 'idle_connected' && <p className="orb-hint">FinVoice is ready for your next question</p>}

      {state !== 'idle' && state !== 'connecting' && state !== 'reconnecting' && (
        <button className="orb-end-btn" onClick={endSession}>End conversation</button>
      )}

      {error && <p className="orb-error">{error}</p>}

      {messages.length > 0 && (
        <div className="orb-chat">
          {messages.map((m, i) => (
            <div key={i} className={`orb-msg orb-msg-${m.role}`}>
              <span className="orb-msg-label">{m.role === 'ai' ? 'FinVoice' : 'You'}</span>
              <p>{m.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
