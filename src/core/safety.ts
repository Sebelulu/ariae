/**
 * Fixed checks on free text. They favour showing help once too often over missing it,
 * so negations ("ikke ...") still match. Not a diagnosis and not AI.
 */
export type Danger = 'crisis' | 'emergency';

// Not \b: it treats æ, ø and å as non-letters, so /dø\b/ never matches "vil dø".
const crisis = [
  /selvmord/, /sj(ø|o)lvmord/, /suicid/, /kill myself/, /end my life/, /want to die/,
  /ta (mitt eget|mitt|eget) liv/, /ta livet (av|mitt|sitt)/, /ende (livet|mitt liv)/, /avslutte (livet|mitt liv)/,
  /(vil|ville|ønsker|ynskjer|lyst til|har lyst) (bare |å |a |berre )*(dø|døy)(?![a-zæøå])/,
  /(vil|orker|orkar|ønsker|ynskjer) (ikke|ikkje) (å )?(leve|leva)/, /(orker|orkar) (ikke|ikkje) mer/,
  /(ikke|ikkje) (vil|ønsker å|orker å) leve/, /skade meg( selv| sjølv)?/, /selvskad/, /sj(ø|o)lvskad/,
  /bedre (uten meg|om jeg var død)/, /skulle ønske jeg var død/,
];
const emergency = [
  /bryst ?smert/, /smerter? i brystet/, /vondt i brystet/, /press i brystet/, /trykk i brystet/, /chest pain/,
  /får (ikke|ikkje) (puste|pusta|puste|luft)/, /(tungt|vanskelig|vanskeleg|problemer med|vansker med) (for )?(å )?puste/,
  /pustevansk/, /pusteproblem/, /tungpust/, /tung pust/, /kortpust/, /åndenød/, /andpusten i ro/, /trouble breathing/,
  /hjerneslag/, /slagsymptom/, /skjevt? (ansikt|munn|smil)/, /(ansiktet|munnen) henger/, /lammelse/, /lammet/,
  /(snøvler|utydelig tale|klarer ikke (å )?(snakke|prate)|finner ikke ord)/,
];

const norm = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');

export function checkText(...texts: (string | null | undefined)[]): Danger | null {
  const t = texts.filter(Boolean).map((x) => norm(x!));
  // Crisis first: that screen shows 113 as well, so nothing is lost when both match.
  if (t.some((x) => crisis.some((r) => r.test(x)))) return 'crisis';
  if (t.some((x) => emergency.some((r) => r.test(x)))) return 'emergency';
  return null;
}

export const help = {
  emergency: { number: '113', label: 'Akutt fare for liv og helse' },
  urgent: { number: '116117', label: 'Legevakt, når det ikke kan vente til fastlegen' },
  talk: { number: '116123', label: 'Mental Helse, noen å snakke med' },
} as const;
