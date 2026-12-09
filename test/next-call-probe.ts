// Probe: after the first turn of a run, change model with pi.setModel(). The test script then checks
// which model answered the next request in the same run.
export default function (pi: any) {
  let done = false;
  pi.on("turn_end", async (_e: any, ctx: any) => {
    if (done) return;
    done = true;
    const [p, ...id] = (process.env.PROBE_SWITCH_TO ?? "").split("/");
    const ok = await pi.setModel(ctx.modelRegistry.find(p, id.join("/")));
    console.error(`PROBE setModel(${process.env.PROBE_SWITCH_TO}) -> ${ok}`);
  });
}
