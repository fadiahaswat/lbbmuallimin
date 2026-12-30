import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

export function createMockBackend(overrides = {}) {
  const codeGsContent = fs.readFileSync(path.join(process.cwd(), 'google-apps-script/Code.gs'), 'utf8');

  // Buat In-Memory Mock Spreadsheet untuk menjalankan Code.gs secara nyata di memori
  function createMockSheet(name) {
    const grid = [];
    return {
      name,
      grid,
      getName: () => name,
      getLastRow: () => grid.length,
      getLastColumn: () => (grid.length > 0 ? Math.max(...grid.map((r) => r.length), 0) : 0),
      setTabColor: () => {},
      setFrozenRows: () => {},
      appendRow: (rowArr) => {
        grid.push([...rowArr]);
      },
      deleteRows: (start, count) => grid.splice(start - 1, count),
      deleteRow: (rowIndex1Based) => {
        grid.splice(rowIndex1Based - 1, 1);
      },
      getRange: (row1, col1, numRows = 1, numCols = 1) => ({
        setValues: (values2D) => {
          for (let r = 0; r < numRows; r++) {
            const targetRow = row1 - 1 + r;
            while (grid.length <= targetRow) grid.push([]);
            for (let c = 0; c < numCols; c++) {
              const targetCol = col1 - 1 + c;
              while (grid[targetRow].length <= targetCol) grid[targetRow].push('');
              grid[targetRow][targetCol] = values2D[r][c];
            }
          }
        },
        getValues: () => {
          const out = [];
          for (let r = 0; r < numRows; r++) {
            const srcRow = grid[row1 - 1 + r] || [];
            const rowOut = [];
            for (let c = 0; c < numCols; c++) {
              rowOut.push(srcRow[col1 - 1 + c] !== undefined ? srcRow[col1 - 1 + c] : '');
            }
            out.push(rowOut);
          }
          return out;
        },
        setBackground: () => {},
        setFontColor: () => {},
        setFontWeight: () => {},
        setFontFamily: () => {},
        setHorizontalAlignment: () => {},
      }),
    };
  }

  const mockSheetsMap = {};
  const mockSpreadsheet = {
    getName: () => 'Mock_LBB_Spreadsheet_2027',
    getSheetByName: (n) => mockSheetsMap[n] || null,
    insertSheet: (n) => {
      mockSheetsMap[n] = createMockSheet(n);
      return mockSheetsMap[n];
    },
    getSheets: () => Object.values(mockSheetsMap),
  };

  let mockDriveCounter = 0;
  const properties = new Map();
  const cache = new Map();
  const clock = overrides.Date || Date;
  const vmSandbox = {
    PropertiesService: { getScriptProperties: () => ({
      getProperty: key => properties.get(key) ?? null,
      setProperty: (key, value) => properties.set(key, String(value)),
      getProperties: () => Object.fromEntries(properties),
      deleteProperty: key => properties.delete(key),
    }) },
    CacheService: { getScriptCache: () => ({
      get(key) { const row = cache.get(key); return row && row.expiresAt > clock.now() ? row.value : null; },
      put(key, value, ttl) { cache.set(key, {value, expiresAt: clock.now() + ttl * 1000}); },
    }) },
    SpreadsheetApp: { getActiveSpreadsheet: () => mockSpreadsheet },
    LockService: {
      getScriptLock: () => ({
        waitLock: () => {},
        releaseLock: () => {},
      }),
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput: (str) => ({
        _content: str,
        setMimeType: function () {
          return this;
        },
        getContent: function () {
          return this._content;
        },
      }),
    },
    DriveApp: {
      getFoldersByName: () => ({ hasNext: () => false }),
      createFolder: () => ({
        getSharingAccess: () => 'PRIVATE',
        createFile: () => ({
          setSharing: () => {},
          getId: () => 'MOCK_DRIVE_ID_' + (++mockDriveCounter),
          getUrl: () => 'https://drive.google.com/file/d/MOCK_DRIVE_ID_' + (++mockDriveCounter) + '/view',
        }),
      }),
      Access: { ANYONE_WITH_LINK: 'ANYONE', PRIVATE: 'PRIVATE' },
      Permission: { VIEW: 'VIEW' },
    },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      DigestAlgorithm: { SHA_256: 'sha256' },
      Charset: { UTF_8: 'utf8' },
      computeDigest: (algorithm, value) => crypto.createHash(algorithm).update(value).digest(),
      base64EncodeWebSafe: bytes => Buffer.from(bytes).toString('base64url'),
      base64Decode: value => Buffer.from(value, 'base64'),
      base64Encode: value => Buffer.from(value).toString('base64'),
      newBlob: () => ({}),
    },
    console,
    Date,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    ...overrides,
  };

  vm.createContext(vmSandbox);
  vm.runInContext(codeGsContent, vmSandbox);

  return { vmSandbox, mockSpreadsheet };
}
