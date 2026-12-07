import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import './globals.css';

export const metadata: Metadata = {
  title: { default: 'GPP Health Centre', template: '%s · GPP Health Centre' },
  description: 'Clinic, pharmacy and scan centre management',
};

export const viewport: Viewport = { themeColor: '#0f8a7e' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
