'use client';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F3EC] px-6 text-[#171614]">
      <div className="w-full max-w-md rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#A62B2B]">
          WarRoom AI · Runtime Recovery
        </p>
        <h1 className="mt-2 font-serif text-[30px] font-normal leading-[1.12] text-[#171614]">
          Workspace encountered an unexpected state
        </h1>
        <p className="mt-2.5 text-[14px] leading-[1.55] text-[#5A5852]">
          {error.message || 'A transient client rendering error occurred. Your saved dossiers in local storage remain intact.'}
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5 border-t border-[#E5E0D5] pt-5">
          <button
            type="button"
            onClick={reset}
            className="rounded-md bg-[#B84A27] px-4 py-2 text-[13px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
          >
            Recover View
          </button>
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') window.location.href = '/';
            }}
            className="rounded-md border border-[#E5E0D5] bg-[#EAE6DC] px-4 py-2 text-[13px] font-medium text-[#171614] transition hover:bg-[#E1DCCF]"
          >
            Return to Workspace
          </button>
        </div>
      </div>
    </div>
  );
}
