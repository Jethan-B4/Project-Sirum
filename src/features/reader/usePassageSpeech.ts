import * as Speech from 'expo-speech';
import { useEffect, useRef, useState } from 'react';
import { useChrome } from '@/components/chrome/app-bar';

export function usePassageSpeech(text: string) {
  const { toast } = useChrome();
  const session = useRef<object | null>(null);
  const [spokenText, setSpokenText] = useState<string | null>(null);
  useEffect(() => () => {
    if (session.current) {
      session.current = null;
      setSpokenText(null);
      void Speech.stop().catch(() => {});
    }
  }, [text]);

  async function toggle() {
    if (session.current) {
      session.current = null;
      setSpokenText(null);
      await Speech.stop().catch(() => toast('Speech could not be stopped'));
      return;
    }
    const current = {};
    session.current = current;
    setSpokenText(text);
    const limit = Math.min(Speech.maxSpeechInputLength || 1000, 1000);
    function finish() {
      if (session.current === current) {
        session.current = null;
        setSpokenText(null);
      }
    }
    function speakFrom(start: number) {
      if (session.current !== current) return;
      if (start >= text.length) { finish(); return; }
      let end = Math.min(start + limit, text.length);
      if (end < text.length) {
        const space = text.lastIndexOf(' ', end - 1);
        if (space > start) end = space + 1;
        else if (text.codePointAt(end - 1)! > 0xffff) end--;
      }
      try {
        Speech.speak(text.slice(start, end), { onDone: () => speakFrom(end), onStopped: finish,
          onError: () => { if (session.current === current) { finish(); toast('Speech is unavailable'); } } });
      } catch { finish(); toast('Speech is unavailable'); }
    }
    speakFrom(0);
  }
  return { speaking: spokenText === text, toggle };
}
