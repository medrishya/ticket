'use client';

import { startTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface ErrorBoundaryProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorBoundary({ error, reset }: ErrorBoundaryProps) {
  const router = useRouter();

  useEffect(() => {
    console.error('Route fetch/render error:', error);
  }, [error]);

  const handleRetry = () => {
    startTransition(() => {
      router.refresh();
      reset();
    });
  };

  return (
    <div className="rounded-xl border border-red-200 bg-white p-8 shadow-sm">
      <h2 className="text-xl font-bold text-zinc-900">Unable to load data</h2>
      <p className="mt-2 text-sm text-zinc-600">
        {error.message ||
          'A network or server error occurred while fetching data.'}
      </p>
      {error.digest && (
        <p className="mt-1 font-mono text-xs text-zinc-400">
          Error ID: {error.digest}
        </p>
      )}
      <div className="mt-6 flex items-center gap-3">
        <button
          type="button"
          onClick={handleRetry}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
