// @ts-check
// 单链路串行队列：保证同一时刻只有一个 Modbus 事务在飞，避免事务 ID / 响应错位。
// - 普通任务 FIFO 串行。
// - 写请求可置 prio:'high' 插到队首（先等当前在飞的结束，再立刻执行，跳过排队的轮询）。
// - 每个任务带超时；超时抛错，不影响后续。

export class RequestQueue {
  /** @param {{timeoutMs?:number, onError?:(e:Error)=>void}} [opts] */
  constructor(opts = {}) {
    this.timeoutMs = opts.timeoutMs || 5000;
    this.onError = opts.onError || (() => {});
    /** @type {Promise<unknown>} */
    this._chain = Promise.resolve();
  }

  get busy() {
    return this._running === true;
  }

  /**
   * @param {() => Promise<any>} task
   * @param {{prio?:'normal'|'high'}} [opts]
   * @returns {Promise<any>}
   */
  push(task, opts = {}) {
    let resResolve, resReject;
    const p = new Promise((res, rej) => { resResolve = res; resReject = rej; });

    const wrapped = async () => {
      this._running = true;
      try {
        const r = await withTimeout(task(), this.timeoutMs);
        resResolve(r);
        return r;
      } catch (e) {
        this.onError(/** @type {Error} */ (e));
        resReject(e);
        throw e;
      } finally {
        this._running = false;
      }
    };

    if (opts.prio === 'high') {
      const prev = this._chain;
      this._chain = (async () => { await wrapped(); await prev.catch(() => {}); })();
    } else {
      this._chain = this._chain.then(() => wrapped(), () => wrapped());
    }
    return p;
  }

  /** 丢弃未执行的排队任务（保持链可继续） */
  clear() {
    this._chain = this._chain.catch(() => {});
  }
}

function withTimeout(promise, ms) {
  if (!ms) return promise;
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`请求超时(${ms}ms)`)), ms);
    promise.then(
      (v) => { clearTimeout(t); resolve(v); },
      (e) => { clearTimeout(t); reject(e); },
    );
  });
}
