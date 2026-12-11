# FertPay: Spend crypto. Send fiat.

Pay anyone in their local currency using any eligible Solana token in your wallet, memecoins included. The recipient gets money in a bank account, not crypto.

Live demo: https://fertpay.vercel.app

Built during the hackathon (from 1 Dec 2026).

## Status (honest)
- Live: CoinGecko rates in 9 currencies, wallet scan of every Solana token, automatic eligibility checks, token safety checks, real Jupiter swap quotes, free transaction preflight simulation, and a real wallet-signed test swap confirmed on-chain.
- NOT live: bank payouts. They need a licensed payout partner and business onboarding. The app never shows a fake payout, a fake "verified" bank account, or a fake "payment complete".
- The test swap converts your token into USDC in your own wallet. It is not a payment.

## How CoinGecko API is used
- `/simple/price`: live fiat rates for USDC across NGN, GHS, KES, ZAR, USD, GBP, EUR, INR and PHP. This sets how much USDC the recipient amount needs.
- `/onchain/networks/solana/tokens/multi/{addresses}`: price, name, symbol and liquidity for every token found in the connected wallet, so eligibility is decided automatically with no hand-picked list.
- `/onchain/networks/solana/tokens/{address}` and `/info`: liquidity, volume and top-holder concentration in the plain-language safety check.
- A "swap cost vs market" figure compares Jupiter's real route against the CoinGecko price. CoinGecko prices are never used as executable prices.

## How Solana is used
- Wallet connection through Solana Wallet Adapter (Phantom, Solflare, Backpack).
- The server scans the wallet through Solana RPC, covering SOL, SPL tokens and Token-2022 tokens.
- Token mint data is read on-chain (decimals, mint authority, freeze authority, Token-2022 extensions). Tokens with transfer fees, hooks or similar features are blocked.
- Real swap routes and transactions come from Jupiter Swap V2.
- Every transaction is simulated with `simulateTransaction` before the user signs it.
- The user signs in their own wallet. FertPay never holds keys. The result is confirmed independently with `getSignatureStatuses`.

## Run it
1. Fork the repo and import it into Vercel (free Hobby plan).
2. Add environment variables (see `.env.example`): `COINGECKO_API_KEY`, `COINGECKO_PLAN` (`demo` or `pro`), optional `JUPITER_API_KEY`, optional `SOLANA_RPC_URL`.
3. Deploy.

## Screenshots
See the `screenshots` folder.

Market data by [CoinGecko](https://www.coingecko.com). Swap routes by Jupiter.
