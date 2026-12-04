import { useEffect, useRef, useState } from 'react';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url';

prepareZXingModule({
  overrides: {
    locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path)
  }
});

const SCAN_INTERVAL_MS = 250;
const MAX_WIDTH = 1280;

export default function Scanner({ onScan, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const scannedRef = useRef(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const onScanRef = useRef(onScan);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onScanRef.current = onScan;
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    let stream;
    let stopped = false;
    let timer;

    async function start() {
      try {
        const video = videoRef.current;
        if (!video) {
          setError('El elemento video no está disponible');
          return;
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'environment',
            width: { ideal: 1920 },
            height: { ideal: 1080 }
          }
        });
        streamRef.current = stream;
        video.srcObject = stream;

        await new Promise((resolve) => {
          video.onloadedmetadata = () => resolve();
        });
        await video.play();
        setReady(true);

        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });

        async function scan() {
          if (stopped || scannedRef.current) return;
          const v = videoRef.current;
          if (v && v.readyState >= 2 && v.videoWidth) {
            const scale = Math.min(1, MAX_WIDTH / v.videoWidth);
            canvas.width = Math.round(v.videoWidth * scale);
            canvas.height = Math.round(v.videoHeight * scale);
            ctx.drawImage(v, 0, 0, canvas.width, canvas.height);

            try {
              const results = await readBarcodes(
                ctx.getImageData(0, 0, canvas.width, canvas.height),
                { formats: ['PDF417', 'QRCode'], tryHarder: true, tryRotate: true, maxNumberOfSymbols: 1 }
              );
              if (results.length > 0 && !stopped && !scannedRef.current) {
                scannedRef.current = true;
                onScanRef.current(results[0].text);
                onCloseRef.current();
                return;
              }
            } catch (e) {
              stopped = true;
              setError('Error al decodificar: ' + e.message);
              console.error(e);
              return;
            }
          }
          if (!stopped) timer = setTimeout(scan, SCAN_INTERVAL_MS);
        }

        scan();
      } catch (e) {
        setError('Error: ' + e.message);
        console.error(e);
      }
    }

    start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  async function focusAt(e) {
    const track = streamRef.current?.getVideoTracks?.()[0];
    const video = videoRef.current;
    if (!track || !video || typeof track.applyConstraints !== 'function') return;

    const rect = video.getBoundingClientRect();
    const point = {
      x: Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1),
      y: Math.min(Math.max((e.clientY - rect.top) / rect.height, 0), 1)
    };

    const modes = track.getCapabilities?.().focusMode || [];
    const mode = modes.includes('single-shot') ? 'single-shot'
      : modes.includes('continuous') ? 'continuous' : null;
    if (!mode) return;

    try {
      await track.applyConstraints({ advanced: [{ focusMode: mode, pointsOfInterest: [point] }] });
    } catch {
      try { await track.applyConstraints({ advanced: [{ focusMode: mode }] }); } catch { /* sin soporte de enfoque */ }
    }
  }

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.95)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 9999, width: '100%', height: '100%' }}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        onClick={focusAt}
        style={{ width: '90%', maxWidth: 400, minHeight: 200, border: '2px solid white', background: '#000', cursor: 'pointer' }}
      />
      {!ready && !error && <p style={{ color: 'white' }}>Iniciando cámara...</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}
      <p style={{ color: 'white', fontSize: 12, marginTop: 8 }}>Toca la imagen para enfocar. Encuadra el código de barras (reverso) o el QR de la cédula</p>
      <button onClick={onClose} style={{ marginTop: 10 }}>Cerrar</button>
    </div>
  );
}
