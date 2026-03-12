import { getDb } from '../db.js';
import { randomUUID, createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';

export type DocumentType =
  | 'investment_memo'
  | 'lease'
  | 'appraisal'
  | 'k1'
  | 'ppm'
  | 'draft'
  | 'market_report'
  | 'market_data'
  | 'alert'
  | 'subscription'
  | 'other';

export interface Document {
  document_id: string;
  type: DocumentType;
  fund_id?: string;
  property_id?: string;
  title: string;
  source_url?: string;
  file_path?: string;
  hash_sha256?: string;
  metadata_json: string;
  created_at: string;
  updated_at: string;
}

export class DocumentsDao {
  create(doc: {
    type: DocumentType;
    title: string;
    fundId?: string;
    propertyId?: string;
    sourceUrl?: string;
    filePath?: string;
    metadata?: Record<string, unknown>;
  }): string {
    const docId = `doc_${randomUUID()}`;
    let hash: string | null = null;
    if (doc.filePath && existsSync(doc.filePath)) {
      const content = readFileSync(doc.filePath);
      hash = createHash('sha256').update(content).digest('hex');
    }

    getDb()
      .prepare(`
        INSERT INTO documents (document_id, type, fund_id, property_id, title,
          source_url, file_path, hash_sha256, metadata_json)
        VALUES (@document_id, @type, @fund_id, @property_id, @title,
          @source_url, @file_path, @hash_sha256, @metadata_json)
      `)
      .run({
        document_id: docId,
        type: doc.type,
        fund_id: doc.fundId ?? null,
        property_id: doc.propertyId ?? null,
        title: doc.title,
        source_url: doc.sourceUrl ?? null,
        file_path: doc.filePath ?? null,
        hash_sha256: hash,
        metadata_json: JSON.stringify(doc.metadata ?? {}),
      });
    return docId;
  }

  findById(docId: string): Document | undefined {
    return getDb()
      .prepare('SELECT * FROM documents WHERE document_id = ?')
      .get(docId) as Document | undefined;
  }

  findByType(type: DocumentType, fundId?: string): Document[] {
    if (fundId) {
      return getDb()
        .prepare('SELECT * FROM documents WHERE type = ? AND fund_id = ? ORDER BY created_at DESC')
        .all(type, fundId) as Document[];
    }
    return getDb()
      .prepare('SELECT * FROM documents WHERE type = ? ORDER BY created_at DESC')
      .all(type) as Document[];
  }

  search(query: {
    type?: DocumentType;
    fundId?: string;
    propertyId?: string;
    titleLike?: string;
    limit?: number;
  }): Document[] {
    const conditions: string[] = ['1=1'];
    const params: Record<string, unknown> = {};

    if (query.type) { conditions.push('type = @type'); params.type = query.type; }
    if (query.fundId) { conditions.push('fund_id = @fund_id'); params.fund_id = query.fundId; }
    if (query.propertyId) { conditions.push('property_id = @property_id'); params.property_id = query.propertyId; }
    if (query.titleLike) {
      conditions.push('LOWER(title) LIKE @title');
      params.title = `%${query.titleLike.toLowerCase()}%`;
    }

    const limit = query.limit ?? 50;
    return getDb()
      .prepare(`SELECT * FROM documents WHERE ${conditions.join(' AND ')} ORDER BY created_at DESC LIMIT ${limit}`)
      .all(params) as Document[];
  }
}

export const documentsDao = new DocumentsDao();
