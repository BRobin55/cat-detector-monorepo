import { useEffect, useState, useCallback } from 'react';
import { Event } from './Event';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

export type ImageReturnImageType = {
  key: string;
  url: string;
  deciSeconds: number;
};

export type ImageReturnEventType = {
  eventId: number;
  images: ImageReturnImageType[];
};

type PageResult = {
  events: ImageReturnEventType[];
  totalEvents: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
};

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';
const PAGE_SIZE = 20;

const fetchPage = async (page: number): Promise<PageResult> => {
  const res = await fetch(
    `${API}/presigned-urls?page=${page}&pageSize=${PAGE_SIZE}`,
    { headers: { 'Content-Type': 'application/json' }, credentials: 'include' }
  );
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

const deleteEvent = async (
  eventId: number,
  keys: string[],
  setEvents: React.Dispatch<React.SetStateAction<ImageReturnEventType[]>>,
  setTotal: React.Dispatch<React.SetStateAction<number>>
) => {
  for (let i = 0; i < keys.length; i += 500) {
    const res = await fetch(`${API}/delete-images`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ keys: keys.slice(i, i + 500) }),
    });
    const result = await res.json();
    if (!result.success || result.errors?.length) throw new Error(result.errors);
  }
  setEvents((prev) => prev.filter((e) => e.eventId !== eventId));
  setTotal((prev) => prev - 1);
};

const downloadAll = async (events: ImageReturnEventType[], dateKey: string) => {
  const zip = new JSZip();
  for (const event of events) {
    for (const image of event.images) {
      try {
        const res = await fetch(
          `${API}/download?key=${encodeURIComponent(image.key)}`
        );
        zip.file(`${event.eventId}_${image.key.replace('/', '_')}`, await res.blob());
      } catch {
        // skip failed images
      }
    }
  }
  saveAs(
    await zip.generateAsync({ type: 'blob' }),
    `Cat_Detector_${dateKey.replace(/\//g, '-')}.zip`
  );
};

const moveToArchive = async (
  events: ImageReturnEventType[],
  setEvents: React.Dispatch<React.SetStateAction<ImageReturnEventType[]>>,
  setTotal: React.Dispatch<React.SetStateAction<number>>
) => {
  const res = await fetch(`${API}/move-images`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ keys: events.flatMap((e) => e.images.map((i) => i.key)) }),
  });
  const result = await res.json();
  if (!result.success || result.errors?.length) throw new Error(result.errors);

  const ids = new Set(events.map((e) => e.eventId));
  setEvents((prev) => prev.filter((e) => !ids.has(e.eventId)));
  setTotal((prev) => prev - events.length);
};

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-950">
      <div className="flex flex-col items-center gap-4">
        <div className="w-12 h-12 border-4 border-gray-700 border-t-emerald-400 rounded-full animate-spin" />
        <span className="text-gray-500 text-sm">Loading events…</span>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-32 gap-3">
      <span className="text-6xl">🐱</span>
      <p className="text-gray-300 text-lg font-medium">No events yet</p>
      <p className="text-gray-600 text-sm">Cat detections will appear here</p>
    </div>
  );
}

