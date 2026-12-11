import './globals.css';
import '@solana/wallet-adapter-react-ui/styles.css';
import Providers from './providers';
import BottomNav from '../components/BottomNav';

export const metadata = {
  title: 'FertPay: Spend crypto. Send fiat.',
  description: 'Pay anyone in their local currency using the Solana crypto you already own.',
};

export const viewport = { themeColor: '#08090B' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Providers>
          {children}
          <BottomNav />
        </Providers>
      </body>
    </html>
  );
}
