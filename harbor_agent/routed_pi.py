"""Harbor agent: Harbor's built-in Pi adapter (harbor 0.28.0) plus the copperline-router plugin.

Use with:  harbor run -a harbor_agent.routed_pi:RoutedPi -m router/auto ...
Pi auto-discovers global extensions in ~/.pi/agent/extensions/, so install() copies the plugin there.
Traces go to the agent logs dir, which Harbor copies back into the job folder.
"""

import os
import shlex
from pathlib import Path

from harbor.agents.installed.pi import Pi

_ROOT = Path(__file__).resolve().parent.parent
_REMOTE = "~/.pi/agent/extensions/copperline-router"


class RoutedPi(Pi):
    async def install(self, environment) -> None:
        await super().install(environment)
        stage = "/tmp/copperline-router"
        await environment.upload_file(_ROOT / "package.json", f"{stage}/package.json")
        # The plugin reads policy.json beside router/; ship the pool scripts/run.sh chose (ROUTER_POLICY).
        policy = Path(os.environ.get("ROUTER_POLICY") or _ROOT / "policies" / "free-groq-gemini.json")
        await environment.upload_file(policy, f"{stage}/policy.json")
        await environment.upload_dir(_ROOT / "router", f"{stage}/router")
        # typebox is the only import the plugin needs besides Pi itself.
        await self.exec_as_agent(
            environment,
            command=(
                ". ~/.nvm/nvm.sh; set -e; mkdir -p ~/.pi/agent/extensions && "
                f"rm -rf {_REMOTE} && cp -r {stage} {_REMOTE} && "
                f"cd {_REMOTE} && npm install --ignore-scripts --no-save --legacy-peer-deps typebox@1.3.27 >/dev/null && ls {_REMOTE}"
            ),
        )

    async def run(self, instruction, environment, context) -> None:
        trace_dir = (self.environment_logs_dir / "router-traces").as_posix()
        await self.exec_as_agent(environment, command=f"mkdir -p {shlex.quote(trace_dir)}")
        # Pi.run builds its env internally; wrap exec_as_agent to add ROUTER_TRACE_DIR for this run only.
        orig = self.exec_as_agent

        async def exec_with_env(env_, command, env=None, **kw):
            return await orig(env_, command=command, env={**(env or {}), "ROUTER_TRACE_DIR": trace_dir}, **kw)

        self.exec_as_agent = exec_with_env  # type: ignore[method-assign]
        try:
            await super().run(instruction, environment, context)
        finally:
            self.exec_as_agent = orig  # type: ignore[method-assign]
