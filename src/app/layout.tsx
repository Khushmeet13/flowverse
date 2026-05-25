import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '3D System Design Visualizer',
  description: 'Visualize backend architecture in real-time 3D — load balancers, servers, caches, databases, and queues.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="scanlines">{children}</body>
    </html>
  );
}