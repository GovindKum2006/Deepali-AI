import { useCallback, useEffect, useState } from "react";
import type { LanguagePref } from "../types";

function cleanTextForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " Code snippet omitted. ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[#>*_~|]/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function useSpeechSynthesis() {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const isSupported =
    typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

  const stop = useCallback(() => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, [isSupported]);

  const speak = useCallback(
    (rawText: string, messageId: string, language: LanguagePref = "auto") => {
      if (!isSupported) return;
      const clean = cleanTextForSpeech(rawText);
      if (!clean) return;

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(clean);

      const hasDevanagari = /[\u0900-\u097F]/.test(clean);
      const targetLang = hasDevanagari || language === "Hindi" ? "hi-IN" : "en-IN";
      utterance.lang = targetLang;
      utterance.rate = 1.02;
      utterance.pitch = 1.03;

      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.toLowerCase())) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.slice(0, 2)));
      if (preferred) {
        utterance.voice = preferred;
      }

      utterance.onend = () => setSpeakingId(null);
      utterance.onerror = () => setSpeakingId(null);

      setSpeakingId(messageId);
      window.speechSynthesis.speak(utterance);
    },
    [isSupported]
  );

  useEffect(() => {
    return () => {
      if (isSupported) {
        window.speechSynthesis.cancel();
      }
    };
  }, [isSupported]);

  return { isSupported, speakingId, speak, stop };
}
