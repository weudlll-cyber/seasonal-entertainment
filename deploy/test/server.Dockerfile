# ============================================================
# File:        server.Dockerfile
# Path:        deploy/test/server.Dockerfile
# Project:     Seasonal Entertainment
# Description: A stand-in for a fresh Ubuntu server, for the installer's tests (deploy/test/
#              run.sh): systemd as PID 1, so timers, nginx and Docker run as on a real server.
#              Only what a stock Ubuntu server already has (git, ufw, iproute2) plus the test's
#              own tools (expect for the terminal, age for checking a backup); curl, openssl,
#              Docker and certbot are left to the installer. UBUNTU picks 24.04 or 22.04.
# ============================================================

ARG SE_IMAGE_REGISTRY=docker.io
ARG UBUNTU=24.04
# Root by design (DS-0002): this image stands in for a whole fresh server, so systemd runs as PID 1
# and the installer under test needs root (apt, Docker, nginx, systemd units). The production image
# (deploy/site/Dockerfile) runs non-root. Trivy's DS-0002 is ignored for this file in .trivyignore.yaml.
FROM ${SE_IMAGE_REGISTRY}/library/ubuntu:${UBUNTU}
ARG UBUNTU
LABEL seasonal.test=seasonal-install-test
ENV DEBIAN_FRONTEND=noninteractive container=docker
RUN apt-get update \
  && apt-get install -y --no-install-recommends systemd systemd-sysv dbus iproute2 git ufw \
    expect age \
  && rm -rf /var/lib/apt/lists/* \
  # The Docker image forbids packages to start services; a real server lets them (nginx, Docker).
  && rm -f /usr/sbin/policy-rc.d \
  # Consoles and the like have nothing to do in a container.
  && systemctl mask getty.target console-getty.service systemd-firstboot.service
STOPSIGNAL SIGRTMIN+3
CMD ["/sbin/init"]
