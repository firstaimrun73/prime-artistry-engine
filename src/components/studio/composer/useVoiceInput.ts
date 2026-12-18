import { useCallback, useEffect, useRef, useState } from "react";

type SpeechResultEvent = {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }>;
  resultIndex: number;
};
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechResultEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionCtor = new () => Recognition;

function getCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

/**
 * Real browser speech-to-text (Web Speech API). Final transcripts are handed
 * to `onTranscript`; the caller decides how to append them to the prompt.
 * If you already have a working voice hook in the repo, use that instead and
 * just pass `listening` + `toggle` to PromptBar.
 */
export function useVoiceInput(opts: {
  onTranscript: (text: string) => void;
  onError?: (message: string) => void;
}) {
  const { onTranscript, onError } = opts;
  const recRef = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const supported = !!getCtor();

  const stop = useCallback(() => {
    recRef.current?.stop();
  }, []);

  const toggle = useCallback(() => {
    if (recRef.current && listening) {
      stop();
      return;
    }
    const Ctor = getCtor();
    if (!Ctor) {
      onError?.("Voice input isn't supported in this browser.");
      return;
    }
    const rec = new Ctor();
    rec.lang = navigator.language || "en-US";
    rec.continuous = false;
    rec.interimResults = false;
    rec.onresult = (e) => {
      let text = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) text += r[0].transcript;
      }
      text = text.trim();
      if (text) onTranscript(text);
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        onError?.("Microphone permission is blocked.");
      } else if (e.error !== "no-speech" && e.error !== "aborted") {
        onError?.("Voice input failed. Try again.");
      }
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setListening(false);
      recRef.current = null;
    }
  }, [listening, onError, onTranscript, stop]);

  useEffect(() => () => recRef.current?.abort(), []);

  return { supported, listening, toggle };
}