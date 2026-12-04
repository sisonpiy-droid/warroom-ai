import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F3EC] px-6 text-[#171614]">
      <div className="w-full max-w-md rounded-md border border-[#E5E0D5] bg-[#FCFBF8] p-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#85827A]">404 · WarRoom AI</p>
        <h1 className="mt-2 font-serif text-[32px] font-normal leading-[1.12] text-[#171614]">Route not found</h1>
        <p className="mt-2 text-[14px] leading-[1.55] text-[#5A5852]">
          Return to your Executive Revenue Intelligence &amp; CFO Business Case Studio.
        </p>
        <div className="mt-6 border-t border-[#E5E0D5] pt-5">
          <Link
            href="/"
            className="inline-flex items-center rounded-md bg-[#B84A27] px-4 py-2 text-[13px] font-medium text-[#FCFBF8] transition hover:bg-[#9B3B1D]"
          >
            Back to WarRoom AI
          </Link>
        </div>
      </div>
    </div>
  );
}
