'use client';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2] px-6 text-[#111318]">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E3DC] bg-white p-7 shadow-sm">
        <p className="font-mono text-[11px] uppercase tracking-wider text-[#EA580C]">
          WarRoom AI · Runtime Recovery
        </p>
        <h1 className="mt-2 font-serif text-3xl text-[#111318]">
          Workspace encountered an unexpected state
        </h1>
        <p className="mt-2 text-sm text-[#4B5563]">
          {error.message || 'A transient client rendering error occurred. Your saved dossiers in local storage are intact.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
          >
            Recover View
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') window.location.href = '/';
            }}
            className="rounded-lg border border-[#E5E3DC] bg-[#F7F6F2] px-4 py-2 text-xs font-medium text-[#111318] hover:bg-[#EFECE4]"
          >
            Return to How to Use
          </button>
        </div>
      </div>
    </div>
  );
}
