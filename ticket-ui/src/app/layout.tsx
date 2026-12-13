import type { Metadata } from 'next';
import { UserProvider } from '@/context/UserContext';
import { Navbar } from '@/components/Navbar';
import './globals.css';

export const metadata: Metadata = {
  title: 'StagePass | Concert Ticketing',
  description: 'Browse concerts and reserve tickets',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-zinc-50 text-zinc-900 antialiased">
        <UserProvider>
          <Navbar />
          <main className="mx-auto max-w-5xl px-6 py-10">{children}</main>
        </UserProvider>
      </body>
    </html>
  );
}
