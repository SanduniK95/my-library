import { useEffect, useRef, useState } from 'react';
import { normalizeIsbn } from './isbn.js';

const NATIVE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'];

// Prefer the browser's own barcode reader (fast, built in); otherwise load ZXing.
async function getDetector() {
  if ('BarcodeDetector' in window) {
    try {
      const supported = await window.BarcodeDetector.getSupportedFormats();
      if (supported.includes('ean_13')) {
        const native = new window.BarcodeDetector({ formats: NATIVE_FORMATS.filter((f) => supported.includes(f)) });
        return {
          fromVideo: async (video) => (await native.detect(video)).map((b) => b.rawValue),
          fromImage: async (blob) => {
            const bmp = await createImageBitmap(blob);
            return (await native.detect(bmp)).map((b) => b.rawValue);
          },
        };
      }
    } catch {
      /* fall through to ZXing */
    }
  }
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ]);
  const hints = new Map([
    [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A]],
    [DecodeHintType.TRY_HARDER, true],
  ]);
  const reader = new BrowserMultiFormatReader(hints);
  const tryDecode = (fn) => {
    try {
      return [fn().getText()];
    } catch {
      return []; // nothing found in this frame
    }
  };
  return {
    fromVideo: async (video) => tryDecode(() => reader.decode(video)),
    fromImage: async (blob) => {
      const url = URL.createObjectURL(blob);
      try {
        return [(await reader.decodeFromImageUrl(url)).getText()];
      } catch {
        return [];
      } finally {
        URL.revokeObjectURL(url);
      }
    },
  };
}

export default function Scanner({ onClose, onIsbn }) {
  const ref = useRef(null);
  const videoRef = useRef(null);
  const photoRef = useRef(null);
  const detectorRef = useRef(null);
  const [camera, setCamera] = useState('starting'); // 'starting' | 'on' | 'unavailable'
  const [cameraMsg, setCameraMsg] = useState('');
  const [typed, setTyped] = useState('');
  const [message, setMessage] = useState('');
  const doneRef = useRef(false);

  const found = (raw) => {
    const isbn = normalizeIsbn(raw);
    if (!isbn || doneRef.current) return false;
    doneRef.current = true;
    navigator.vibrate?.(60);
    onIsbn(isbn);
    return true;
  };

  useEffect(() => {
    const d = ref.current;
    d.showModal();
    let stream = null;
    let timer = null;
    let cancelled = false;

    (async () => {
      const detectorPromise = getDetector().then((det) => (detectorRef.current = det));
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setCamera('unavailable');
        setCameraMsg(
          'The live camera only works when the app is opened over https:// (or on this computer as localhost). You can still take a photo of the barcode below.'
        );
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled) return stream.getTracks().forEach((t) => t.stop());
        const video = videoRef.current;
        video.srcObject = stream;
        await video.play();
        setCamera('on');
        const det = await detectorPromise;
        let busy = false;
        timer = setInterval(async () => {
          if (busy || cancelled || video.readyState < 2) return;
          busy = true;
          try {
            const codes = await det.fromVideo(video);
            codes.some(found);
          } finally {
            busy = false;
          }
        }, 250);
      } catch (err) {
        if (cancelled) return;
        setCamera('unavailable');
        setCameraMsg(
          err?.name === 'NotAllowedError'
            ? 'Camera permission was blocked. Allow the camera for this site in your browser settings, or use a photo instead.'
            : 'No camera could be started. You can take a photo of the barcode or type the ISBN instead.'
        );
      }
    })();

    return () => {
      cancelled = true;
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      if (d.open) d.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fromPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMessage('Reading the barcode…');
    const det = detectorRef.current || (await getDetector());
    const codes = await det.fromImage(file);
    if (!codes.some(found)) {
      setMessage('No ISBN barcode found in that photo. Try again closer, with the barcode flat and in focus.');
    }
  };

  const submitTyped = (e) => {
    e.preventDefault();
    if (!found(typed)) setMessage('That doesn’t look like a valid ISBN. Check the 10 or 13 digits.');
  };

  return (
    <dialog ref={ref} className="dialog scanner" onCancel={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="dialog-body">
        <div className="dialog-scroll">
          <h2>Scan a barcode</h2>
          <p className="scan-hint">Point the camera at the barcode on the back of the book (the one starting 978 or 979).</p>

          <div className={`viewfinder ${camera}`}>
            <video ref={videoRef} playsInline muted aria-label="Camera view" />
            {camera === 'on' && <div className="scan-line" aria-hidden="true" />}
            {camera === 'starting' && <p className="vf-note">Starting camera…</p>}
            {camera === 'unavailable' && <p className="vf-note">{cameraMsg}</p>}
          </div>

          <div className="scan-alt">
            <button type="button" className="ghost" onClick={() => photoRef.current?.click()}>
              Take or choose a photo
            </button>
            <input ref={photoRef} type="file" accept="image/*" capture="environment" hidden onChange={fromPhoto} />
            <form className="url-row" onSubmit={submitTyped}>
              <label className="sr-only" htmlFor="isbn-typed">ISBN</label>
              <input
                id="isbn-typed"
                inputMode="numeric"
                placeholder="…or type the ISBN"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
              <button type="submit" className="ghost" disabled={!typed.trim()}>Look up</button>
            </form>
          </div>
          {message && <p className="scan-msg" role="status">{message}</p>}
        </div>

        <div className="dialog-actions">
          <span className="spacer" />
          <button type="button" className="ghost" onClick={onClose}>Close</button>
        </div>
      </div>
    </dialog>
  );
}
