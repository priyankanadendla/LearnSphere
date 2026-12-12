'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const FORMAT = 'learnsphere-json-store';
const VERSION = 1;

class StoreError extends Error {
  constructor(message, code, details = {}) {
    super(message);
    this.name = 'StoreError';
    this.code = code;
    Object.assign(this, details);
  }
}

function checksum(data) {
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

function clone(value) {
  return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

function isEnvelope(value) {
  return Boolean(value && typeof value === 'object' &&
    value.format === FORMAT && value.version === VERSION &&
    Number.isInteger(value.revision) && value.revision >= 0 &&
    typeof value.checksum === 'string' && Object.hasOwn(value, 'data'));
}

function decodeDocument(document) {
  if (isEnvelope(document)) {
    const actual = checksum(document.data);
    if (actual !== document.checksum) {
      throw new StoreError('Stored data checksum does not match', 'CHECKSUM_MISMATCH', {
        expected: document.checksum,
        actual
      });
    }
    return { data: document.data, revision: document.revision, legacy: false };
  }
  if (document && typeof document === 'object' && !Array.isArray(document)) {
    return { data: document, revision: 0, legacy: true };
  }
  throw new StoreError('Store document must contain a JSON object', 'INVALID_DOCUMENT');
}

class JsonStore {
  constructor(filePath, options = {}) {
    if (typeof filePath !== 'string' || filePath.trim() === '') {
      throw new TypeError('filePath must be a non-empty string');
    }
    this.filePath = path.resolve(filePath);
    this.backupPath = options.backupPath
      ? path.resolve(options.backupPath)
      : this.filePath + '.bak';
    this.validate = typeof options.validate === 'function' ? options.validate : null;
    this.initialData = clone(options.initialData || {});
    this.queue = Promise.resolve();
    this.maxBytes = Number.isInteger(options.maxBytes) && options.maxBytes > 0
      ? options.maxBytes : 10 * 1024 * 1024;
  }

  _enqueue(operation) {
    const result = this.queue.then(operation);
    this.queue = result.catch(() => undefined);
    return result;
  }

  _validate(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new StoreError('Store data must be a JSON object', 'INVALID_DATA');
    }
    if (this.validate) {
      const result = this.validate(clone(data));
      if (result === false) {
        throw new StoreError('Store data failed validation', 'VALIDATION_FAILED');
      }
    }
  }

  async _readFile(filePath) {
    let raw;
    try {
      raw = await fs.readFile(filePath, 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      throw error;
    }
    if (Buffer.byteLength(raw, 'utf8') > this.maxBytes) {
      throw new StoreError('Store file exceeds configured size limit', 'SIZE_LIMIT');
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      throw new StoreError('Store file contains invalid JSON', 'INVALID_JSON', {
        cause: error.message
      });
    }
    return decodeDocument(parsed);
  }

  async _writeAtomic(data, revision, keepBackup = true) {
    this._validate(data);
    const envelope = {
      format: FORMAT,
      version: VERSION,
      revision,
      updatedAt: new Date().toISOString(),
      checksum: checksum(data),
      data
    };
    const serialized = JSON.stringify(envelope, null, 2) + '\n';
    if (Buffer.byteLength(serialized, 'utf8') > this.maxBytes) {
      throw new StoreError('New store document exceeds configured size limit', 'SIZE_LIMIT');
    }
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    const temporary = this.filePath + '.' + process.pid + '.' + crypto.randomBytes(8).toString('hex') + '.tmp';
    let handle;
    try {
      handle = await fs.open(temporary, 'wx', 0o600);
      await handle.writeFile(serialized, 'utf8');
      await handle.sync();
      await handle.close();
      handle = null;
      if (keepBackup) {
        try {
          await fs.copyFile(this.filePath, this.backupPath);
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }
      }
      await fs.rename(temporary, this.filePath);
    } catch (error) {
      if (handle) await handle.close().catch(() => undefined);
      await fs.unlink(temporary).catch(() => undefined);
      throw error;
    }
    return { data: clone(data), revision, checksum: envelope.checksum };
  }

  async _loadOrInitialize() {
    const current = await this._readFile(this.filePath);
    if (current) {
      this._validate(current.data);
      return current;
    }
    this._validate(this.initialData);
    const created = await this._writeAtomic(this.initialData, 0, false);
    return { data: created.data, revision: 0, legacy: false };
  }

  read() {
    return this._enqueue(async () => {
      const current = await this._loadOrInitialize();
      return clone(current.data);
    });
  }

  snapshot() {
    return this._enqueue(async () => {
      const current = await this._loadOrInitialize();
      return {
        data: clone(current.data),
        revision: current.revision,
        legacy: current.legacy,
        checksum: checksum(current.data)
      };
    });
  }

  replace(nextData, options = {}) {
    return this._enqueue(async () => {
      const current = await this._loadOrInitialize();
      if (options.expectedRevision !== undefined &&
          options.expectedRevision !== current.revision) {
        throw new StoreError('Store revision changed before replacement', 'REVISION_CONFLICT', {
          expectedRevision: options.expectedRevision,
          actualRevision: current.revision
        });
      }
      this._validate(nextData);
      return this._writeAtomic(clone(nextData), current.revision + 1);
    });
  }

  update(mutator, options = {}) {
    if (typeof mutator !== 'function') throw new TypeError('mutator must be a function');
    return this._enqueue(async () => {
      const current = await this._loadOrInitialize();
      if (options.expectedRevision !== undefined &&
          options.expectedRevision !== current.revision) {
        throw new StoreError('Store revision changed before update', 'REVISION_CONFLICT', {
          expectedRevision: options.expectedRevision,
          actualRevision: current.revision
        });
      }
      const draft = clone(current.data);
      const returned = await mutator(draft, { revision: current.revision });
      const nextData = returned === undefined ? draft : returned;
      this._validate(nextData);
      return this._writeAtomic(clone(nextData), current.revision + 1);
    });
  }

  verify() {
    return this._enqueue(async () => {
      const current = await this._readFile(this.filePath);
      if (!current) return { valid: false, exists: false, reason: 'MISSING' };
      this._validate(current.data);
      return {
        valid: true,
        exists: true,
        revision: current.revision,
        legacy: current.legacy,
        checksum: checksum(current.data)
      };
    });
  }

  recover() {
    return this._enqueue(async () => {
      let backup;
      try {
        backup = await this._readFile(this.backupPath);
      } catch (error) {
        return { recovered: false, reason: error.code || 'BACKUP_UNREADABLE' };
      }
      if (!backup) return { recovered: false, reason: 'BACKUP_MISSING' };
      this._validate(backup.data);
      const restored = await this._writeAtomic(backup.data, backup.revision + 1, false);
      return { recovered: true, revision: restored.revision, checksum: restored.checksum };
    });
  }
}

module.exports = { JsonStore, StoreError, checksum, decodeDocument };
