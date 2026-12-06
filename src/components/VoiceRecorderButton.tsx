import { useEffect, useRef, useState } from 'react';
import { Mic, Play, Square, Trash2, Upload } from 'lucide-react';
import { readAudioFileAsDataUrl } from '../utils/imageCompress';

interface VoiceRecorderButtonProps {
  value?: string;
  language: 'en' | 'bn';
  onChange: (dataUrl: string | undefined) => void;
  onError?: (message: string) => void;
}

export function VoiceRecorderButton({
  value,
  language,
  onChange,
  onError,
}: VoiceRecorderButtonProps) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [playingPreview, setPlayingPreview] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const isBn = language === 'bn';

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      audioRef.current?.pause();
    };
  }, []);

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onError?.(
        isBn
          ? 'এই ব্রাউজারে মাইক্রোফোন রেকর্ডিং সাপোর্ট নেই—চাইলে অডিও ফাইল আপলোড করতে পারেন।'
          : 'Microphone recording is unavailable in this browser. You can upload a short audio clip instead.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const chunks: Blob[] = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 2_000_000) {
          onError?.(
            isBn
              ? 'ভয়েস নোটটি ২ এমবি-র বেশি হয়ে গেছে। অনুগ্রহ করে ৩০ সেকেন্ডের মধ্যে রাখুন।'
              : 'Voice clip is too large (over 2 MB). Keep recordings under ~30 seconds.'
          );
          return;
        }
        const reader = new FileReader();
        reader.onload = () => {
          if (typeof reader.result === 'string') {
            onChange(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      setSeconds(0);
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setSeconds((prev) => {
          if (prev >= 30) {
            recorder.stop();
            setRecording(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      onError?.(
        isBn
          ? 'মাইক্রোফোন পারমিশন পাওয়া যায়নি। ব্রাউজার সেটিংস থেকে অনুমতি দিন অথবা অডিও ফাইল আপলোড করুন।'
          : 'Microphone permission was denied. Allow mic access or upload an audio clip.'
      );
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const togglePreview = async () => {
    if (!value) return;
    if (playingPreview && audioRef.current) {
      audioRef.current.pause();
      setPlayingPreview(false);
      return;
    }
    const audio = new Audio(value);
    audioRef.current = audio;
    audio.onended = () => setPlayingPreview(false);
    await audio.play().catch(() => {});
    setPlayingPreview(true);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readAudioFileAsDataUrl(file);
      onChange(dataUrl);
    } catch (err: unknown) {
      onError?.(err instanceof Error ? err.message : 'Failed to load audio.');
    } finally {
      e.target.value = '';
    }
  };

  if (value) {
    return (
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => void togglePreview()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#e8cfd6] text-xs font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer"
        >
          {playingPreview ? (
            <Square className="w-3 h-3 text-[#be185d] fill-current" />
          ) : (
            <Play className="w-3 h-3 text-[#be185d] fill-current" />
          )}
          {playingPreview
            ? isBn
              ? 'থামান'
              : 'Stop'
            : isBn
              ? 'ভয়েস নোট শুনুন'
              : 'Play Voice Note'}
        </button>

        <button
          type="button"
          onClick={() => {
            audioRef.current?.pause();
            setPlayingPreview(false);
            onChange(undefined);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-rose-700 hover:bg-rose-50 cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          {isBn ? 'মুছুন' : 'Remove'}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 pt-1">
      {!recording ? (
        <button
          type="button"
          onClick={() => void startRecording()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#e8cfd6] text-xs font-medium text-[#2b1d22] hover:bg-[#fdf2f5] cursor-pointer"
        >
          <Mic className="w-3.5 h-3.5 text-[#be185d]" />
          {isBn ? 'ভয়েস রেকর্ড করুন' : 'Record Voice Note'}
        </button>
      ) : (
        <button
          type="button"
          onClick={stopRecording}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#be185d] text-white text-xs font-medium cursor-pointer"
        >
          <Square className="w-3 h-3 fill-current" />
          {isBn ? `থামান (${seconds}সে)` : `Stop (${seconds}s)`}
        </button>
      )}

      {!recording && (
        <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#e8cfd6] text-xs font-medium text-[#6b4d57] hover:text-[#2b1d22] cursor-pointer">
          <Upload className="w-3.5 h-3.5" />
          {isBn ? 'অডিও আপলোড' : 'Upload Audio'}
          <input
            type="file"
            accept="audio/*"
            onChange={(e) => void handleFileUpload(e)}
            className="sr-only"
          />
        </label>
      )}
    </div>
  );
}
