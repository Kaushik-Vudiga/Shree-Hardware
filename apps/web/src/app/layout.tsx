import '@fontsource-variable/inter/index.css';
import './styles.css';
import { demo } from '../lib/server';
import { Header } from '../components/shell';
export const metadata = {
  title: 'Shree Hardware',
  description: 'Tools and building materials for local delivery.',
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>
        {demo && <div className="demo-band">DEMO ONLY · Synthetic data · No real payments</div>}
        <Header />
        <main className="wrap" id="main">
          {children}
        </main>
        <footer className="wrap between">
          <strong>Shree Hardware</strong>
          <span>Local development · Prices exclude tax and delivery</span>
        </footer>
      </body>
    </html>
  );
}
