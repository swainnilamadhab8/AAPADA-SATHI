import { useState } from 'react';
import { Camera } from 'lucide-react';

export function StaffEvidenceImage({
  src,
  alt,
  fileName,
}: {
  src: string;
  alt: string;
  fileName: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="w-full h-44 bg-slate-100 flex flex-col items-center justify-center p-4 text-center text-xs text-slate-600">
        <Camera className="h-6 w-6 text-slate-400 mb-1.5" aria-hidden="true" />
        <p className="font-semibold text-slate-700">Image preview unavailable</p>
        <p className="text-[11px] font-mono text-slate-500 truncate max-w-full">
          {fileName}
        </p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
      className="w-full h-44 object-cover bg-slate-100"
    />
  );
}
