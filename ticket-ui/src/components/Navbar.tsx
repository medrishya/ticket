'use client';

import Link from 'next/link';
import { useUser } from '@/context/UserContext';

export function Navbar() {
  const { userId, setUserId, regenerateUserId } = useUser();

  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
        <Link
          href="/"
          className="text-xl font-bold tracking-tight text-zinc-900"
        >
          StagePass
        </Link>

        <div className="flex items-center gap-2 text-sm">
          <label htmlFor="user-id-input" className="font-medium text-zinc-600">
            User ID:
          </label>
          <input
            id="user-id-input"
            type="text"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="w-72 rounded-md border border-zinc-300 px-2.5 py-1 font-mono text-xs text-zinc-800 focus:border-zinc-900 focus:outline-none"
          />
          <button
            type="button"
            onClick={regenerateUserId}
            className="rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-200"
          >
            New ID
          </button>
        </div>
      </div>
    </header>
  );
}
