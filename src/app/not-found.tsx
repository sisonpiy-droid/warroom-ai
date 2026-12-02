import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2] px-6 text-[#111318]">
      <div className="w-full max-w-md rounded-2xl border border-[#E5E3DC] bg-white p-8 text-center shadow-sm">
        <p className="font-mono text-xs uppercase tracking-widest text-[#2563EB]">404 · WarRoom AI</p>
        <h1 className="mt-2 font-serif text-3xl text-[#111318]">Route not found</h1>
        <p className="mt-2 text-sm text-[#4B5563]">
          Return to your Executive Revenue Intelligence Studio to run live account research.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
        >
          Back to WarRoom AI
        </Link>
      </div>
    </div>
  );
}
