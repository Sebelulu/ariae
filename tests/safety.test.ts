import { expect, it } from 'vitest';
import { checkText } from '../src/core/safety';

it.each(['Jeg vil ikke leve lenger', 'tenker på SELVMORD', 'har lyst til å dø', 'orker ikke mer', 'eg vil døy',
  'jeg vil bare dø', 'vil skade meg selv', 'å ta mitt eget liv', 'I want to die'])('crisis: %s', (t) => expect(checkText(t)).toBe('crisis'));
it.each(['Brystsmerter siden i går', 'vondt  i brystet', 'får ikke puste', 'tungt å puste', 'skjevt ansikt', 'har åndenød'])(
  'emergency: %s', (t) => expect(checkText(t)).toBe('emergency'));
it.each(['Stiv i ryggen om morgenen', 'Litt sliten, sov dårlig', 'døgnrytmen er av', 'vil døgne litt mindre', 'vondt i kneet', ''])(
  'neither: %s', (t) => expect(checkText(t)).toBeNull());
it('checks every field and puts crisis first', () => {
  expect(checkText(null, 'fin dag', 'brystsmerter')).toBe('emergency');
  expect(checkText('brystsmerter', 'selvmordstanker')).toBe('crisis');
});
