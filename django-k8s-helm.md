---
layout: note
title: Deploying Django with Helm
summary: How a container image, a values file and a Helm template fit together in a Kubernetes deployment.
tags: [Kubernetes, Helm, Django, old]
order: 3
permalink: /django-k8s-helm.html
repo: https://github.com/codeforinfra-przemek/djnago-k8s
---

{% raw %}
I wanted to take the same Django image from a local Docker run to a Kubernetes deployment. The parts I wanted to change between environments were the image tag, replica count and how the service was exposed.

The commands use the spelling `djnago-k8s` to match the repository name. The chart and image references below are illustrative.

## Architecture overview

- **Django app** (WSGI)  
  packaged into a Docker image and exposed on port 8000 inside the container.
- **Kubernetes Deployment**  
  manages replicas of the Django container (scaling up/down as needed).
- **Kubernetes Service**  
  exposes the pods inside the cluster and provides stable DNS.
- **Ingress (or LoadBalancer)**  
  exposes the app externally (cluster URL / domain).
- **Helm chart**  
  provides templated manifests and configuration via `values.yaml`.

## Django application and container image

The Django example needs URL routing, a few views and a health endpoint that Kubernetes can probe.

A typical `Dockerfile` for this style of project looks like:

```dockerfile
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Install system dependencies (if needed)
RUN apt-get update && apt-get install -y \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy Django project
COPY . .

# Collect static files at build time (optional)
RUN python manage.py collectstatic --noinput

EXPOSE 8000

CMD ["gunicorn", "project.wsgi:application", "--bind", "0.0.0.0:8000"]
```

This gives you a single image that can run:

```bash
docker build -t djnago-k8s:local .
docker run -p 8000:8000 djnago-k8s:local
```

### Kubernetes manifests via Helm
Instead of hand-writing raw Kubernetes YAML for every environment, the project uses Helm to define a small chart.
A simplified values.yaml might look like this:

```yaml
image:
  repository: ghcr.io/codeforinfra-przemek/djnago-k8s
  tag: "v0.1.0"
  pullPolicy: IfNotPresent

replicaCount: 2

service:
  type: ClusterIP
  port: 80
  targetPort: 8000

ingress:
  enabled: true
  className: nginx
  hosts:
    - host: django.localdev.me
      paths:
        - path: /
          pathType: Prefix

resources:
  requests:
    cpu: "100m"
    memory: "256Mi"
  limits:
    cpu: "500m"
    memory: "512Mi"
```

And a minimal Helm template for the Deployment:

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ include "djnago-k8s.fullname" . }}
spec:
  replicas: {{ .Values.replicaCount }}
  selector:
    matchLabels:
      app: {{ include "djnago-k8s.name" . }}
  template:
    metadata:
      labels:
        app: {{ include "djnago-k8s.name" . }}
    spec:
      containers:
        - name: django
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
          imagePullPolicy: {{ .Values.image.pullPolicy }}
          ports:
            - containerPort: 8000
          readinessProbe:
            httpGet:
              path: /health/
              port: 8000
          livenessProbe:
            httpGet:
              path: /health/
              port: 8000
```

The chart needs named helpers for `djnago-k8s.name` and `djnago-k8s.fullname`. The two lines I check first in a rendered Deployment are the replica count and the full image name.

### Local development vs cluster deployment
The two workflows share a container image.

- You can run Django locally using Docker (or directly with manage.py runserver).
- You can deploy the same app to Kubernetes with a single Helm command.

#### 1. Build and push the Docker image

```bash
docker build -t ghcr.io/codeforinfra-przemek/djnago-k8s:v0.1.0 .
docker push ghcr.io/codeforinfra-przemek/djnago-k8s:v0.1.0
```

#### 2. Deploy to Kubernetes using Helm

```bash
helm upgrade --install djnago-k8s ./chart \
  --namespace web \
  --create-namespace \
  --values values.yaml
```

#### 3. Check pods and services

```bash
kubectl get pods -n web
kubectl get svc -n web
```

If ingress is enabled, add an `/etc/hosts` entry for local testing, or use your cluster’s ingress domain.

### Configuration and secrets
I keep configuration separate from the container image.

- Configuration (Django settings like debug flags, allowed hosts, etc.) can be set via environment variables in values.yaml and injected into the pod via env.
- I reference an existing Kubernetes Secret by name and keep passwords and API keys out of the committed values file.

Example snippet for environment variables:

```yaml
env:
  - name: DJANGO_SETTINGS_MODULE
    value: "project.settings"
  - name: DJANGO_ALLOWED_HOSTS
    value: "django.localdev.me"
  - name: DJANGO_DEBUG
    value: "0"
```

### Service lookup

With the service running, these are the two checks I use from a diagnostic pod that has `nslookup` and `curl` installed. Adjust the service name and namespace to match the release.

```bash
nslookup djnago-k8s.web.svc.cluster.local
curl -v http://djnago-k8s.web.svc.cluster.local
```
{% endraw %}
