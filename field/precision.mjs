// The historical scorer is frozen. Apply the same numerical limits to the
// current review and both workbook fits, without changing any row decisions.
import {fit as recordedFit} from '../audit.mjs';

export const receiptPlaces = 10;
const step = 10 ** -receiptPlaces;
const relative = 1e-12;

export function fit(rows, accept) {
  const result = recordedFit(rows, accept);
  if (result.slope == null) return result;
  const points = result.groups.filter(p => p.n);
  const maxY = Math.max(...points.map(p => p.y));
  // Centring two arrays of decimal constants can leave a small positive
  // covariance. An exactly horizontal line has a known intercept and no g.
  if (points.every(p => p.y === maxY))
    return {...result, slope: 0, intercept: maxY, g: null};

  const avg = fn => points.reduce((sum, p) => sum + fn(p), 0) / points.length;
  const meanX = avg(p => p.x);
  const spreadX = Math.sqrt(avg(p => (p.x - meanX) ** 2));
  const m = result.slope;
  // |m| times the population SD of the represented lengths is the RMS
  // change in fitted T² about its mean. Check that signal on the same
  // scale as the stored points. These are numerical, not instrument, limits.
  const resolved = m > step && m * step < 4 * Math.PI ** 2 &&
    spreadX > relative * meanX && m * spreadX > Math.max(step, relative * maxY);
  return resolved ? result : {...result, g: null};
}

// Standard spreadsheet functions only. The count column masks held lengths
// so a faraway excluded point cannot make a short fitted range look wider.
export function planFormulas(row, end) {
  const counts = row === 8 ? 'C12:C' + end : 'E12:E' + end;
  const y = row === 8 ? 'D12:D' + end : 'F12:F' + end;
  const x = 'B12:B' + end, m = 'D' + row, k = 'C' + row;
  const flat = 'MAX(' + y + ')=MIN(' + y + ')';
  const mean = 'AVERAGEIF(' + counts + ',">0",' + x + ')';
  const spread = 'SQRT(SUMPRODUCT(--(' + counts + '>0),(' + x + '-' + mean + ')^2)/' + k + ')';
  const unit = '1E-' + receiptPlaces, rel = '1E-12';
  const resolved = 'AND(' + m + '>' + unit + ',' + m + '*' + unit + '<4*PI()^2,' +
    spread + '>' + rel + '*' + mean + ',' + m + '*' + spread +
    '>MAX(' + unit + ',' + rel + '*MAX(' + y + ')))';
  return {
    slope: 'IF(' + k + '>=3,IF(' + flat + ',0,SLOPE(' + y + ',' + x + ')),"")',
    intercept: 'IF(' + k + '>=3,IF(' + flat + ',MAX(' + y + '),INTERCEPT(' + y + ',' + x + ')),"")',
    g: 'IF(ISNUMBER(' + m + '),IF(' + resolved + ',4*PI()^2/' + m + ',""),"")',
  };
}
