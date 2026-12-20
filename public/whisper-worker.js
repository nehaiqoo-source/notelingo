// Audio transcription worker: runs Whisper (multilingual, auto language detect) in the browser.
// Loaded from a CDN so the Next.js bundle stays small; the model is cached by the browser after first use.
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm';

env.allowLocalModels = false;
env.useBrowserCache = true;

let transcriberPromise = null;

function getTranscriber() {
  if (!transcriberPromise) {
    transcriberPromise = pipeline('automatic-speech-recognition', 'onnx-community/whisper-base', {
      dtype: 'q8',
      progress_callback: (data) => {
        self.postMessage({ type: 'progress', data });
      },
    });
  }
  return transcriberPromise;
}

self.onmessage = async (event) => {
  const msg = event.data || {};
  if (msg.type !== 'transcribe') return;
  try {
    self.postMessage({ type: 'status', status: 'loading' });
    const pipe = await getTranscriber();
    self.postMessage({ type: 'status', status: 'transcribing' });
    const result = await pipe(msg.audio, {
      task: 'transcribe',
      chunk_length_s: 30,
      stride_length_s: 5,
    });
    const text = (result && typeof result === 'object' ? result.text : '') || '';
    self.postMessage({ type: 'result', text: String(text).trim() });
  } catch (err) {
    self.postMessage({
      type: 'error',
      message: err && err.message ? err.message : String(err),
    });
  }
};
