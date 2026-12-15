import { useCallback, useEffect, useRef, useState } from "react";
import type { LanguagePref } from "../types";

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

export function useVoiceInput(
  language: LanguagePref,
  onTranscript: (text: string, isFinal: boolean) => void
) {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const isSupported =
    typeof window !== "undefined" &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already ended
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(() => {
    setError(null);
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError("Speech recognition is not supported in this browser. Try Chrome or Edge.");
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = language === "Hindi" ? "hi-IN" : "en-IN";

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let combined = "";
        let hasFinal = false;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          combined += event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            hasFinal = true;
          }
        }
        onTranscriptRef.current(combined.trim(), hasFinal);
      };

      recognition.onerror = (event: { error: string }) => {
        if (event.error === "not-allowed") {
          setError("Microphone permission denied. Please allow microphone access.");
        } else if (event.error === "no-speech") {
          setError("No speech detected. Please speak clearly and try again.");
        } else {
          setError(`Voice input error: ${event.error}`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsListening(true);
    } catch {
      setError("Unable to start microphone recognition.");
      setIsListening(false);
    }
  }, [language]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // cleanup
      }
    };
  }, []);

  return {
    isSupported,
    isListening,
    error,
    clearError: () => setError(null),
    startListening,
    stopListening,
  };
}
