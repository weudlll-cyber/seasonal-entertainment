// ============================================================
// File:        FairPriceTable.jsx
// Path:        client/src/prices/FairPriceTable.jsx
// Project:     Seasonal Entertainment
// Description: The "Fair price" table of /info/prices, as the price bot's /value works it out
//              (fairPrice.js): each season's actual and fair price, how far apart they are,
//              under- or overpriced, and its rank by that distance (only the number, no
//              recommending words; decided 2026-10-23), with a line under the table saying what
//              the rank shows, information only, not financial advice (the Disclaimer). Without
//              the mining rates it says they are not available.
// ============================================================

import { Panel } from '@seasonal/kit/react';
import { Link } from 'react-router';
import { DISCLAIMER_PATH } from '@seasonal-entertainment/shared/disclaimer.js';
import '../components/NotAdvice.css';
import { fairTable } from './fairPrice.js';
import { NAME_OF, formatUsd } from './priceFormat.js';

const signed = (pct) => `${pct > 0 ? '+' : pct < 0 ? '−' : '±'}${Math.abs(pct).toFixed(0)} %`;

// actual: { season: price }; rates: { season: tokens mined per hour }, or null.
export default function FairPriceTable({ actual, rates }) {
  const rows = rates ? fairTable(actual, rates) : [];
  return (
    <Panel look="plain" scroll={false} className="prices__section" level={2} title="Fair price">
      {!rates ? (
        <p role="status">The mining rates are not available, so there is no fair price.</p>
      ) : (
        <>
          <p>
            A season mined at half the rate is worth twice as much: fair price = K ÷ mining rate,
            with K = average market price ÷ average of 1 ÷ mining rate over the priced seasons.
          </p>
          {/* Wider than a phone: it scrolls sideways, with a shade where more is (base.css);
              focusable, so the keyboard can scroll it. */}
          <div
            className="fair-table__scroll scroll-hint"
            role="group"
            aria-label="Fair price table"
            tabIndex={0}
          >
            <table className="fair-table">
              <thead>
                <tr>
                  <th scope="col">Season</th>
                  <th scope="col">Actual</th>
                  <th scope="col">Fair</th>
                  <th scope="col">Deviation</th>
                  <th scope="col">Price</th>
                  <th scope="col">Rank (vs. fair price)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.season}>
                    <th scope="row">{NAME_OF[row.season]}</th>
                    <td>{formatUsd(row.actual)}</td>
                    <td>{formatUsd(row.fair)}</td>
                    <td>{signed(row.deviation)}</td>
                    <td className={row.underpriced ? 'price-change--up' : 'price-change--down'}>
                      {row.underpriced ? 'underpriced' : 'overpriced'}
                    </td>
                    <td>{row.rank}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="not-advice">
            The rank only shows how far each price is below or above its calculated fair price.
            Information only — <Link to={DISCLAIMER_PATH}>not financial advice</Link>.
          </p>
        </>
      )}
    </Panel>
  );
}
