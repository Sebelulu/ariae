import { describe, expect, it } from 'vitest';
import { newRecoveryCode, normaliseCode, openBackup, sealBackup } from '../src/core/backup';
import { med, nodeCrypto, testRepo } from './helpers';
import { migrate } from '../src/data/schema';

async function filled() {
  const { repo, db } = await testRepo();
  await repo.saveProfile({ normalDay: 'Rolig', onboardingDone: true });
  await repo.saveCondition({ id: 'c1', name: 'Testsykdom A', code: null, diagnosed: '2019', status: 'remission', profileVersion: null });
  await repo.saveCondition({ id: 'c2', name: 'Testsykdom B', code: null, diagnosed: null, status: 'active', profileVersion: null });
  await repo.saveMedicine(med({ conditionIds: ['c1', 'c2'] }));
  await repo.saveSymptom({ id: 's1', name: 'Stivhet', normalDay: 2, badDay: 7 });
  await repo.saveSymptom({ id: 's2', name: 'Trøtthet', normalDay: null, badDay: null });
  await repo.saveCheckIn({ date: '2026-05-01', at: 'a', overall: null, scores: { s1: 0 }, notes: 'Æøå 🙂',
    newSymptoms: [{ id: 'n1', name: 'Hodepine', started: 'i går', severity: 4 }] });
  await repo.logDose({ medicineId: 'm1', plannedAt: '2026-05-01T08:00', status: 'late', loggedAt: 'b', injectionSite: null, brand: null });
  return { repo, db };
}

describe('records', () => {
  it('keeps "not answered" apart from zero', async () => {
    const [c] = await (await filled()).repo.checkIns('2026-05-01', '2026-05-01');
    expect(c.overall).toBeNull();
    expect(c.scores).toEqual({ s1: 0 });
    expect(c.newSymptoms[0].name).toBe('Hodepine');
  });
  it('one medicine can treat two conditions, and survives one being removed', async () => {
    const { repo } = await filled();
    expect((await repo.medicines())[0].conditionIds.sort()).toEqual(['c1', 'c2']);
    await repo.remove('conditions', 'c1');
    expect((await repo.medicines())[0].conditionIds).toEqual(['c2']);
  });
  it('editing a medicine keeps its dose history', async () => {
    const { repo } = await filled();
    await repo.saveMedicine(med({ dose: '2 tabletter' }));
    expect(await repo.doseEvents('2026')).toHaveLength(1);
  });
  it('editing a check-in replaces it', async () => {
    const { repo } = await filled();
    await repo.saveCheckIn({ date: '2026-05-01', at: 'c', overall: 3, scores: {}, notes: null, newSymptoms: [] });
    expect(await repo.checkIns('2026-05-01', '2026-05-01')).toEqual([
      { date: '2026-05-01', at: 'c', overall: 3, scores: {}, notes: null, newSymptoms: [] }]);
  });
  it('rolls back a failed write and keeps working, also when writes overlap', async () => {
    const { repo } = await filled();
    const bad = repo.saveCheckIn({ date: '2026-05-02', at: 'x', overall: 1, scores: { missing: 3 }, notes: null, newSymptoms: [] });
    const good = repo.saveCheckIn({ date: '2026-05-03', at: 'x', overall: 1, scores: {}, notes: null, newSymptoms: [] });
    await expect(bad).rejects.toThrow();
    await good;
    expect((await repo.checkIns('2026-05-02', '2026-05-03')).map((c) => c.date)).toEqual(['2026-05-03']);
  });
  it('migrating twice is harmless, and a newer database is refused', async () => {
    const { db } = await filled();
    await migrate(db);
    await db.exec('PRAGMA user_version = 99');
    await expect(migrate(db)).rejects.toThrow(/nyere/);
  });
});

describe('backup', () => {
  it('restores everything on a new phone', async () => {
    const { repo } = await filled();
    const code = newRecoveryCode(nodeCrypto);
    const file = await sealBackup(await repo.dump(), code, nodeCrypto);
    expect(Buffer.from(file).toString('latin1')).not.toMatch(/Testsykdom|Stivhet/);
    const other = (await testRepo()).repo;
    await other.saveAllergy({ id: 'old', substance: 'skal bort', reaction: null });
    await other.restore(await openBackup(file, code.toLowerCase().replaceAll('-', ' '), nodeCrypto));
    expect(await other.dump()).toEqual(await repo.dump());
  });
  it('refuses a wrong code, a damaged file and other files', async () => {
    const { repo } = await filled();
    const code = newRecoveryCode(nodeCrypto);
    const file = await sealBackup(await repo.dump(), code, nodeCrypto);
    await expect(openBackup(file, newRecoveryCode(nodeCrypto), nodeCrypto)).rejects.toThrow(/passer ikke/);
    await expect(openBackup(file, 'kort', nodeCrypto)).rejects.toThrow(/32 tegn/);
    const damaged = file.slice(); damaged[damaged.length - 20] ^= 1;
    await expect(openBackup(damaged, code, nodeCrypto)).rejects.toThrow(/passer ikke/);
    await expect(openBackup(new Uint8Array(40), code, nodeCrypto)).rejects.toThrow(/ikke en sikkerhetskopi/);
  });
  it('a bad restore leaves the old data in place', async () => {
    const { repo } = await filled();
    const before = await repo.dump();
    const bad = structuredClone(before);
    bad.tables.dose_events[0].medicine_id = 'missing';
    await expect(repo.restore(bad)).rejects.toThrow();
    expect(await repo.dump()).toEqual(before);
  });
  it('codes tolerate look-alike letters', () => {
    expect(normaliseCode('OIL0'.repeat(8))).toBe('0110'.repeat(8));
    expect(normaliseCode('U'.repeat(32))).toBeNull();
  });
});
