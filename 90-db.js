/* db.js — IndexedDB persistence + in-memory mirror + sync outbox (offline-first). */
(function (root) {
  'use strict';
  var Core = root.Core;

  var STORES = ['users', 'patients', 'medical', 'progress', 'consents', 'services', 'prices', 'packages',
    'freezes', 'usage', 'adj', 'appointments', 'invoices', 'lines', 'installments', 'payments',
    'expenses', 'closures', 'reminders', 'templates', 'notifications', 'audit', 'outbox', 'reports', 'meta'];

  var DBNAME = 'alburg_clinic';
  var DBVER = 1;
  var _db = null;

  var DB = {
    ready: false,
    data: {},
    pendingSync: 0,

    open: function () {
      return new Promise(function (resolve, reject) {
        var req = indexedDB.open(DBNAME, DBVER);
        req.onupgradeneeded = function (e) {
          var db = e.target.result;
          STORES.forEach(function (s) {
            if (!db.objectStoreNames.contains(s)) {
              var os = db.createObjectStore(s, { keyPath: s === 'meta' ? 'k' : s === 'outbox' ? 'seq' : 'id' });
              if (s === 'outbox') os.createIndex('at', 'at');
            }
          });
        };
        req.onsuccess = function (e) { _db = e.target.result; resolve(_db); };
        req.onerror = function () { reject(req.error); };
      });
    },

    loadAll: function () {
      var self = this;
      return new Promise(function (resolve, reject) {
        var tx = _db.transaction(STORES, 'readonly');
        var left = STORES.length;
        STORES.forEach(function (s) {
          var out = [];
          var r = tx.objectStore(s).openCursor();
          r.onsuccess = function (e) {
            var c = e.target.result;
            if (c) { out.push(c.value); c.continue(); }
            else {
              self.data[s] = out;
              if (--left === 0) resolve();
            }
          };
          r.onerror = function () { reject(r.error); };
        });
      });
    },

    init: function () {
      var self = this;
      return this.open().then(function () { return self.loadAll(); }).then(function () {
        self.ready = true;
        self.pendingSync = (self.data.outbox || []).length;
        return self;
      });
    },

    _tx: function (store, mode) {
      return _db.transaction(store, mode).objectStore(store);
    },

    /* upsert into memory + IndexedDB; opts.silent skips outbox */
    put: function (store, obj, opts) {
      opts = opts || {};
      if (!obj.id && store !== 'meta' && store !== 'outbox') obj.id = Core.uid(store.slice(0, 3));
      var arr = this.data[store] || (this.data[store] = []);
      var i = -1;
      for (var k = 0; k < arr.length; k++) {
        var same = store === 'meta' ? arr[k].k === obj.k : arr[k].id === obj.id;
        if (same) { i = k; break; }
      }
      if (i > -1) arr[i] = obj; else arr.push(obj);
      try {
        var os = this._tx(store, 'readwrite');
        os.put(JSON.parse(JSON.stringify(obj)));
      } catch (e) { /* memory still holds it */ }
      if (!opts.silent) this.enqueue(store, obj.id, opts.op || 'upsert');
      return obj;
    },

    putMany: function (store, list, opts) {
      var self = this;
      list.forEach(function (o) { self.put(store, o, opts); });
      return list;
    },

    del: function (store, id, opts) {
      opts = opts || {};
      this.data[store] = (this.data[store] || []).filter(function (o) { return o.id !== id; });
      try { this._tx(store, 'readwrite').delete(id); } catch (e) {}
      if (!opts.silent) this.enqueue(store, id, 'delete');
    },

    get: function (store, id) {
      return (this.data[store] || []).filter(function (o) { return o.id === id; })[0] || null;
    },
    all: function (store) { return this.data[store] || []; },
    where: function (store, fn) { return (this.data[store] || []).filter(fn); },
    first: function (store, fn) { return (this.data[store] || []).filter(fn)[0] || null; },

    /* meta (settings) */
    meta: function (k, dflt) {
      var m = this.first('meta', function (x) { return x.k === k; });
      return m ? m.v : dflt;
    },
    setMeta: function (k, v) {
      this.put('meta', { k: k, v: v }, { silent: true });
    },

    /* sync outbox — the queue that Supabase will drain later */
    enqueue: function (store, id, op) {
      var item = { op: op, store: store, id: id, at: Core.now() };
      var arr = this.data.outbox || (this.data.outbox = []);
      var seq = (arr.length ? arr[arr.length - 1].seq : 0) + 1;
      item.seq = seq;
      arr.push(item);
      this.pendingSync = arr.length;
      try { this._tx('outbox', 'readwrite').put(item); } catch (e) {}
      if (root.Sync) root.Sync.notify();
    },

    clearOutbox: function () {
      this.data.outbox = [];
      this.pendingSync = 0;
      try { this._tx('outbox', 'readwrite').clear(); } catch (e) {}
    },

    log: function (actor, action, entity, entityId, meta) {
      this.put('audit', {
        id: Core.uid('aud'), actorId: actor ? actor.id : null, actorName: actor ? actor.name : 'النظام',
        action: action, entity: entity, entityId: entityId || null, at: Core.now(), meta: meta || null
      }, { op: 'append' });
    },

    notifyUser: function (userId, type, title, body, entity, entityId) {
      this.put('notifications', {
        id: Core.uid('ntf'), userId: userId, type: type, title: title, body: body,
        entity: entity || null, entityId: entityId || null, createdAt: Core.now(), readAt: null
      }, { op: 'append' });
    },

    wipe: function () {
      var self = this;
      return new Promise(function (resolve) {
        var tx = _db.transaction(STORES, 'readwrite');
        STORES.forEach(function (s) { tx.objectStore(s).clear(); });
        tx.oncomplete = function () {
          STORES.forEach(function (s) { self.data[s] = []; });
          resolve();
        };
      });
    }
  };

  root.DB = DB;
})(typeof window !== 'undefined' ? window : globalThis);
