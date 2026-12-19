import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NoteLingo — Speak anything. Watch it understand.',
  description: 'Turn any voice conversation into a polished document through a visible Capture → Understand → Plan → Write pipeline.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
