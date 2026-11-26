import { useRef, useState, type ChangeEvent } from 'react';
import {
  exportProgress,
  importProgress,
  loadProgress,
  resetProgress
} from '@/lib/progress';

/** Saves the progress as a file (on iPhone: Files, or share it). */
function downloadProgress() {
  const blob = new Blob([exportProgress()], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `shuu-progress-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function SettingsPage() {
  const [practised, setPractised] = useState(
    () => Object.keys(loadProgress()).length
  );
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

  async function onImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const count = importProgress(await file.text());
      setPractised(Object.keys(loadProgress()).length);
      setMessage(`Imported progress for ${count} cards.`);
    } catch {
      setMessage('That file isn’t a Shuu progress file.');
    }
  }

  return (
    <section className="mx-auto w-full max-w-xl px-5 py-10">
      <h1 className="text-3xl font-bold text-cedar-900">Settings</h1>

      <div className="mt-8 rounded-2xl border border-gray-200 bg-white px-5 py-5">
        <h2 className="text-lg font-semibold text-gray-900">Your progress</h2>
        <p className="mt-1 text-sm text-gray-600">
          {practised} words and verb forms practised. Progress is saved on this
          device only.
        </p>

        {practised > 0 &&
          (confirming ? (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="text-sm text-gray-700">
                Start over? This can’t be undone.
              </span>
              <button
                type="button"
                onClick={() => {
                  resetProgress();
                  setPractised(0);
                  setConfirming(false);
                }}
                className="rounded-full bg-lebanon-redDark px-4 py-2 text-sm font-semibold text-white"
              >
                Yes, reset
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="rounded-full px-4 py-2 text-sm font-semibold text-cedar-700 ring-1 ring-cedar-300"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="mt-4 rounded-full px-4 py-2 text-sm font-semibold text-lebanon-redDark ring-1 ring-lebanon-red/30 hover:bg-red-50"
            >
              Reset progress
            </button>
          ))}
      </div>

      <div className="mt-6 rounded-2xl border border-gray-200 bg-white px-5 py-5">
        <h2 className="text-lg font-semibold text-gray-900">
          Move your progress
        </h2>
        <p className="mt-1 text-sm text-gray-600">
          Save your progress as a file, then import it on another device or web
          address. Cards practised in both places keep the most recent result.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={downloadProgress}
            disabled={practised === 0}
            className="rounded-full bg-cedar-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40"
          >
            Export progress
          </button>
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className="rounded-full px-4 py-2 text-sm font-semibold text-cedar-700 ring-1 ring-cedar-300"
          >
            Import progress
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="application/json,.json"
            onChange={onImport}
            className="hidden"
          />
        </div>
        {message && <p className="mt-3 text-sm text-cedar-700">{message}</p>}
      </div>
    </section>
  );
}
