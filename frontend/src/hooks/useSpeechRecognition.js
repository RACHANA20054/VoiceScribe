import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * React wrapper around the browser's Web Speech API (SpeechRecognition).
 *
 * Why this approach: it is free, needs no API key, streams interim results while the
 * user is still speaking (true real-time feedback) and supports en-IN and hi-IN.
 * Trade-off: Chrome/Edge/Safari only, and audio is processed by the browser vendor's
 * speech service (so it needs an internet connection).
 */
const SpeechRecognitionImpl =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : undefined;

const ERROR_MESSAGES = {
  'not-allowed': 'Microphone permission was denied. Allow microphone access in your browser settings and try again.',
  'service-not-allowed': 'Speech recognition is blocked for this site. Check your browser permissions.',
  'audio-capture': 'No microphone was found. Connect a microphone and try again.',
  network: 'Network error while contacting the speech service. Check your internet connection.',
  'language-not-supported': 'This language is not supported by your browser.',
};

/** Errors after which restarting automatically would only loop. */
const FATAL_ERRORS = new Set(['not-allowed', 'service-not-allowed', 'audio-capture', 'network', 'language-not-supported']);

/** If the browser ends the session this many times within a second, give up. */
const MAX_RAPID_RESTARTS = 3;

/**
 * Status values:
 *  idle       - not recording
 *  starting   - start() called, waiting for the browser (e.g. permission prompt)
 *  listening  - microphone is live
 *  processing - stop() called, the engine is delivering its last result
 *  error      - stopped because of an error
 *
 * @param {string} lang BCP-47 code such as "en-IN" or "hi-IN"
 */
export default function useSpeechRecognition(lang) {
  const [status, setStatus] = useState('idle');
  const [finalText, setFinalText] = useState('');
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState(null);
  const [elapsed, setElapsed] = useState(0);

  // Refs hold values that event callbacks need to read without going stale.
  const recognitionRef = useRef(null);
  const wantListeningRef = useRef(false);
  const finalRef = useRef('');
  const interimRef = useRef('');
  const errorRef = useRef(null);
  const accumulatedMsRef = useRef(0);
  const startedAtRef = useRef(0);
  const timerRef = useRef(null);
  const lastSessionStartRef = useRef(0);
  const rapidRestartsRef = useRef(0);

  const supported = Boolean(SpeechRecognitionImpl);

  /* ---------------- recording timer ---------------- */
  const startTimer = useCallback(() => {
    if (startedAtRef.current) return; // already running (e.g. auto-restart)
    startedAtRef.current = Date.now();
    timerRef.current = setInterval(() => {
      setElapsed(Math.floor((accumulatedMsRef.current + Date.now() - startedAtRef.current) / 1000));
    }, 500);
  }, []);

  const pauseTimer = useCallback(() => {
    if (!startedAtRef.current) return;
    accumulatedMsRef.current += Date.now() - startedAtRef.current;
    startedAtRef.current = 0;
    clearInterval(timerRef.current);
    setElapsed(Math.round(accumulatedMsRef.current / 1000));
  }, []);

  /* ---------------- text helpers ---------------- */
  const appendFinal = useCallback((chunk) => {
    if (!chunk) return;
    finalRef.current = `${finalRef.current} ${chunk}`.trim();
    setFinalText(finalRef.current);
  }, []);

  const clearInterim = useCallback(() => {
    interimRef.current = '';
    setInterimText('');
  }, []);

  /** Words the engine had not yet finalised when the session ended are kept, not lost. */
  const commitInterim = useCallback(() => {
    if (interimRef.current.trim()) appendFinal(interimRef.current.trim());
    clearInterim();
  }, [appendFinal, clearInterim]);

  const failWith = useCallback((message) => {
    errorRef.current = message;
    setError(message);
  }, []);

  /* ---------------- public controls ---------------- */
  const start = useCallback(() => {
    if (!SpeechRecognitionImpl || wantListeningRef.current) return;

    errorRef.current = null;
    setError(null);
    rapidRestartsRef.current = 0;
    wantListeningRef.current = true;
    setStatus('starting');

    const recognition = new SpeechRecognitionImpl();
    recognition.lang = lang;
    recognition.continuous = true; // keep listening across pauses
    recognition.interimResults = true; // stream partial text while the user speaks
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      lastSessionStartRef.current = Date.now();
      setStatus('listening');
      startTimer();
    };

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const transcript = result[0].transcript;
        if (result.isFinal) {
          appendFinal(transcript.trim());
        } else {
          interim += transcript;
        }
      }
      interimRef.current = interim;
      setInterimText(interim);
    };

    recognition.onerror = (event) => {
      // "no-speech" (silence) and "aborted" (we called abort) are normal, not failures.
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      failWith(ERROR_MESSAGES[event.error] || `Speech recognition error: ${event.error}`);
      if (FATAL_ERRORS.has(event.error)) wantListeningRef.current = false;
    };

    recognition.onend = () => {
      commitInterim();
      pauseTimer();

      // Browsers end continuous sessions after a stretch of silence. If the user has not
      // pressed Stop, quietly start a new session so recording feels uninterrupted.
      if (wantListeningRef.current) {
        const sinceStart = Date.now() - lastSessionStartRef.current;
        rapidRestartsRef.current = sinceStart < 1000 ? rapidRestartsRef.current + 1 : 0;

        if (rapidRestartsRef.current > MAX_RAPID_RESTARTS) {
          wantListeningRef.current = false;
          failWith('The speech service keeps disconnecting. Please try again in a moment.');
        } else {
          try {
            recognition.start();
            return;
          } catch {
            wantListeningRef.current = false;
          }
        }
      }
      setStatus(errorRef.current ? 'error' : 'idle');
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      wantListeningRef.current = false;
      failWith('Could not start recording. Please try again.');
      setStatus('error');
    }
  }, [lang, appendFinal, commitInterim, failWith, pauseTimer, startTimer]);

  const stop = useCallback(() => {
    if (!recognitionRef.current) return;
    wantListeningRef.current = false;
    setStatus('processing');
    recognitionRef.current.stop(); // onend fires once the final result has been delivered
  }, []);

  /** Clears the transcript and timer (only meaningful while not recording). */
  const reset = useCallback(() => {
    finalRef.current = '';
    setFinalText('');
    clearInterim();
    accumulatedMsRef.current = 0;
    setElapsed(0);
    errorRef.current = null;
    setError(null);
    setStatus('idle');
  }, [clearInterim]);

  /** Lets the user edit the transcript by hand once recording has stopped. */
  const setText = useCallback((value) => {
    finalRef.current = value;
    setFinalText(value);
  }, []);

  /* ---------------- cleanup ---------------- */
  useEffect(
    () => () => {
      wantListeningRef.current = false;
      clearInterval(timerRef.current);
      recognitionRef.current?.abort();
    },
    []
  );

  return {
    supported,
    status,
    isRecording: status === 'listening' || status === 'starting',
    finalText,
    interimText,
    error,
    elapsed,
    start,
    stop,
    reset,
    setText,
  };
}
