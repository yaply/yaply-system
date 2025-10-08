import { useRef } from 'react';

export function useImageUpload(onValidImage: (file: File) => void) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check if file is an image
    if (!file.type.startsWith('image/')) {
      alert('Only image files are allowed.');
      return;
    }

    // Check file size
    const maxSizeMB = 5;
    if (file.size > maxSizeMB * 1024 * 1024) {
      alert('Image must be under 5MB.');
      return;
    }

    onValidImage(file);
  };

  const inputElement = (
    <input
      type="file"
      accept="image/*"
      style={{
        ...(typeof window !== 'undefined' && /WebKit/.test(navigator.userAgent) && !/Edge/.test(navigator.userAgent)
          ? { position: 'absolute', left: '-9999px', opacity: 0, pointerEvents: 'none' }
          : { display: 'none' })
      }}
      ref={fileInputRef}
      onChange={handleFileChange}
    />
  );

  return { openFilePicker, inputElement };
}