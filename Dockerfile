# Pi 1.8.0 + copperline-router, isolated from your machine. See CONTAINER.md.
FROM node:24-slim

# python-is-python3: models often type `python`, which would otherwise fail with "command not found".
RUN apt-get update && apt-get install -y --no-install-recommends git ca-certificates python3 python-is-python3 \
 && rm -rf /var/lib/apt/lists/*
# The npm registry connection can be flaky from inside Docker: retry instead of failing.
RUN npm config set fetch-retries 6 && npm config set fetch-retry-maxtimeout 180000 \
 && npm install -g --ignore-scripts @earendil-works/pi-coding-agent@1.8.0 && pi --version

# typebox lives one level above the plugin, so mounting a live copy of the repo over
# /opt/copperline-router does not hide it (Node looks in parent folders for node_modules).
WORKDIR /opt
RUN echo '{"name":"plugin-deps","private":true}' > package.json \
 && npm install --ignore-scripts --no-audit --no-fund typebox@1.3.27

COPY . /opt/copperline-router
RUN chmod +x /opt/copperline-router/scripts/*.sh

# A throwaway git repo for the agent to work in.
RUN git config --global user.email "pi@example.invalid" && git config --global user.name "pi" \
 && mkdir /play && cd /play && git init -q
WORKDIR /play
ENV ROUTER_TRACE_DIR=/traces
ENTRYPOINT ["pi", "-e", "/opt/copperline-router/router/index.ts"]
CMD ["--model", "router/auto"]
