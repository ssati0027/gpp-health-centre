import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'GPP Health Centre',
  description: 'Clinic, pharmacy and scan centre management',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
