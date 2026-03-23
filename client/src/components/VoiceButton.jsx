import { useState, useRef, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import './VoiceButton.css';

// Convert Float32 PCM to Int16 PCM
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

// Play raw PCM audio (Int16, 24kHz mono) from Gemini
async function playPcmAudio(base64Data, sampleRate = 24000) {
  const binary = atob(base64Data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);

  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) float32[i] = int16[i] / 32768;

  const ctx = new AudioContext({ sampleRate });
  const buffer = ctx.createBuffer(1, float32.length, sampleRate);
  buffer.copyToChannel(float32, 0);

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(ctx.destination);
  source.start();
}

export default function VoiceButton() {
  const { token } = useAuth();
  const [state, setState] = useState('idle'); // idle | connecting | listening | responding
  const [transcript, setTranscript] = useState('');
  const [reply, setReply] = useState('');

  const wsRef = useRef(null);
  const audioCtxRef = useRef(null);
  const processorRef = useRef(null);
  const streamRef = useRef(null);

  const stopRecording = useCallback(() => {
    processorRef.current?.disconnect();
    processorRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close();
    audioCtxRef.current = null;
  }, []);

  const stopSession = useCallback(() => {
    stopRecording();
    wsRef.current?.close();
    wsRef.current = null;
    setState('idle');
  }, [stopRecording]);

  const startRecording = useCallback(async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { sampleRate: 16000, channelCount: 1 } });
    streamRef.current = stream;

    audioCtxRef.current = new AudioContext({ sampleRate: 16000 });
    const source = audioCtxRef.current.createMediaStreamSource(stream);
    processorRef.current = audioCtxRef.current.createScriptProcessor(4096, 1, 1);

    processorRef.current.onaudioprocess = (e) => {
      if (wsRef.current?.readyState !== WebSocket.OPEN) return;
      const pcm = float32ToInt16(e.inputBuffer.getChannelData(0));
      wsRef.current.send(JSON.stringify({ type: 'audio', audio: arrayBufferToBase64(pcm.buffer) }));
    };

    source.connect(processorRef.current);
    processorRef.current.connect(audioCtxRef.current.destination);
    setState('listening');
  }, []);

  const start = useCallback(() => {
    if (state !== 'idle') { stopSession(); return; }

    setState('connecting');
    setTranscript('');
    setReply('');

    const wsUrl = `ws://localhost:8080/voice?token=${token}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);

      if (msg.type === 'status' && msg.message === 'connected') {
        startRecording();
      }

      if (msg.type === 'response') {
        const parts = msg.data?.serverContent?.modelTurn?.parts || [];
        for (const part of parts) {
          if (part.text) { setReply(part.text); setState('responding'); }
          if (part.inlineData?.mimeType?.startsWith('audio/pcm')) {
            playPcmAudio(part.inlineData.data);
          }
        }
        if (msg.data?.serverContent?.turnComplete) {
          stopRecording();
          setState('responding');
        }
      }

      if (msg.type === 'error') {
        console.error(msg.message);
        stopSession();
      }
    };

    ws.onerror = () => stopSession();
    ws.onclose = () => { stopRecording(); setState('idle'); };
  }, [state, token, startRecording, stopRecording, stopSession]);

  const label = { idle: 'Ask AI', connecting: 'Connecting...', listening: 'Listening...', responding: 'Done' }[state];

  return (
    <div className="voice-container">
      <button className={`voice-btn ${state}`} onClick={start} disabled={state === 'connecting'}>
        <span className="voice-icon">{state === 'listening' ? '🔴' : '🎙️'}</span>
        <span>{label}</span>
      </button>
      {state === 'listening' && (
        <p className="voice-hint">Ask: "Should I buy AirPods for $150?"</p>
      )}
      {reply && (
        <div className="voice-reply">
          <p className="voice-reply-label">FinVoice says:</p>
          <p>{reply}</p>
          <button className="btn-ghost" style={{ fontSize: '0.8rem', marginTop: '0.5rem' }} onClick={() => setReply('')}>Dismiss</button>
        </div>
      )}
    </div>
  );
}
