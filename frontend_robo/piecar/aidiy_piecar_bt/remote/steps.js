// PieCar confirms motion stopped before an operator-requested next step is sent.
function createPieCarSteps({send, state, halt, clock = () => Date.now(), defer = setTimeout, clear = clearTimeout}) {
  let plan, timer;
  function cancel() {
    clear(timer);
    plan = null;
    state(null);
  }
  function fail(message) {
    cancel();
    halt(message);
  }
  function startStep(current, queuedAt, deadline) {
    if (plan !== current) return;
    const now = clock();
    if (now < queuedAt || now > deadline) return fail("停止：操作の再開が遅れました");
    if (!send(current.frame)) {
      timer = defer(() => startStep(current, queuedAt, deadline), 25);
      return;
    }
    current.done++;
    current.phase = "sent";
    current.started = clock();
    state(current);
    timer = defer(() => fail("停止：車体の停止応答がありません"), 650);
  }
  return {
    cancel,
    get active() { return !!plan; },
    start(dir,speed,count) {
      if (plan || !/^[A-F]$/.test(dir) || !/^[1-3]$/.test(speed) || !Number.isInteger(count) || count < 1 || count > 5) return false;
      plan = {frame: `P${dir}${speed}#`, count, done:0, phase:"waiting"};
      const queuedAt = clock();
      startStep(plan,queuedAt,queuedAt+150);
      return true;
    },
    report(code) {
      const current = plan;
      if (!current) return;
      if (code === "OK") {
        if (current.phase === "sent") current.phase = "moving";
        return;
      }
      if (code !== "XT") { cancel(); return; }
      if (current.phase !== "moving" || clock()-current.started < 150) return;
      if (clock()-current.started > 650) return fail("停止：車体の停止応答が遅れました");
      clear(timer);
      if (current.done === current.count) return cancel();
      current.phase = "rest";
      state(current);
      const queuedAt = clock();
      timer = defer(() => startStep(current,queuedAt,queuedAt+350),200);
    }
  };
}
if (typeof module !== "undefined") module.exports = {createPieCarSteps};