function App() {
  const [events, setEvents] = useState<ImageReturnEventType[]>([]);
  const [totalEvents, setTotalEvents] = useState(0);
  const [nextPage, setNextPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<ImageReturnEventType | undefined>();

  const loadPage = useCallback(async (page: number) => {
    const result = await fetchPage(page);
    setEvents((prev) => (page === 0 ? result.events : [...prev, ...result.events]));
    setTotalEvents(result.totalEvents);
    setNextPage(result.page + 1);
    setHasMore(result.hasMore);
  }, []);

  useEffect(() => {
    loadPage(0).finally(() => setInitialLoading(false));
  }, [loadPage]);

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      await loadPage(nextPage);
    } finally {
      setLoadingMore(false);
    }
  };

  if (initialLoading) return <LoadingSpinner />;

  if (selectedEvent)
    return (
      <Event
        event={selectedEvent}
        setSelectedEvent={setSelectedEvent}
      />
    );

  const groupedByDate = events.reduce((acc, event) => {
    const key = new Date(event.images[0].deciSeconds * 100).toLocaleDateString(
      undefined,
      { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }
    );
    (acc[key] ??= []).push(event);
    return acc;
  }, {} as Record<string, ImageReturnEventType[]>);

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <ToastContainer position="bottom-right" theme="dark" />

      <header className="sticky top-0 z-20 bg-gray-900/80 backdrop-blur-sm border-b border-gray-800 px-6 py-4 flex items-center gap-3">
        <span className="text-2xl">🐾</span>
        <h1 className="text-xl font-semibold tracking-tight">Cat Detector</h1>
        <span className="ml-1 px-2 py-0.5 bg-emerald-950 text-emerald-400 text-xs font-medium rounded-full border border-emerald-800">
          {events.length} / {totalEvents} events
        </span>
      </header>

      <main className="px-6 py-8 max-w-7xl mx-auto">
        {events.length === 0 ? (
          <EmptyState />
        ) : (
          <>
            {Object.entries(groupedByDate).map(([dateKey, dateEvents]) => (
              <section key={dateKey} className="mb-12">
                <div className="flex items-center justify-between mb-5">
                  <h2 className="text-base font-semibold text-gray-200">{dateKey}</h2>
                  <div className="flex gap-2">
                    <button
                      className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-sm rounded-lg transition-colors"
                      onClick={() =>
                        toast.promise(downloadAll(dateEvents, dateKey), {
                          pending: 'Preparing download…',
                          success: 'Download started',
                          error: 'Download failed',
                        })
                      }
                    >
                      ↓ Download all
                    </button>
                    <button
                      className="px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 text-sm rounded-lg transition-colors"
                      onClick={() =>
                        toast.promise(
                          moveToArchive(dateEvents, setEvents, setTotalEvents),
                          {
                            pending: 'Archiving…',
                            success: 'Moved to archive',
                            error: { render({ data }) { return `Error: ${data}`; } },
                          }
                        )
                      }
                    >
                      Archive
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {dateEvents.map((event) => {
                    const time = new Date(
                      event.images[0].deciSeconds * 100
                    ).toLocaleTimeString(undefined, {
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const thumb =
                      event.images[Math.floor(event.images.length / 2)].url;

                    return (
                      <div
                        key={event.eventId}
                        className="group relative bg-gray-900 rounded-xl overflow-hidden border border-gray-800 hover:border-emerald-700 transition-all duration-200 cursor-pointer"
                        onClick={() => setSelectedEvent(event)}
                      >
                        <div className="aspect-square relative overflow-hidden">
                          <img
                            src={thumb}
                            alt={`Event ${event.eventId}`}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                          <span className="absolute bottom-2 left-2 px-1.5 py-0.5 bg-black/50 text-xs rounded text-gray-300">
                            {time}
                          </span>
                          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 bg-black/50 text-xs rounded text-gray-300">
                            {event.images.length} imgs
                          </span>
                        </div>

                        <button
                          className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center bg-black/60 hover:bg-red-600 rounded-full text-xs opacity-0 group-hover:opacity-100 transition-all duration-150 z-10"
                          onClick={(e) => {
                            e.stopPropagation();
                            toast.promise(
                              deleteEvent(
                                event.eventId,
                                event.images.map((i) => i.key),
                                setEvents,
                                setTotalEvents
                              ),
                              {
                                pending: 'Deleting event…',
                                success: 'Event deleted',
                                error: 'Delete failed',
                              }
                            );
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}

            {hasMore && (
              <div className="flex justify-center pb-12">
                <button
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="flex items-center gap-2 px-6 py-2.5 bg-gray-800 hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed border border-gray-700 text-sm rounded-lg transition-colors"
                >
                  {loadingMore ? (
                    <>
                      <div className="w-4 h-4 border-2 border-gray-600 border-t-emerald-400 rounded-full animate-spin" />
                      Loading…
                    </>
                  ) : (
                    `Load more (${totalEvents - events.length} remaining)`
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

export default App;
