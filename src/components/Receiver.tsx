import React, { useState, useEffect, useRef } from 'react';
import jsQR from 'jsqr';
import { Download, Camera, CheckCircle2, Lock } from 'lucide-react';
import { decryptData, decompressData, ChunkPayload } from '../lib/transfer';

export default function Receiver() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [chunks, setChunks] = useState<Map<number, ChunkPayload>>(new Map());
  const [totalChunks, setTotalChunks] = useState<number>(0);
  const [fileName, setFileName] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('');
  const [isComplete, setIsComplete] = useState(false);
  const [password, setPassword] = useState('');
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [currentTransferId, setCurrentTransferId] = useState<string | null>(null);

  useEffect(() => {
    let animationFrameId: number;

    const tick = () => {
      if (videoRef.current && videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA && isScanning && !isComplete) {
        const canvas = canvasRef.current;
        const video = videoRef.current;
        if (canvas) {
          const context = canvas.getContext("2d");
          if (context) {
            canvas.height = video.videoHeight;
            canvas.width = video.videoWidth;
            context.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: "dontInvert",
            });

            if (code) {
              try {
                const payload = JSON.parse(code.data) as ChunkPayload;
                handlePayload(payload);
              } catch (e) {
                // Not a valid chunk, ignore
              }
            }
          }
        }
      }
      if (isScanning && !isComplete) {
        animationFrameId = requestAnimationFrame(tick);
      }
    };

    if (isScanning && !isComplete) {
      animationFrameId = requestAnimationFrame(tick);
    }

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [isScanning, isComplete, chunks, currentTransferId]);

  const handlePayload = (payload: ChunkPayload) => {
    if (!payload || typeof payload.i !== 'number' || typeof payload.t !== 'number') return;
    
    // If we detect a new transfer, reset
    if (currentTransferId && payload.id !== currentTransferId) {
       setChunks(new Map([[payload.i, payload]]));
       setTotalChunks(payload.t);
       setCurrentTransferId(payload.id);
       if (payload.f) setFileName(payload.f);
       if (payload.m) setMimeType(payload.m);
       return;
    }

    if (!currentTransferId) {
      setCurrentTransferId(payload.id);
    }

    if (payload.t > 0) setTotalChunks(payload.t);
    if (payload.f) setFileName(payload.f);
    if (payload.m) setMimeType(payload.m);

    setChunks(prev => {
      if (!prev.has(payload.i)) {
        const newChunks = new Map(prev);
        newChunks.set(payload.i, payload);
        
        // Check if complete
        if (payload.t > 0 && newChunks.size === payload.t) {
          setIsComplete(true);
          stopCamera();
        }
        return newChunks;
      }
      return prev;
    });
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: "environment" } 
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute("playsinline", "true");
        await videoRef.current.play();
        setIsScanning(true);
      }
    } catch (err: any) {
      console.error("Error accessing camera", err);
      alert(`Không thể truy cập camera (${err.name || err.message}). Vui lòng kiểm tra quyền truy cập.`);
    }
  };

  const stopCamera = () => {
    setIsScanning(false);
    if (videoRef.current && videoRef.current.srcObject) {
      (videoRef.current.srcObject as MediaStream).getTracks().forEach(track => track.stop());
    }
  };

  const handleDecrypt = () => {
    if (!password) return;
    setErrorMsg('');
    
    try {
      // Reassemble base64 chunks
      let fullBase64 = '';
      for (let i = 0; i < totalChunks; i++) {
        fullBase64 += chunks.get(i)?.d || '';
      }

      // Decrypt
      const decryptedU8 = decryptData(fullBase64, password);
      
      // Decompress
      const decompressedU8 = decompressData(decryptedU8);
      
      // Create blob
      const blob = new Blob([decompressedU8], { type: mimeType || 'application/octet-stream' });
      const url = URL.createObjectURL(blob);
      setDownloadUrl(url);
    } catch (error) {
      console.error(error);
      setErrorMsg('Sai mật khẩu hoặc dữ liệu bị hỏng.');
    }
  };

  const progress = totalChunks > 0 ? (chunks.size / totalChunks) * 100 : 0;

  return (
    <div className="flex flex-col items-center w-full max-w-md mx-auto space-y-6">
      
      {!isComplete ? (
        <div className="w-full space-y-4">
          <div className="relative w-full aspect-square bg-slate-900 rounded-2xl overflow-hidden shadow-inner border-2 border-slate-200">
            <video 
              ref={videoRef} 
              autoPlay 
              playsInline 
              muted 
              className={`absolute inset-0 w-full h-full object-cover ${!isScanning ? 'hidden' : ''}`} 
            />
            <canvas ref={canvasRef} className="hidden" />
            
            {isScanning ? (
              <div className="absolute inset-0 pointer-events-none border-[40px] border-black/40">
                 <div className="w-full h-full border-2 border-blue-500/50 shadow-[0_0_0_9999px_rgba(0,0,0,0.5)] rounded-lg"></div>
              </div>
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-400 bg-slate-900">
                <Camera className="w-12 h-12 mb-2 opacity-50" />
                <p className="text-sm font-medium">Camera đang tắt</p>
              </div>
            )}
          </div>

          <button 
            onClick={isScanning ? stopCamera : startCamera}
            className={`w-full py-3 rounded-lg font-medium transition-colors ${
              isScanning 
                ? 'bg-red-50 text-red-600 hover:bg-red-100' 
                : 'bg-blue-600 text-white hover:bg-blue-700'
            }`}
          >
            {isScanning ? 'Dừng quét' : 'Bật camera quét QR'}
          </button>

          {currentTransferId && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex justify-between items-center text-sm font-medium text-slate-700">
                <span>Tiến trình nhận:</span>
                <span>{chunks.size} / {totalChunks || '?'} frames</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                <div 
                  className="bg-blue-600 h-2.5 transition-all duration-300" 
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
              {fileName && <p className="text-xs text-slate-500 truncate">Đang nhận: {fileName}</p>}
            </div>
          )}
        </div>
      ) : (
        <div className="w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col items-center space-y-6">
          <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          
          <div className="text-center">
            <h3 className="text-lg font-bold text-slate-900">Đã nhận đủ dữ liệu!</h3>
            <p className="text-sm text-slate-500 mt-1">{fileName}</p>
          </div>

          {!downloadUrl ? (
            <div className="w-full space-y-3">
              <div className="relative">
                <Lock className="w-5 h-5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input 
                  type="password" 
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu giải mã"
                  className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              {errorMsg && <p className="text-sm text-red-500 font-medium">{errorMsg}</p>}
              <button 
                onClick={handleDecrypt}
                disabled={!password}
                className="w-full bg-blue-600 text-white font-medium py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                Giải mã & Trích xuất File
              </button>
            </div>
          ) : (
            <div className="w-full space-y-4">
              <a 
                href={downloadUrl} 
                download={fileName || 'downloaded_file'}
                className="w-full flex items-center justify-center space-x-2 bg-green-600 text-white font-medium py-3 rounded-lg hover:bg-green-700 transition-colors"
              >
                <Download className="w-5 h-5" />
                <span>Tải xuống File</span>
              </a>
              <button 
                onClick={() => {
                  setChunks(new Map());
                  setIsComplete(false);
                  setDownloadUrl(null);
                  setCurrentTransferId(null);
                  setPassword('');
                }}
                className="w-full py-3 text-slate-600 font-medium hover:bg-slate-50 rounded-lg transition-colors"
              >
                Nhận file khác
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
