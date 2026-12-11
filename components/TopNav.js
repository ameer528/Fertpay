import Link from 'next/link';
import WalletButton from './WalletButton';

export default function TopNav() {
  return (
    <nav className="nav">
      <Link href="/" className="logo">Fert<span>Pay</span></Link>
      <WalletButton />
    </nav>
  );
    }
