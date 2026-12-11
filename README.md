# FertPay: Spend crypto. Send fiat.

Pay anyone in Nigeria in naira using the Solana crypto you already own. The recipient gets money in their bank account, not crypto.

## Status (honest)
- ✅ Live CoinGecko prices in NGN (SOL, USDC, BONK)
- ✅ Real Solana wallet connection (Phantom, Solflare, Backpack)
- ✅ Real on-chain wallet balances
- ✅ Token safety check: liquidity, volume, mint/freeze authority, holder concentration
- ⏳ Executable swap quote (Jupiter): next phase
- ❌ NGN bank payouts: NOT live. Needs a licensed payout partner (e.g. Yellow Card) and business onboarding. The app never shows a fake payout.

## How CoinGecko API is used
- `/simple/price` with `vs_currencies=ngn`: live naira prices and the market-rate estimate for how much crypto covers the naira amount.
- `/onchain/networks/solana/tokens/{address}` and `/info`: pool liquidity, 24h volume, mint/freeze authority and top-holder concentration, shown as a plain-language safety check before a token can be used.
- CoinGecko prices are labelled as estimates, never as executable prices.

## How Solana is used
- Users connect a Solana wallet (Wallet Standard via Solana Wallet Adapter).
- The server reads real SOL and SPL token balances (USDC, BONK) via Solana RPC.
- Tokens are identified by mint address from a controlled allowlist.

## Run it
1. Fork the repo and import it into Vercel (free Hobby plan).
2. Add environment variables (see `.env.example`): `COINGECKO_API_KEY`, `COINGECKO_PLAN` (`demo` or `pro`), optional `SOLANA_RPC_URL`.
3. Deploy.

Market data by [CoinGecko](https://www.coingecko.com).
