import { ImageReturnEventType, ImageReturnImageType } from './App';
import { ToastContainer, toast } from 'react-toastify';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

const CLASS_META: Record<string, { label: string; border: string; badge: string }> = {
  '0': {
    label: 'My Cat',
    border: 'border-emerald-500',
    badge: 'bg-emerald-950 text-emerald-300 border-emerald-800',
  },
  '1': {
    label: 'Stranger Cat',
    border: 'border-amber-500',
    badge: 'bg-amber-950 text-amber-300 border-amber-800',
  },
};

const parseImageMeta = (key: string) => {
  if (!key.includes('_')) return null;
  const parts = key.replace('.jpg', '').split('_');
  const detectedClass = parts[1]?.replace('class', '') ?? null;
  const confidence = parts[2] ? parseFloat(parts[2]) : null;
  return { detectedClass, confidence };
};

const uploadToRoboflow = async (image: ImageReturnImageType) => {
  const res = await fetch(`${API}/roboflow/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageUrl: image.url,
      imageName: image.key.replace('uploads/', ''),
    }),
  });
  const result = await res.json();
  if (!result.success) throw new Error(result.data?.error ?? 'Upload failed');
  return result;
};

export function Event({
  event,
  setSelectedEvent,
}: {
  event: ImageReturnEventType;
  setSelectedEvent: React.Dispatch<React.SetStateAction<ImageReturnEventType | undefined>>;
}) {
  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <ToastContainer position="bottom-right" theme="dark" />

      <header className="sticky top-0 z-20 bg-gray-900/80 backdrop-blur-sm border-b border-gray-800 px-6 py-4 flex items-center gap-4">
        <button
          className="text-sm text-gray-400 hover:text-white transition-colors flex items-center gap-1.5"
          onClick={() => setSelectedEvent(undefined)}
        >
          ← Back
        </button>
        <div className="w-px h-5 bg-gray-700" />
        <span className="text-2xl">🐾</span>
        <h1 className="text-xl font-semibold tracking-tight">Event #{event.eventId}</h1>
        <span className="ml-1 px-2 py-0.5 bg-gray-800 text-gray-400 text-xs font-medium rounded-full border border-gray-700">
          {event.images.length} images
        </span>
      </header>

      <main className="px-6 py-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {event.images.map((image, index) => {
            const time = new Date(image.deciSeconds * 100).toLocaleTimeString(undefined, {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            });
            const meta = parseImageMeta(image.key);
            const cls = meta?.detectedClass ? CLASS_META[meta.detectedClass] : null;

            return (
              <div
                key={index}
                className="bg-gray-900 rounded-xl overflow-hidden border border-gray-800"
              >
                <div className="relative">
                  <img
                    src={image.url}
                    alt={`Image ${index}`}
                    className={`w-full object-cover border-4 ${cls?.border ?? 'border-transparent'}`}
                  />

                  {cls && (
                    <span
                      className={`absolute top-2 left-2 px-2 py-0.5 text-xs font-medium rounded-full border ${cls.badge}`}
                    >
                      {cls.label}
                    </span>
                  )}

                  {meta?.confidence != null && (
                    <span
                      className={`absolute bottom-2 right-2 px-1.5 py-0.5 text-xs font-mono rounded border ${
                        meta.confidence <= 0.5
                          ? 'bg-red-950 text-red-300 border-red-800'
                          : 'bg-black/60 text-gray-300 border-transparent'
                      }`}
                    >
                      {(meta.confidence * 100).toFixed(0)}%
                    </span>
                  )}
                </div>

                <div className="px-2.5 py-2 flex items-center justify-between gap-1">
                  <span className="text-xs text-gray-500 tabular-nums">{time}</span>
                  <button
                    className="px-2 py-1 text-xs bg-blue-900/60 hover:bg-blue-700 border border-blue-800 hover:border-blue-600 rounded-lg transition-colors"
                    onClick={() =>
                      toast.promise(uploadToRoboflow(image), {
                        pending: 'Uploading…',
                        success: 'Uploaded to Roboflow',
                        error: {
                          render({ data }) {
                            return `Failed: ${(data as Error)?.message}`;
                          },
                        },
                      })
                    }
                  >
                    Roboflow ↑
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
