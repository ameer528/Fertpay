import './globals.css';
import '@solana/wallet-adapter-react-ui/styles.css';
import Providers from './providers';

export const metadata = {
  title: 'FertPay: Spend crypto. Send fiat.',
  description: 'Pay anyone in naira using the Solana crypto you already own.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
