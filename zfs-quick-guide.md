---
layout: note
title: ZFS pools, datasets and health checks
summary: A command reference for my storage lab, from creating a pool to checking its health.
tags: [ZFS, old]
order: 5
permalink: /zfs-quick-guide.html
---

{% raw %}
These are my notes from learning ZFS with [Learn Linux TV](https://www.youtube.com/watch?v=JNYf02cRSNs&list=PLyc5xVO2uDsDI8AvG_XHptZFkFPZ4sxTQ), the ZFS command reference on Cheatography and the ikrima.dev cheat sheet.

> These snippets are independent examples for a disposable lab. Pool operations can erase data. Check the devices and backups before making any changes.

## Installation

On Ubuntu / Debian:

```bash
sudo apt update
sudo apt install zfsutils-linux
```

## Verify that ZFS is available

```
zfs version
zpool version
```

## List all block devices so you know which disks you’ll use

```
lsblk
ls -l /dev/disk/by-id

```

## Pools
A pool (zpool) is the top-level storage object in ZFS. It aggregates one or more vdevs (virtual devices) into a single storage pool. All datasets and zvols live inside a pool.

```
#Create a simple pool (single disk)
sudo zpool create tank \
  /dev/disk/by-id/ata-DISK1-ID

#List pools and basic info:
zpool list
zpool status

# Destroying a pool is destructive. Example only.
# sudo zpool destroy tank

```

## Vdev

A vdev is a building block inside a pool. Common examples include

- a single disk,
- a mirror group,
- or a RAIDZ group.

The pool stripes data across vdevs, and each vdev handles its own redundancy.
Here is one RAIDZ1 example.

```
sudo zpool create tank raidz1 \
  /dev/disk/by-id/ata-DISK1-ID \
  /dev/disk/by-id/ata-DISK2-ID \
  /dev/disk/by-id/ata-DISK3-ID
```

Later you can add another vdev to grow the pool:

```
sudo zpool add tank raidz1 \
  /dev/disk/by-id/ata-DISK4-ID \
  /dev/disk/by-id/ata-DISK5-ID \
  /dev/disk/by-id/ata-DISK6-ID
```

## Dataset
A dataset is like a sub-filesystem inside the pool. Each dataset can have its own properties (compression, quotas, mountpoint, snapshots, encryption, etc.).

```
#Create a dataset:
sudo zfs create tank/data
#List datasets:
zfs list
zfs get mountpoint tank/data
#Change mountpoint:
sudo zfs set mountpoint=/data tank/data
```

## Data integrity

ZFS uses copy-on-write and checksums to protect data. When a checksum fails and another valid copy exists, ZFS can use that copy to repair the damaged block.

```bash
zpool status -v
sudo zpool scrub tank
zpool status tank
```

## Choosing a layout

| Layout | Disk failures tolerated within this vdev |
| --- | --- |
| Two-disk mirror | One |
| RAIDZ1 | One |
| RAIDZ2 | Two |
| RAIDZ3 | Three |

I weigh the workload’s IOPS requirements against usable capacity. The failure tolerance applies to each vdev separately.

## Tuning pool & dataset parameters
You can view all properties:

```
zpool get all tank
zfs   get all tank/data
```

Common pool-level settings:

```
# Where the whole pool is mounted
zpool get altroot tank
```

## Comment/description

```
sudo zpool set comment="Lab pool on old HDDs" tank
```

Common dataset-level settings:

```
# Limit dataset to 500G
sudo zfs set quota=500G tank/data
# Reserve 100G that nobody else can use
sudo zfs set reservation=100G tank/data
# Turn off atime updates for performance
sudo zfs set atime=off tank/data
```

## Compression

Compression is one of the easiest wins in ZFS.
Enable it on a dataset (recommended lz4):

```
sudo zfs set compression=lz4 tank/data
zfs get compression tank/data
```

ZFS compresses transparently. I check the resulting ratio with the following command.

```
zfs get compressratio tank/data
```

## ZVOL (block devices)

A zvol is a block device exported from ZFS, useful for VM disks, iSCSI LUNs, or running another filesystem inside.
Create a 50G zvol:

```
sudo zfs create -V 50G tank/vm01-disk
```

You’ll get a device like:

```
ls -l /dev/zvol/tank/vm01-disk
```

You can then put e.g. ext4 on it:

```
# Formatting erases data. Only for a newly created, empty lab volume.
# sudo mkfs.ext4 /dev/zvol/tank/vm01-disk
```

## Managing pool & vdev health
Basic status & I/O:

```
zpool status -v
zpool iostat -v 5
```

Taking a device offline / online

```
# Take the disk offline for replacement
sudo zpool offline tank /dev/disk/by-id/ata-DISK1-ID
```

Bring it back:

```
sudo zpool online tank /dev/disk/by-id/ata-DISK1-ID
```

Replacing a failed device:

```
sudo zpool replace tank \
  /dev/disk/by-id/ata-OLD-DISK-ID \
  /dev/disk/by-id/ata-NEW-DISK-ID
```

Monitor resilvering:

```
zpool status tank
```

## Importing and exporting pools
Export a pool before moving disks to another system:

```
sudo zpool export tank
```

On the new system, list pools that can be imported:

```
sudo zpool import
```

Import your pool:

```
sudo zpool import tank
```

## Deduplication

I leave deduplication off in the lab unless I have enough repeated blocks to justify the extra memory and I/O. I would test it on a representative dataset first.
{% endraw %}
