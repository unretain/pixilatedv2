import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Pixilated',
  description: 'Place pixels on a shared canvas. 5 tokens per pixel.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
