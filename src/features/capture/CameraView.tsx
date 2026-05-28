import { useState } from 'react';
import { takePhoto, pickFromGallery, compressImage } from '../../services/camera';
import './CameraView.css';

interface CameraViewProps {
  onClose: () => void;
  onCapture: (imageData: string) => void;
}

export default function CameraView({ onClose, onCapture }: CameraViewProps) {
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState('');

  // 拍照
  const handleCapture = async () => {
    if (capturing) return;
    setCapturing(true);
    try {
      const dataUrl = await takePhoto();
      const compressed = await compressImage(dataUrl, 1920);
      setCapturedImage(compressed);
    } catch (err) {
      const msg = (err as Error)?.message || '';
      if (msg !== '未选择图片' && msg !== '用户取消选择') {
        setError('拍照失败，请重试');
        setTimeout(() => setError(''), 2000);
      }
    } finally {
      setCapturing(false);
    }
  };

  // 使用照片
  const handleUse = () => {
    if (capturedImage) {
      onCapture(capturedImage);
      onClose();
    }
  };

  // 重新拍摄
  const handleRetake = () => {
    setCapturedImage(null);
  };

  // 预览模式
  if (capturedImage) {
    return (
      <div className="camera">
        <div className="camera__preview">
          <img src={capturedImage} alt="拍摄的题目" className="camera__preview-img" />
          <div className="camera__preview-actions">
            <button className="camera__retake" onClick={handleRetake}>重新拍摄</button>
            <button className="camera__use" onClick={handleUse}>使用照片</button>
          </div>
        </div>
      </div>
    );
  }

  // 取景模式
  return (
    <div className="camera">
      {/* 顶栏 */}
      <div className="camera__top">
        <button className="camera__close" onClick={onClose} aria-label="关闭">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        {error && <span className="camera__error">{error}</span>}
      </div>

      {/* 取景区 */}
      <div className="camera__view">
        <div className="camera__frame">
          <div className="camera__corner camera__corner--tl" />
          <div className="camera__corner camera__corner--tr" />
          <div className="camera__corner camera__corner--bl" />
          <div className="camera__corner camera__corner--br" />
          <div className="camera__scanline camera__scanline--top" />
          <div className="camera__scanline camera__scanline--bottom" />
        </div>
        <p className="camera__hint">对准题目拍照</p>
      </div>

      {/* 底部拍照按钮 + 相册入口 */}
      <div className="camera__bottom">
        <button className="camera__gallery" onClick={async () => {
          try {
            const dataUrl = await pickFromGallery();
            setCapturedImage(await compressImage(dataUrl, 1920));
          } catch { /* 取消 */ }
        }} aria-label="相册">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" />
          </svg>
        </button>
        <button className="camera__capture" onClick={handleCapture} disabled={capturing} aria-label="拍照">
          <div className="camera__capture-inner" />
        </button>
        <div className="camera__spacer" />
      </div>
    </div>
  );
}
