import { describe, expect, it } from 'vitest';
import { readTyped } from './typed';

describe('the converter’s box', () => {
  it('takes a bare number in the unit chosen, as before', () => { expect(readTyped('300', 'MW')).toEqual({ n: 300, u: 'MW' }); expect(readTyped('1,5', 'GW')).toEqual({ n: 1.5, u: 'GW' }); expect(readTyped('5', 'Mgal/d')).toEqual({ n: 5, u: 'Mgal/d' }); });
  it('takes a unit typed with it, whatever was chosen', () => {
    expect(readTyped('300 MW', 'GW')).toEqual({ n: 300, u: 'MW' }); expect(readTyped('3 million kWh', 'MW')).toEqual({ n: 3000, u: 'MWh' });
    expect(readTyped('5 million gallons a day', 'GW')).toEqual({ n: 5, u: 'Mgal/d' }); expect(readTyped('1.2 million tonnes of CO2 a year', 'GW')).toEqual({ n: 1.2, u: 'Mt' });
  });
  it('takes “million”, once', () => {
    expect(readTyped('5 million', 'Mgal/d')).toEqual({ n: 5, u: 'Mgal/d' }); expect(readTyped('5 million', 'gal/d')).toEqual({ n: 5e6, u: 'gal/d' }); expect(readTyped('1.2m', 't')).toEqual({ n: 1.2e6, u: 't' });
    expect(readTyped('1.2 million', 'Mt')).toEqual({ n: 1.2, u: 'Mt' }); expect(readTyped('5 million', 'kWh')).toEqual({ n: 5000, u: 'MWh' }); expect(readTyped('about 2 bn', 'kWh')).toEqual({ n: 2000, u: 'GWh' });
  });
  it('is not fooled by words', () => { for (const t of ['', 'lots', '0', '-4', 'five million', '5 apples', '12 34 x']) expect(readTyped(t, 'MW'), t).toBeNull(); });
});
