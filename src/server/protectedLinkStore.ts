import fs from 'node:fs';
import path from 'node:path';
import type { LinkPurpose } from '../engine/protectedLinks';

export const STORE_SCHEMA_VERSION = 1;

export interface StoredProtectionLink {
  schemaVersion: 1;
  id: string;
  destinationUrl: string;
  institutionId: string;
  purpose: LinkPurpose;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  revokedBy: string | null;
  demoFixture: boolean;
  note?: string;
}

export interface StoreFile {
  schemaVersion: 1;
  updatedAt: string;
  links: StoredProtectionLink[];
}

/**
 * Small single-process persistence layer for the hackathon build. Writes are
 * atomic (temp file + rename) and the schema is versioned so the JSON file can
 * be migrated to a SQL/Postgres store later. See docs/V2_MOBILE_LINKS.md.
 */
export class ProtectionLinkStore {
  private readonly filePath: string;
  private links = new Map<string, StoredProtectionLink>();

  constructor(filePath: string) {
    this.filePath = path.resolve(filePath);
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) return;
    const raw = fs.readFileSync(this.filePath, 'utf8');
    if (!raw.trim()) return;
    const parsed = JSON.parse(raw) as Partial<StoreFile>;
    if (parsed.schemaVersion !== STORE_SCHEMA_VERSION || !Array.isArray(parsed.links)) {
      throw new Error(
        `Unsupported protected-link store at ${this.filePath}. Expected schemaVersion ${STORE_SCHEMA_VERSION}.`
      );
    }
    for (const link of parsed.links) {
      if (!link || typeof link.id !== 'string' || typeof link.destinationUrl !== 'string') {
        throw new Error(`Corrupt protected-link entry in ${this.filePath}.`);
      }
      this.links.set(link.id, {
        ...link,
        schemaVersion: 1,
        revokedAt: link.revokedAt ?? null,
        revokedBy: link.revokedBy ?? null,
        demoFixture: Boolean(link.demoFixture),
      });
    }
  }

  private persist(): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const payload: StoreFile = {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      links: Array.from(this.links.values()),
    };
    const tempPath = `${this.filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tempPath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
    try {
      fs.renameSync(tempPath, this.filePath);
    } catch {
      // Windows can refuse a rename over an existing file in rare lock cases.
      fs.copyFileSync(tempPath, this.filePath);
      fs.unlinkSync(tempPath);
    }
  }

  get(id: string): StoredProtectionLink | null {
    return this.links.get(id) ?? null;
  }

  has(id: string): boolean {
    return this.links.has(id);
  }

  list(): StoredProtectionLink[] {
    return Array.from(this.links.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  create(link: StoredProtectionLink): StoredProtectionLink {
    if (this.links.has(link.id)) {
      throw new Error('Protected link id already exists.');
    }
    this.links.set(link.id, link);
    this.persist();
    return link;
  }

  revoke(id: string, revokedBy: string, revokedAt: string): StoredProtectionLink | null {
    const existing = this.links.get(id);
    if (!existing) return null;
    if (existing.revokedAt) return existing;
    const updated: StoredProtectionLink = {
      ...existing,
      revokedAt,
      revokedBy,
    };
    this.links.set(id, updated);
    this.persist();
    return updated;
  }
}
