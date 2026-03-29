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
  const [state, setState] = useState('idle'); // idle | connecting | listening | processing | responding
  const [messages, setMessages] = useState([]); // [{ role, text }]
  const [error, setError] = useState('');

  const wsRef = useRef(null);
  const audioCtxRef = useRef(null);
  const processorRef = useRef(null);
  const streamRef = useRef(null);
  const playbackCtxRef = useRef(null);
  const playbackQueueRef = useRef([]);
  const isPlayingRef = useRef(false);
  const currentAiTextRef = useRef('');

  // Sequential audio playback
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
    stopMic();
    wsRef.current?.close();
    wsRef.current = null;
    playbackQueueRef.current = [];
    isPlayingRef.current = false;
    setState('idle');
  }, [stopMic]);

  // Start the whole session
  const startSession = useCallback(() => {
    setState('connecting');
    setMessages([]);
    setError('');
    currentAiTextRef.current = '';

    const ws = new WebSocket(`ws://localhost:8080/voice?token=${token}`);
    wsRef.current = ws;

    ws.onmessage = async (event) => {
      const msg = JSON.parse(event.data);

      if (msg.type === 'status' && msg.message === 'connected') {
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
          if (last?.role === 'ai') {
            return [...prev.slice(0, -1), { role: 'ai', text: currentAiTextRef.current }];
          }
          return [...prev, { role: 'ai', text: currentAiTextRef.current }];
        });
      }

      if (msg.type === 'turn_complete') {
        // AI finished — save transcript and restart mic for next question
        currentAiTextRef.current = '';
        playbackQueueRef.current = [];
        isPlayingRef.current = false;
        await startMic();
        setState('listening');
      }

      if (msg.type === 'error') {
        setError(msg.message || 'Connection failed');
        endSession();
      }
    };

    ws.onerror = () => { setError('WebSocket connection failed'); endSession(); };
    ws.onclose = (e) => {
      stopMic();
      setState('idle');
      if (e.code !== 1000 && e.code !== 1001) setError(`Disconnected (${e.code})`);
    };
  }, [token, startMic, stopMic, enqueueAudio, endSession]);

  // User clicks "Done Speaking" → flush VAD and wait for AI
  const doneSpeaking = useCallback(() => {
    stopMic();
    setState('processing');
    wsRef.current?.send(JSON.stringify({ type: 'audioStreamEnd' }));
  }, [stopMic]);

  const isActive = state !== 'idle';

  return (
    <div className="voice-container">
      <div className="voice-controls">
        {!isActive && (
          <button className="voice-btn idle" onClick={startSession}>
            🎙️ Ask AI
          </button>
        )}
        {state === 'connecting' && (
          <button className="voice-btn connecting" disabled>Connecting...</button>
        )}
        {state === 'listening' && (
          <button className="voice-btn listening" onClick={doneSpeaking}>
            🔴 Done Speaking
          </button>
        )}
        {(state === 'processing' || state === 'responding') && (
          <button className="voice-btn responding" disabled>
            {state === 'processing' ? '💭 Thinking...' : '🔊 Speaking...'}
          </button>
        )}
        {isActive && (
          <button className="btn-ghost" style={{ fontSize: '0.8rem' }} onClick={endSession}>
            End conversation
          </button>
        )}
      </div>

      {state === 'listening' && (
        <p className="voice-hint">Listening — ask your question, then click "Done Speaking"</p>
      )}

      {error && <p className="voice-hint" style={{ color: 'var(--danger)' }}>{error}</p>}

      {messages.length > 0 && (
        <div className="voice-reply">
          {messages.map((m, i) => (
            <div key={i} className={`voice-message voice-message-${m.role}`}>
              <span className="voice-message-label">{m.role === 'ai' ? 'FinVoice' : 'You'}</span>
              <p>{m.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
