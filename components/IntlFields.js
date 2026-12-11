'use client';

// Extra bank details needed for US, UK and European payouts.
export default function IntlFields({ currency, value, onChange }) {
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });
  const up = (k) => (e) => onChange({ ...value, [k]: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') });
  const digits = (k, n) => (e) => onChange({ ...value, [k]: e.target.value.replace(/\D/g, '').slice(0, n) });

  return (
    <>
      {currency === 'usd' && (
        <>
          <label htmlFor="i-route">Routing number (ABA, 9 digits)</label>
          <input id="i-route" inputMode="numeric" value={value.routing} onChange={digits('routing', 9)} />
          <label htmlFor="i-type">Account type</label>
          <select id="i-type" value={value.accountType} onChange={set('accountType')}>
            <option value="checking">Checking</option>
            <option value="depository">Savings / depository</option>
          </select>
        </>
      )}
      {currency === 'gbp' && (
        <>
          <label htmlFor="i-sort">Sort code (6 digits, no dashes)</label>
          <input id="i-sort" inputMode="numeric" value={value.routing} onChange={digits('routing', 6)} />
          <label htmlFor="i-type">Account type</label>
          <select id="i-type" value={value.accountType} onChange={set('accountType')}>
            <option value="personal">Personal</option>
            <option value="corporate">Business</option>
          </select>
        </>
      )}
      <label htmlFor="i-swift">{currency === 'gbp' ? 'SWIFT / BIC (optional)' : 'Bank SWIFT / BIC code'}</label>
      <input id="i-swift" maxLength={11} value={value.swift} onChange={up('swift')} />

      <p className="muted" style={{ marginTop: 14 }}>
        Banks in the US, UK and Europe also need the recipient's home address.
      </p>
      <label htmlFor="i-street">Street address</label>
      <input id="i-street" placeholder="e.g. 12 Baker Street" value={value.street} onChange={set('street')} />
      <label htmlFor="i-city">City</label>
      <input id="i-city" value={value.city} onChange={set('city')} />
      <label htmlFor="i-post">Postal / ZIP code</label>
      <input id="i-post" maxLength={12} value={value.postal} onChange={set('postal')} />
      <label htmlFor="i-country">Country (2 letters, e.g. DE, FR, GB, US)</label>
      <input
        id="i-country"
        maxLength={2}
        value={value.country}
        onChange={(e) => onChange({ ...value, country: e.target.value.toUpperCase().replace(/[^A-Z]/g, '') })}
      />
    </>
  );
    }
