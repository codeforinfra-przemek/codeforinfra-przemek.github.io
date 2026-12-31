---
layout: note
title: Managing Ansible Controller as code
summary: How I moved a backup job, its inventory and two schedules from the UI into Git.
tags: [Ansible, old]
order: 1
permalink: /ansible-desired-state.html
---

{% raw %}
I had a backup job in Ansible Automation Platform. Its inventory, credentials, job template and two daily schedules all lived in the controller. To review a change, I had to open each object in the browser.

I wanted to be able to review the same setup in a Git diff and reproduce it on a second controller. I started by reading the existing objects through the API. Then I converted their settings into YAML and used a playbook to apply them.

The examples below use the collection names from the original setup. Check the [AAP configuration roles](https://github.com/redhat-cop/infra.aap_configuration/tree/devel/roles) against your controller version. Credential definitions can live in Git while the secret values stay in a vault.

## What “desired state” means here

If a schedule changes in the UI, the version in the repository still describes the configuration I intend to keep. A reconciliation run can compare the two and apply the declared settings. For comparison, Ansible also has a [Windows DSC integration](https://docs.ansible.com/projects/ansible/latest/os_guide/windows_dsc.html).

## From the GUI to a playbook

For this job, the order matters. Define the credential references, hosts and project before creating the template that depends on them. Create the schedules once the template exists.

## Repository structure for controller desired state

The controller configuration lives in a dedicated Git repo.  
A simplified directory layout looks like this:

```text
.
├── collections
│   └── requirements.yml
├── config
│   ├── credentials.yml
│   ├── inventory.yml
│   ├── job_templates.yml
│   ├── projects.yml
│   └── schedules.yml
├── backup_job.yml
├── backup_config_sync.yml
└── sync_controller.yml
```

`collections/requirements.yml` – collections for controller configuration (e.g. ansible.controller, infra.controller_configuration). 

`config/*.yml` – desired state for controller objects (credentials, inventory, projects, job templates, schedules).

`backup_job.yml` – playbook that actually performs the backup (runs on managed hosts).

`backup_config_sync.yml` / `sync_controller.yml` – playbooks that apply the controller config-as-code.

### Collections requirements
collections/requirements.yml:

```yaml
---
collections:
  - name: ansible.controller         # or awx.awx, depending on platform
  - name: infra.controller_configuration
    # or: redhat_cop.controller_configuration
```

Install the collections with `ansible-galaxy collection install -r collections/requirements.yml`.

### Describing credentials as desired state
Instead of creating credentials manually in the UI, we define them in config/credentials.yml:

```yaml
---
controller_credentials:
  - name: "ACME | Backup Server | svc_backup"
    description: "Service account used for backup job"
    credential_type: Machine
    organization: "ACME"
    inputs:
      username: "svc_backup"
    state: present

controller_credential_input_sources:
  - description: "ACME | Backup Server | svc_backup password"
    input_field_name: "password"
    target_credential: "ACME | Backup Server | svc_backup"
    source_credential: "ACME | Vault | backup-password"
    metadata:
      object_query: "safe=backup-password;object=svc_backup"
      object_query_format: "Exact"
    state: present
```

The `controller_credentials` entry defines the credential object. Its password comes from a separate vault integration through `controller_credential_input_sources`. A reviewer can inspect that link without seeing the password.

### Inventory and hosts as code
config/inventory.yml contains both the inventory and hosts:

```yaml
---
controller_inventories:
  - name: "ACME | backup_targets"
    description: "Targets involved in backup workflow"
    organization: "ACME"
    state: present

controller_hosts:
  - name: "backup_server"
    description: "Backup server"
    inventory: "ACME | backup_targets"
    enabled: true
    state: present
    variables:
      ansible_host: 198.51.100.10
      ansible_user: "svc_backup"
      ansible_ssh_transfer_method: "sftp"
      ansible_remote_tmp: "/backups/tmp/.ansible"

  - name: "primary_system"
    description: "Primary system that needs to be backed up"
    inventory: "ACME | backup_targets"
    enabled: true
    state: present
    variables:
      ansible_host: 203.0.113.20
      ansible_user: "svc_backup"
      ansible_ssh_transfer_method: "sftp"
      ansible_remote_tmp: "/tmp/.ansible"

  - name: "repo_server"
    description: "Git/artefact repository server"
    inventory: "ACME | backup_targets"
    enabled: true
    state: present
    variables:
      ansible_connection: "local"
      ansible_user: "automation"
```

To add a new host I edit the inventory in Git. I can use overlays for differences between the lab and production.

### Projects as code
config/projects.yml:

```yaml
---
controller_projects:
  - name: "ACME | backup_automation"
    description: "Backup automation project"
    organization: "ACME"
    scm_type: "git"
    scm_url: "https://git.example.com/acme/backup-automation.git"
    scm_branch: "main"
    scm_clean: true
    scm_update_on_launch: true
    allow_override: true
    credential: "ACME | Git | svc_git"
    default_environment: "ACME | Default EE"
    update: true
    wait: true
    scm_delete_on_update: false
    state: present
```

### Job templates as desired state
The core of the automation is a job template that runs backup_job.yml.
config/job_templates.yml:

```yaml
---
controller_templates:
  - name: "ACME | Backup | copy_data_to_backup"
    description: "Copy data from primary system to backup server"
    organization: "ACME"
    job_type: "run"
    project: "ACME | backup_automation"
    inventory: "ACME | backup_targets"
    execution_environment: "ACME | Default EE"
    playbook: "backup_job.yml"
    credentials:
      - "ACME | Backup Server | svc_backup"
    verbosity: 1
    state: present
```

I can now review the project, playbook, inventory, credentials and execution environment together in a single file.

### Schedules as desired state
The original job had two schedules. Here is a shortened example showing just one of them in `config/schedules.yml`.

```yaml
---
controller_schedules:
  - name: "Backup job – daily"
    description: "Run backup job once per day"
    unified_job_template: "ACME | Backup | copy_data_to_backup"
    rrule: "DTSTART:20250101T010000Z RRULE:FREQ=DAILY;INTERVAL=1"
    verbosity: 0
    state: present
```

The rrule field uses standard iCalendar RRULE syntax, which makes it easy to reason about frequency and start times.
Moving the backup window now produces a diff that someone else can review before I apply it.

### The controller configuration playbook

A single playbook, `sync_controller.yml`, loads the YAML files and applies the desired state to the controller.

```yaml
---
- name: Synchronise Ansible Controller configuration with desired state
  hosts: localhost
  connection: local
  gather_facts: false

  collections:
    - ansible.controller
    - infra.controller_configuration    # or redhat_cop.controller_configuration

  vars_files:
    - config/credentials.yml
    - config/inventory.yml
    - config/projects.yml
    - config/job_templates.yml
    - config/schedules.yml

  roles:
    - role: infra.controller_configuration.dispatch
      # or: redhat_cop.controller_configuration.dispatch
```

I ran this through a predefined job in our automation portal. With access to a test controller configured, the equivalent command is `ansible-playbook -i localhost, sync_controller.yml`.

## Reading an existing controller

I start with the object ID in the controller UI and inspect its API representation. For a credential with ID 42, the path is `/api/v2/credentials/42/`. Controller versions can use different base paths.

I used these endpoints to look up the related objects.

```text
/api/v2/inventories/
/api/v2/credentials/
/api/v2/projects/
/api/v2/job_templates/
/api/v2/workflow_job_templates/
```

For each object, I keep the fields that express the intended configuration, such as the organization, repository URL and playbook name. I leave out generated identifiers and runtime state. A second controller may assign entirely different IDs.

## What I would review

For the backup job, I would check the target inventory, which credential the job resolves, and both schedules. I would then run the configuration playbook again on a test controller to see whether it still proposes changes.

A clean second run only tells me about the controller configuration. I would still check a real job result before relying on the backup.
{% endraw %}
