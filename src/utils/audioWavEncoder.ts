/**
 * Encodes a recorded audio Blob into 16 kHz mono 16-bit PCM WAV Base64
 * for dedicated Odia ASR providers (BHASHINI / Google Cloud STT).
 * Falls back to original Blob Base64 if AudioContext decoding is unavailable.
 */
export async function encodeAudioBlobForAsr(blob: Blob): Promise<{
  audioBase64: string;
  mimeType: string;
}> {
  const fallbackRead = () =>
    new Promise<{ audioBase64: string; mimeType: string }>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('audio_read'));
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const comma = dataUrl.indexOf(',');
        if (comma < 0) reject(new Error('audio_read'));
        else {
          resolve({
            audioBase64: dataUrl.slice(comma + 1),
            mimeType: blob.type.split(';')[0] || 'audio/webm',
          });
        }
      };
      reader.readAsDataURL(blob);
    });

  if (
    typeof window === 'undefined' ||
    typeof AudioContext === 'undefined' ||
    typeof OfflineAudioContext === 'undefined'
  ) {
    return fallbackRead();
  }

  try {
    const arrayBuffer = await blob.arrayBuffer();
    const audioCtx = new AudioContext();
    let decoded: AudioBuffer;
    try {
      decoded = await audioCtx.decodeAudioData(arrayBuffer.slice(0));
    } finally {
      await audioCtx.close().catch(() => {});
    }

    const targetRate = 16000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const offlineCtx = new OfflineAudioContext(1, frameCount, targetRate);
    const source = offlineCtx.createBufferSource();
    source.buffer = decoded;
    source.connect(offlineCtx.destination);
    source.start(0);
    const rendered = await offlineCtx.startRendering();
    const samples = rendered.getChannelData(0);

    const wavBuffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(wavBuffer);
    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i += 1) view.setUint8(offset + i, str.charCodeAt(i));
    };

    writeStr(0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    writeStr(8, 'WAVE');
    writeStr(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, 'data');
    view.setUint32(40, samples.length * 2, true);

    let offset = 44;
    for (let i = 0; i < samples.length; i += 1) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }

    const bytes = new Uint8Array(wavBuffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return { audioBase64: btoa(binary), mimeType: 'audio/wav' };
  } catch {
    return fallbackRead();
  }
}
