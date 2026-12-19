import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NoteLingo — Worldwide AI Clinic Scribe',
  description: 'Turn any consultation into country-correct clinical notes, prescriptions and patient handouts.',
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
