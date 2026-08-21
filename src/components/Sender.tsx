import React, { useState, useEffect, useRef } from 'react';
import QRCode from 'qrcode';
import { Play, Square, Upload } from 'lucide-react';
import { compressData, encryptData, createChunks, ChunkPayload } from '../lib/transfer';

export default function Sender() {
  const [file, setFile] = useState<File | null>(null);
  const [password, setPassword] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [qrFrames, setQrFrames] = useState<string[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentFrameIndex, setCurrentFrameIndex] = useState(0);
  const [fps, setFps] = useState(10); // Frames per second

  const intervalRef = useRef<number | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setFile(e.target.files[0]);
      setQrFrames([]);
      setIsPlaying(false);
    }
  };

  const processFile = async () => {
    if (!file || !password) return;
    setIsProcessing(true);
    
    try {
      const arrayBuffer = await file.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);
      
      // 1. Compress
      const compressed = compressData(uint8Array);
      
      // 2. Encrypt
      const encryptedBase64 = encryptData(compressed, password);
      
      // 3. Chunk
      const chunks = createChunks(encryptedBase64, file.name, file.type);
      
      // 4. Generate QR Codes
      const frames: string[] = [];
      for (const chunk of chunks) {
        // Stringify payload
        const payloadStr = JSON.stringify(chunk);
        // Generate QR data URL. 
        // Using low error correction (L) because we rely on frames, helps increase data density.
        const qrDataUrl = await QRCode.toDataURL(payloadStr, { 
          errorCorrectionLevel: 'L',
          width: 400,
          margin: 2 
        });
        frames.push(qrDataUrl);
      }
      
      setQrFrames(frames);
    } catch (error) {
      console.error("Error processing file", error);
      alert("Đã xảy ra lỗi khi xử lý file.");
    } finally {
      setIsProcessing(false);
    }
  };

  useEffect(() => {
    if (isPlaying && qrFrames.length > 0) {
      intervalRef.current = window.setInterval(() => {
        setCurrentFrameIndex(prev => (prev + 1) % qrFrames.length);
      }, 1000 / fps);
    } else if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    return () => {
      if (intervalRef.current !== null) clearInterval(intervalRef.current);
    };
  }, [isPlaying, qrFrames, fps]);

  return (
    <div className="flex flex-col items-center w-full max-w-md mx-auto space-y-6">
      {!qrFrames.length ? (
        <div className="w-full space-y-4">
          <div className="flex flex-col items-center justify-center w-full h-40 border-2 border-dashed border-slate-300 rounded-xl bg-slate-50 relative overflow-hidden transition-colors hover:bg-slate-100">
            <input 
              type="file" 
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              onChange={handleFileChange}
            />
            <div className="flex flex-col items-center text-slate-500 pointer-events-none">
              <Upload className="w-8 h-8 mb-2" />
              <span className="font-medium text-sm">
                {file ? file.name : "Chọn hoặc kéo thả file"}
              </span>
              {file && (
                <span className="text-xs mt-1">{(file.size / 1024).toFixed(2)} KB</span>
              )}
            </div>
          </div>
          
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Mật khẩu bảo vệ</label>
            <input 
              type="password" 
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu (AES-256)"
              className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <button 
            onClick={processFile}
            disabled={!file || !password || isProcessing}
            className="w-full bg-blue-600 text-white font-medium py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isProcessing ? 'Đang xử lý...' : 'Tạo QR Code Động'}
          </button>
        </div>
      ) : (
        <div className="w-full flex flex-col items-center space-y-4">
          <div className="relative w-full aspect-square bg-white border border-slate-200 rounded-2xl shadow-sm flex items-center justify-center p-4">
            <img 
              src={qrFrames[currentFrameIndex]} 
              alt="QR Frame" 
              className="max-w-full max-h-full object-contain"
            />
          </div>
          
          <div className="w-full flex justify-between items-center px-2">
            <span className="text-sm font-medium text-slate-600">
              Frame: {currentFrameIndex + 1} / {qrFrames.length}
            </span>
            <div className="flex items-center space-x-2">
               <label className="text-xs text-slate-500">Tốc độ:</label>
               <select 
                 value={fps} 
                 onChange={e => setFps(Number(e.target.value))}
                 className="text-sm border border-slate-200 rounded p-1"
               >
                 <option value={2}>2 fps</option>
                 <option value={5}>5 fps</option>
                 <option value={10}>10 fps</option>
                 <option value={15}>15 fps</option>
               </select>
            </div>
          </div>

          <div className="flex space-x-3 w-full">
            <button
              onClick={() => setIsPlaying(!isPlaying)}
              className="flex-1 flex items-center justify-center space-x-2 bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              {isPlaying ? <><Square className="w-5 h-5" /> <span>Tạm dừng</span></> : <><Play className="w-5 h-5" /> <span>Phát QR</span></>}
            </button>
            <button
              onClick={() => {
                setQrFrames([]);
                setFile(null);
                setPassword('');
                setIsPlaying(false);
              }}
              className="px-6 py-3 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors font-medium"
            >
              Hủy
            </button>
          </div>
          
          <p className="text-xs text-slate-500 text-center max-w-xs mt-4">
            Đưa camera của thiết bị nhận vào khung quét. File sẽ tự động được lắp ráp lại khi quét đủ frame.
          </p>
        </div>
      )}
    </div>
  );
}
