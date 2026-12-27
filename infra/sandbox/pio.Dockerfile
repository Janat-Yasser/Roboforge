# Sandbox image for firmware cross-compilation. Sandboxed runs have no network and a read-only root
# (SANDBOX_PIO_NETWORK=none), so everything a build needs is baked in here: pio-seed/ has one
# environment per board in the component library, and building it downloads exactly the platforms,
# toolchains, frameworks and libraries those boards use.
FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends git && rm -rf /var/lib/apt/lists/* \
 && pip install --no-cache-dir platformio==6.1.16
RUN useradd --uid 10001 --create-home runner
USER 10001
ENV HOME=/home/runner PLATFORMIO_CORE_DIR=/home/runner/.platformio PLATFORMIO_SETTING_ENABLE_TELEMETRY=no
COPY --chown=10001:10001 pio-seed /home/runner/seed
# Several GB: the cache mount keeps finished downloads if the build is interrupted and run again.
RUN --mount=type=cache,uid=10001,gid=10001,target=/home/runner/.cache/pio \
    cd /home/runner/seed && PLATFORMIO_CACHE_DIR=/home/runner/.cache/pio pio run \
 && rm -rf .pio/build "$PLATFORMIO_CORE_DIR"/*.lock
