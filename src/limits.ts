import { DurableObject } from 'cloudflare:workers';

/** Counts one account's recent requests (PUB-04). One object per account, emptied when it goes quiet. */
export class Limits extends DurableObject<Env> {
  take(kind: string, max: number, seconds: number): boolean {
    const { kv } = this.ctx.storage;
    const now = Date.now();
    const recent = (kv.get<number[]>(kind) ?? []).filter(t => t > now - seconds * 1000);
    if (recent.length >= max) return false;
    kv.put(kind, [...recent, now]);
    void this.ctx.storage.setAlarm(now + seconds * 1000);
    return true;
  }

  override async alarm() {
    await this.ctx.storage.deleteAll();
  }
}
