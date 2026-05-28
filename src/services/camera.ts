import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

function isNative(): boolean {
  try {
    return !!(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();
  } catch {
    return false;
  }
}

/** 创建带取消检测的 file input */
function pickFile(capture?: 'environment'): Promise<string> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (capture) input.capture = capture;

    let handled = false;

    const cleanup = () => {
      input.remove(); // 防 DOM 泄漏
      window.removeEventListener('focus', onFocus);
    };

    const onFocus = () => {
      // 用户切回窗口但 input 没触发 change → 取消了选择
      setTimeout(() => {
        if (!handled) {
          handled = true;
          cleanup();
          reject(new Error('用户取消选择'));
        }
      }, 300);
    };

    input.onchange = () => {
      handled = true;
      cleanup();
      const file = input.files?.[0];
      if (!file) return reject(new Error('未选择图片'));
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsDataURL(file);
    };

    window.addEventListener('focus', onFocus);
    input.click();
  });
}

export async function takePhoto(): Promise<string> {
  if (isNative()) {
    const photo = await Camera.getPhoto({
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Camera,
      quality: 90,
      width: 1920,
      height: 1920,
    });
    return photo.dataUrl!;
  }
  return pickFile('environment');
}

export async function pickFromGallery(): Promise<string> {
  if (isNative()) {
    const photo = await Camera.getPhoto({
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Photos,
      quality: 90,
      width: 1920,
      height: 1920,
    });
    return photo.dataUrl!;
  }
  return pickFile();
}

export function compressImage(dataUrl: string, maxWidth: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.width <= maxWidth) {
        resolve(dataUrl);
        return;
      }
      const ratio = maxWidth / img.width;
      const canvas = document.createElement('canvas');
      canvas.width = maxWidth;
      canvas.height = img.height * ratio;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => reject(new Error('图片加载失败'));
    img.src = dataUrl;
  });
}
