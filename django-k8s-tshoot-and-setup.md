---
layout: note
title: Why Django couldn’t reach PostgreSQL
summary: Two failed database connections, from a misnamed Compose service to a DNS issue in Kubernetes.
tags: [Django, Kubernetes, old]
order: 2
permalink: /django-k8s-tshoot-and-setup.html
---

{% raw %}
I had to debug the connection between Django and PostgreSQL twice. In Docker Compose, I had the wrong database hostname. In Kubernetes, the lookup failed during a migration. Now I’d start both investigations with the same question. Can Django resolve the database name from inside its container?

## What changed between Compose and Kubernetes

I followed the [CodingEntrepreneurs Django deployment tutorial](https://www.youtube.com/watch?v=NAOsLaB6Lfc) with one change that mattered for troubleshooting. I wanted PostgreSQL running inside the cluster alongside Django. That meant I also had to deal with database storage and service discovery.

I started locally with a Python virtual environment and a requirements file. In the application image, an entrypoint script started Gunicorn on port 8000 by default. I kept migrations separate from the image build because they need a connection to the target database.

In Compose, I named the database service `postgres_db`. The fix was to set `POSTGRES_HOST=postgres_db` in the environment Django loaded. On the [default Compose network](https://docs.docker.com/compose/how-tos/networking/), containers can look up one another by service name. Django uses the database container's port even if I publish a different port on my laptop.

## Check that PostgreSQL started

My first PostgreSQL pod hit an initialization error. The directory at `/var/lib/postgresql/data` already existed and contained files. I found [this discussion about persistent volumes](https://github.com/docker-library/postgres/issues/263) useful. It covers the difference between the volume mount point and the directory PostgreSQL uses for its data.

The first thing I would check now is whether the volume already holds a database I need to keep. For a fresh installation, I would also check where the image expects `PGDATA` to point.

## Test DNS from the application namespace

Once PostgreSQL started, the Django migration failed with `could not translate host name "postgres" to address`. At that point Django hadn't reached the authentication step.

Here’s how I’d narrow it down today. This example assumes the current namespace contains the Django pod, the `postgres` Service and the `dnsutils` pod from the [Kubernetes DNS guide](https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/).

```bash
kubectl get deployments,pods,services
kubectl exec dnsutils -- nslookup kubernetes.default
kubectl exec dnsutils -- nslookup postgres
kubectl get endpointslices -l kubernetes.io/service-name=postgres
```

- If both lookups fail, I’d check the pod’s DNS settings and the CoreDNS logs.
- If only `postgres` fails, I’d compare the Service name and namespace with the host Django actually loaded.
- If both succeed, I’d confirm the lookup from the Django container itself. Then I’d check the [Service endpoints](https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/), the database pod’s readiness and the target port. A DNS answer alone says nothing about whether PostgreSQL accepts connections.

In my lab, name resolution recovered after a CoreDNS restart. I never isolated the cause. The migration then finished and I could sign in to Django admin.

## Other deployment checks

I used a NodePort to reach the app in this lab. An `ALLOWED_HOSTS` error sent me back to the hostname in the browser request. For a private image, I also had to distinguish [registry access through imagePullSecrets](https://kubernetes.io/docs/tasks/configure-pod-container/pull-image-private-registry/) from the settings Django reads after startup.

In GitHub Actions, my first test step pointed at the wrong directory. The working directory needed to match the location of `manage.py` in the checkout. I also ran into a certificate error when connecting to the Kubernetes API from the runner. That part of the deployment still needed a verified connection.
{% endraw %}
