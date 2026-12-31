---
layout: note
title: Ansible playbook reference
summary: The commands and playbook snippets I use to check inventory, manage files and roll out changes.
tags: [Ansible, old]
order: 4
permalink: /ansible-quick-guide.html
repo: https://github.com/codeforinfra-przemek/Ansible-pilot
---

{% raw %}
I keep these examples close when I need to check inventory, test one host or make a small change in the lab. They come from my own practice with [Jeff Geerling’s course](https://www.youtube.com/watch?v=goclfp6a2IQ&list=PL2_OBreMn7FqZkvMYt6ATmgC0KAGGJNAN) and [Ansible Pilot](https://www.ansiblepilot.com/).

These are lab snippets. Check host selection and module parameters before running anything that changes hosts, files or accounts.

## Checking host selection

```bash
ansible -i inventory all --list-hosts
ansible -i inventory all -m ping
ansible-playbook -i inventory site.yml --limit webservers --list-hosts
```

### A minimal ping playbook

```yaml
---
- name: Test host availability
  hosts: all
  gather_facts: false

  tasks:
    - name: Ping hosts
      ansible.builtin.ping:
```

## Managing hosts

### Editing multi-line text – blockinfile

```yaml
---
- name: Configure SSH banner
  hosts: all
  become: true

  tasks:
    - name: Ensure SSH banner is present
      ansible.builtin.blockinfile:
        path: /etc/issue
        block: |
          ###################################################
          #  Authorized access only.                        #
          #  All activity may be monitored and recorded.    #
          ###################################################
```

### Editing single-line text – lineinfile

In the lab, I verify key-based login in a separate session before changing SSH authentication.

```yaml
---
- name: Ensure password authentication is disabled
  hosts: all
  become: true

  tasks:
    - name: Disable PasswordAuthentication in sshd_config
      ansible.builtin.lineinfile:
        path: /etc/ssh/sshd_config
        regexp: '^PasswordAuthentication'
        line: 'PasswordAuthentication no'
        backup: yes
```

### Printing variables – debug module

```yaml
---
- name: Debug variables
  hosts: all

  tasks:
    - name: Print variable
      ansible.builtin.debug:
        var: ansible_hostname

    - name: Print custom message
      ansible.builtin.debug:
        msg: "Deploying to host {{ inventory_hostname }}"
```

For more detail I run `ansible-playbook -i inventory -vv 5_print_variable.yml`.

### Package management

```yaml
- name: Install nginx on Debian-like systems
  ansible.builtin.apt:
    name: nginx
    state: present
    update_cache: true
```

### Rolling updates on Debian with `serial`

```yaml
---
- name: Rolling update on Debian-like systems
  hosts: webservers
  become: true
  serial: 2

  tasks:
    - name: Upgrade all packages
      ansible.builtin.apt:
        name: '*'
        state: latest
        update_cache: true

```

### Red Hat–based systems – yum / dnf

```yaml
- name: Install httpd on Red Hat–based systems
  ansible.builtin.yum:
    name: httpd
    state: present
```

### Rolling updates on Red Hat

```yaml
---
- name: Rolling update on Red Hat–based systems
  hosts: webservers
  become: true
  serial: 2

  tasks:
    - name: Upgrade all packages
      ansible.builtin.yum:
        name: '*'
        state: latest
```

### Privilege escalation (become, sudo)

```yaml
---
- name: Run tasks with privilege escalation
  hosts: all
  become: true

  tasks:
    - name: Create a directory with sudo
      ansible.builtin.file:
        path: /opt/myapp
        state: directory
        owner: root
        group: root
        mode: '0755'

```

To prompt for the sudo password I use `ansible-playbook -i inventory debug_missing_sudo.yml -bK`.

### Git operations – git module
Checkout via HTTPS:

```yaml
- name: Checkout repository via HTTPS
  ansible.builtin.git:
    repo: 'https://github.com/codeforinfra-przemek/Ansible-pilot.git'
    dest: /opt/ansible-pilot
    version: main
```

### Checkout via SSH:

```yaml
- name: Checkout repository via SSH
  ansible.builtin.git:
    repo: 'git@github.com:codeforinfra-przemek/Ansible-pilot.git'
    dest: /opt/ansible-pilot
    version: main
    accept_hostkey: false
```

### Copying files – local, remote, and fetch
Copy from local to remote – copy:

```yaml
- name: Copy local file to remote
  ansible.builtin.copy:
    src: files/app.conf
    dest: /etc/myapp/app.conf
    owner: root
    group: root
    mode: '0644'
```

### Fetch from remote to local – fetch:

```yaml
- name: Fetch log files from remote hosts
  ansible.builtin.fetch:
    src: /var/log/myapp/app.log
    dest: ./collected-logs/{{ inventory_hostname }}/
    flat: yes
```

### File management – file module:

```yaml
- name: Create empty file
  ansible.builtin.file:
    path: /tmp/empty.txt
    state: touch
```

### Change file permissions:

```yaml
- name: Set file permission
  ansible.builtin.file:
    path: /usr/local/bin/script.sh
    mode: '0755'
```

### Delete file or directory:

```yaml
- name: Delete temporary directory
  ansible.builtin.file:
    path: /tmp/old-data
    state: absent
```

### Downloading files – get_url:

```yaml
- name: Download file from URL
  ansible.builtin.get_url:
    url: https://example.com/app.tar.gz
    dest: /tmp/app.tar.gz
    mode: '0644'
```

### Extracting archives – unarchive:

```yaml
- name: Extract application archive
  ansible.builtin.unarchive:
    src: /tmp/app.tar.gz
    dest: /opt/app
    remote_src: yes
```

### Rebooting hosts – reboot module

```yaml
---
- name: Reboot servers after kernel update
  hosts: all
  become: true

  tasks:
    - name: Reboot and wait for hosts to come back
      ansible.builtin.reboot:
        reboot_timeout: 600
        msg: "Reboot triggered by Ansible"
```

### Create a user

```yaml
- name: Create user account
  ansible.builtin.user:
    name: deploy
    comment: "Deployment user"
    shell: /bin/bash
    groups: sudo
    state: present
```

### Remove a user:

```yaml
- name: Remove user account
  ansible.builtin.user:
    name: olduser
    state: absent
    remove: yes    # also remove home directory
```

### Windows host availability – win_ping

```bash
ansible -i inventory windows -m ansible.windows.win_ping
```

Example inventory group

```
[windows]
winhost1 ansible_host=192.0.2.10
```

### Firewall management – firewalld (Red Hat–based)

```yaml
- name: Open HTTP port in firewalld
  ansible.posix.firewalld:
    service: http
    permanent: true
    state: enabled
    immediate: true
```

## Troubleshooting

I check inventory and connectivity before debugging playbook logic.

```bash
ansible -i inventory all --list-hosts
ansible-playbook -i inventory playbook.yml --syntax-check
ansible-doc ansible.builtin.apt
```

If a template fails, I check for mismatched braces, undefined variables and indentation. The `{{ inventory_hostname }}` expression above should be evaluated by Ansible when the playbook runs.

## Dependencies

I use a `requirements.yml` file for the roles I need, then install them with `ansible-galaxy install -r requirements.yml`. The `ansible-core` package contains the engine and built-in plugins. The larger community package adds a selection of collections.
{% endraw %}
