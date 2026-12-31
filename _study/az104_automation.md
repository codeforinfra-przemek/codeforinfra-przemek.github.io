---
title: "Azure CLI automation for users and groups"
tags: [Azure, old]
published: false
---

# Users:
```
az version
az account show --output table
az account list --output table

az ad user list --query "[?contains(displayName, 'Example')].{upn:userPrincipalName,name:displayName}" -o table
az ad user list --query "[0].userPrincipalName" -o tsv
read -r -p "Lab user principal name: " UPN
read -r -s -p "Lab account password: " PW

az ad user create \
  --display-name "AZ104 User1" \
  --user-principal-name "$UPN" \
  --password "$PW" \
  --force-change-password-next-sign-in true
unset PW
# Creating a user requires sufficient directory permissions.
az ad group create \
  --display-name "AZ104-Admins" \
  --mail-nickname "az104-admins"
az ad group show --group "AZ104-Admins" --query id -o tsv
GROUP_ID=$(az ad group show --group "AZ104-Admins" --query id -o tsv)
echo "$GROUP_ID"
az ad group delete --group "$GROUP_ID"
```
