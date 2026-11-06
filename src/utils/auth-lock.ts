const LOCK_NAME = 'console-auth-session';
const DATABASE_NAME = 'console-auth-coordination';
const LEASE_MS = 60_000;
const REQUEST_TIMEOUT_MS = 15_000;
const WAIT_TIMEOUT_MS = 20_000;

type SessionAction<T> = (signal: AbortSignal) => Promise<T>;
interface Lease {
  name: string;
  owner: string;
  expiresAt: number;
}

const openDatabase = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, 1);
    let abandoned = false;
    const fail = (error: unknown) => {
      abandoned = true;
      clearTimeout(timeout);
      reject(error);
    };
    const timeout = setTimeout(
      () => fail(new Error('Session coordination unavailable')),
      WAIT_TIMEOUT_MS
    );
    request.onupgradeneeded = () => {
      if (abandoned) {
        request.transaction?.abort();
        return;
      }
      request.result.createObjectStore('locks', { keyPath: 'name' });
    };
    request.onsuccess = () => {
      clearTimeout(timeout);
      if (abandoned) request.result.close();
      else resolve(request.result);
    };
    request.onerror = () => fail(request.error);
    request.onblocked = () =>
      fail(new Error('Session coordination unavailable'));
  });

// readwrite 事务使跨标签页的取得、续租和释放操作互斥；数据库只存锁元数据。
const changeLease = (
  db: IDBDatabase,
  owner: string,
  operation: 'acquire' | 'renew' | 'release'
): Promise<boolean> =>
  new Promise((resolve, reject) => {
    const transaction = db.transaction('locks', 'readwrite');
    const store = transaction.objectStore('locks');
    const request = store.get(LOCK_NAME);
    let changed = false;
    request.onsuccess = () => {
      const current = request.result as Lease | undefined;
      const now = Date.now();
      if (operation === 'release') {
        if (current?.owner === owner) {
          store.delete(LOCK_NAME);
          changed = true;
        }
      } else if (
        operation === 'acquire'
          ? !current || current.expiresAt <= now
          : current?.owner === owner && current.expiresAt > now
      ) {
        store.put({ name: LOCK_NAME, owner, expiresAt: now + LEASE_MS });
        changed = true;
      }
    };
    transaction.oncomplete = () => resolve(changed);
    transaction.onabort = () =>
      reject(
        transaction.error ?? new Error('Session lock transaction aborted')
      );
  });

const runAction = async <T>(action: SessionAction<T>): Promise<T> => {
  const controller = new AbortController();
  const timeout = setTimeout(
    () =>
      controller.abort(
        new DOMException('Session request timed out', 'TimeoutError')
      ),
    REQUEST_TIMEOUT_MS
  );
  try {
    const result = await action(controller.signal);
    controller.signal.throwIfAborted();
    return result;
  } finally {
    clearTimeout(timeout);
  }
};

const withDatabaseLock = async <T>(action: SessionAction<T>): Promise<T> => {
  if (typeof indexedDB === 'undefined' || !indexedDB) {
    throw new Error('Session coordination unavailable');
  }
  const db = await openDatabase();
  const owner = crypto.randomUUID();
  let acquired = false;
  let heartbeat: ReturnType<typeof setInterval> | undefined;
  let renewing: Promise<void> | undefined;
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = Date.now() + WAIT_TIMEOUT_MS;
    while (!(acquired = await changeLease(db, owner, 'acquire'))) {
      if (Date.now() >= deadline)
        throw new DOMException('Session lock timed out', 'TimeoutError');
      await new Promise(resolve =>
        setTimeout(resolve, 50 + Math.random() * 50)
      );
    }
    const renew = () => {
      if (renewing) return;
      renewing = changeLease(db, owner, 'renew')
        .then(owned => {
          if (!owned) controller.abort(new Error('Session lock lost'));
        })
        .catch(error => controller.abort(error))
        .finally(() => {
          renewing = undefined;
        });
    };
    heartbeat = setInterval(renew, 5_000);
    timeout = setTimeout(
      () =>
        controller.abort(
          new DOMException('Session request timed out', 'TimeoutError')
        ),
      REQUEST_TIMEOUT_MS
    );
    const result = await action(controller.signal);
    // 页面恢复时再次验证租约，防止已失去锁的标签页接受迟到结果。
    if (!(await changeLease(db, owner, 'renew')))
      controller.abort(new Error('Session lock lost'));
    controller.signal.throwIfAborted();
    return result;
  } finally {
    clearInterval(heartbeat);
    clearTimeout(timeout);
    await renewing;
    try {
      if (acquired) await changeLease(db, owner, 'release');
    } finally {
      db.close();
    }
  }
};

export const withSessionLock = async <T>(
  action: SessionAction<T>
): Promise<T> => {
  if (!navigator.locks) return withDatabaseLock(action);
  const waiting = new AbortController();
  const timeout = setTimeout(
    () =>
      waiting.abort(new DOMException('Session lock timed out', 'TimeoutError')),
    WAIT_TIMEOUT_MS
  );
  try {
    return await navigator.locks.request(
      LOCK_NAME,
      { signal: waiting.signal },
      () => {
        clearTimeout(timeout);
        return runAction(action);
      }
    );
  } finally {
    clearTimeout(timeout);
  }
};
