import { useEffect, useState } from "react";
import { Image as ImageIcon, Eye, Loader2, X } from "lucide-react";
import { fetchAadharPhotoBlobUrl } from "../api/client";

export default function AadharPhotoViewer({ tenantId, hasPhoto, compact }) {
  const [url, setUrl] = useState(undefined); // undefined = loading, null = failed/none
  const [lightbox, setLightbox] = useState(false);

  useEffect(() => {
    let objectUrl;
    let cancelled = false;
    if (hasPhoto) {
      setUrl(undefined);
      fetchAadharPhotoBlobUrl(tenantId)
        .then((u) => {
          if (cancelled) return;
          objectUrl = u;
          setUrl(u);
        })
        .catch(() => !cancelled && setUrl(null));
    } else {
      setUrl(null);
    }
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [tenantId, hasPhoto]);

  if (!hasPhoto) {
    return (
      <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
        <ImageIcon className="w-3.5 h-3.5" /> No Aadhar photo uploaded
      </div>
    );
  }
  if (url === undefined) {
    return (
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading photo…
      </div>
    );
  }
  if (url === null) {
    return <div className="text-xs text-rose-500">Could not load photo.</div>;
  }

  return (
    <>
      <button
        onClick={() => setLightbox(true)}
        className={`group relative block overflow-hidden rounded-lg border border-slate-200 ${
          compact ? "w-24 h-16" : "w-full max-w-xs h-40"
        }`}
      >
        <img src={url} alt="Aadhar card" className="w-full h-full object-cover" />
        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/30 flex items-center justify-center transition">
          <Eye className="w-4 h-4 text-white opacity-0 group-hover:opacity-100" />
        </span>
      </button>
      {lightbox && (
        <div
          className="fixed inset-0 z-30 bg-black/80 flex items-center justify-center p-6"
          onClick={() => setLightbox(false)}
        >
          <img src={url} alt="Aadhar card full size" className="max-w-full max-h-full rounded-lg" />
          <button className="absolute top-5 right-5 text-white/80 hover:text-white" onClick={() => setLightbox(false)}>
            <X className="w-6 h-6" />
          </button>
        </div>
      )}
    </>
  );
}
