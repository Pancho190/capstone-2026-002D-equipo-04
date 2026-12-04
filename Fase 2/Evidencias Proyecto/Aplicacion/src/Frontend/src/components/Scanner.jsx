import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';

export default function Scanner({ onScan, onClose }) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const readerRef = useRef(null);
  const scannedRef = useRef(false);
  const controlsRef = useRef(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let stream;
    const reader = new BrowserMultiFormatReader(
      new Map([
        [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.PDF_417]],
        [DecodeHintType.TRY_HARDER, true]
      ])
    );
    readerRef.current = reader;

    async function start() {
      try {
        await new Promise((resolve) => setTimeout(resolve, 200));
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

        const controlsPromise = reader.decodeFromStream(stream, video, (result) => {
          if (scannedRef.current) return;
          if (result) {
            scannedRef.current = true;
            stream.getTracks().forEach((t) => t.stop());
            if (videoRef.current) videoRef.current.srcObject = null;
            controlsPromise.then((controls) => {
              if (controls && typeof controls.stop === 'function') controls.stop();
            }).catch(() => {});
            onScan(result.getText());
            onClose();
          }
        });
        controlsRef.current = controlsPromise;
      } catch (e) {
        setError('Error: ' + e.message);
        console.error(e);
      }
    }

    start();

    return () => {
      if (controlsRef.current) {
        controlsRef.current.then((controls) => {
          if (controls && typeof controls.stop === 'function') controls.stop();
        }).catch(() => {});
      }
      if (stream) stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [onScan, onClose]);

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
      <p style={{ color: 'white', fontSize: 12, marginTop: 8 }}>Toca la imagen para enfocar. Encuadra el código PDF417 (reverso de la cédula)</p>
      <button onClick={onClose} style={{ marginTop: 10 }}>Cerrar</button>
    </div>
  );
}
