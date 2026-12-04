#!/usr/bin/env bash
set -euo pipefail

ALIAS="${1:-EstateHub}"
DURATION="${2:-30}"
RECREATE="${RECREATE:-false}"   # RECREATE=true -> controlled recreation (explicit opt-in)
WITH_CMS="${WITH_CMS:-false}"   # WITH_CMS=true -> seed optional CMS demo guides (core does not depend on it)
WITH_AI="${WITH_AI:-false}"     # WITH_AI=true -> write the LLM key from LLM_API_KEY (optional; core does not depend on it)
PERMSET="EstateHub_User"

# ---- Reusable functions (DRY) ----

seed_properties() {
  local org="$1"
  local prop_count
  prop_count=$(sf data query -q "SELECT COUNT() FROM Property__c" -o "$org" --json \
    | python3 -c "import sys,json; print(json.load(sys.stdin)['result']['totalSize'])")
  if [ "${prop_count:-0}" -eq 0 ]; then
    echo "    seed: importing demo properties"
    sf data import tree -p data/plan.json -o "$org"
  else
    echo "    seed: $prop_count properties already present -> skip import"
  fi
}

first_id() {
  python3 -c "import sys,json; r=json.load(sys.stdin)['result']['records']; print(r[0]['Id'] if r else '')"
}

# Assigns the permission set unless it is already assigned. Any other failure aborts (set -e).
assign_permset() {
  local org="$1" username="$2"
  local assigned
  assigned=$(sf data query -q "SELECT COUNT() FROM PermissionSetAssignment WHERE PermissionSet.Name = '$PERMSET' AND Assignee.Username = '$username'" -o "$org" --json \
    | python3 -c "import sys,json; print(json.load(sys.stdin)['result']['totalSize'])")
  if [ "${assigned:-0}" -gt 0 ]; then
    echo "    permset $PERMSET already assigned to $username -> skip"
  else
    echo "    assigning permission set $PERMSET to $username"
    sf org assign permset -n "$PERMSET" --on-behalf-of "$username" -o "$org"
  fi
}

setup_self_registration() {
  local org="$1"
  local role_id username account_id network_id selfreg_id

  role_id=$(sf data query -q "SELECT Id FROM UserRole WHERE DeveloperName = 'EstateHub_Admin'" -o "$org" --json | first_id)
  [ -n "$role_id" ] || { echo "ERROR: role EstateHub_Admin missing - check the deploy"; exit 1; }

  username=$(sf org display --target-org "$org" --json \
    | python3 -c "import sys,json; print(json.load(sys.stdin)['result']['username'])")

  echo "    assigning the admin role to $username"
  sf data update record -s User -w "Username=$username" -v "UserRoleId=$role_id" -o "$org" >/dev/null

  account_id=$(sf data query -q "SELECT Id FROM Account WHERE Name = 'EstateHub Portal Households'" -o "$org" --json | first_id)
  if [ -z "$account_id" ]; then
    echo "    creating the portal account"
    account_id=$(sf data create record -s Account -v "Name='EstateHub Portal Households'" -o "$org" --json \
      | python3 -c "import sys,json; print(json.load(sys.stdin)['result']['id'])")
  else
    echo "    portal account already present -> skip"
  fi

  [ -n "$account_id" ] || { echo "ERROR: portal account id not resolved"; exit 1; }

  network_id=$(sf data query -q "SELECT Id FROM Network WHERE Name = 'EstateHub'" -o "$org" --json | first_id)
  [ -n "$network_id" ] || { echo "ERROR: site EstateHub not found"; exit 1; }

  selfreg_id=$(sf data query -q "SELECT Id FROM NetworkSelfRegistration WHERE NetworkId = '$network_id'" -o "$org" --json | first_id)

  echo "    pointing self-registration at the portal account"
  if [ -n "$selfreg_id" ]; then
    sf data update record -s NetworkSelfRegistration -i "$selfreg_id" -v "AccountId=$account_id" -o "$org" >/dev/null
  else
    sf data create record -s NetworkSelfRegistration -v "NetworkId=$network_id AccountId=$account_id" -o "$org" >/dev/null
  fi
}

seed_portal_user() {
  local org="$1"
  local org_id user_id account_id profile_id contact_id

  # Username is globally unique across all orgs: suffix it with this org's Id
  org_id=$(sf org display --target-org "$org" --json \
    | python3 -c "import sys,json; print(json.load(sys.stdin)['result']['id'].lower())")
  PORTAL_USERNAME="buyer.${org_id}@estatehub.test"

  user_id=$(sf data query -q "SELECT Id FROM User WHERE Username = '$PORTAL_USERNAME'" -o "$org" --json | first_id)
  if [ -n "$user_id" ]; then
    echo "    portal user $PORTAL_USERNAME already present -> skip"
    return
  fi

  account_id=$(sf data query -q "SELECT Id FROM Account WHERE Name = 'EstateHub Portal Households'" -o "$org" --json | first_id)
  [ -n "$account_id" ] || { echo "ERROR: portal account missing - run setup_self_registration first"; exit 1; }

  profile_id=$(sf data query -q "SELECT Id FROM Profile WHERE Name = 'EstateHub Customer'" -o "$org" --json | first_id)
  [ -n "$profile_id" ] || { echo "ERROR: profile EstateHub Customer missing - check the deploy"; exit 1; }

  contact_id=$(sf data query -q "SELECT Id FROM Contact WHERE Email = '$PORTAL_USERNAME' AND AccountId = '$account_id'" -o "$org" --json | first_id)
  if [ -z "$contact_id" ]; then
    echo "    creating the portal contact"
    contact_id=$(sf data create record -s Contact \
      -v "FirstName='Max' LastName='Mustermann' Email='$PORTAL_USERNAME' AccountId=$account_id" \
      -o "$org" --json | python3 -c "import sys,json; print(json.load(sys.stdin)['result']['id'])")
  fi

  echo "    creating the portal user $PORTAL_USERNAME"
  sf data create record -s User -v "Username='$PORTAL_USERNAME' Email='$PORTAL_USERNAME' \
FirstName='Max' LastName='Mustermann' Alias='mbuyer' CommunityNickname='mbuyer' \
TimeZoneSidKey='Europe/Berlin' LocaleSidKey='en_US' LanguageLocaleKey='en_US' EmailEncodingKey='UTF-8' \
ProfileId=$profile_id ContactId=$contact_id" -o "$org" >/dev/null
}

seed_agent_user() {
  local org="$1"
  local org_id user_id profile_id

  org_id=$(sf org display --target-org "$org" --json \
    | python3 -c "import sys,json; print(json.load(sys.stdin)['result']['id'].lower())")
  AGENT_USERNAME="agent.${org_id}@estatehub.test"

  user_id=$(sf data query -q "SELECT Id FROM User WHERE Username = '$AGENT_USERNAME'" -o "$org" --json | first_id)
  if [ -n "$user_id" ]; then
    echo "    agent user $AGENT_USERNAME already present -> skip creation"
  else
    profile_id=$(sf data query -q "SELECT Id FROM Profile WHERE Name = 'Standard Platform User'" -o "$org" --json | first_id)
    [ -n "$profile_id" ] || { echo "ERROR: profile Standard Platform User missing"; exit 1; }

    echo "    creating the agent user $AGENT_USERNAME"
    sf data create record -s User -v "Username='$AGENT_USERNAME' Email='$AGENT_USERNAME' \
FirstName='Erika' LastName='Agent' Alias='eagent' CommunityNickname='eagent' \
TimeZoneSidKey='Europe/Berlin' LocaleSidKey='en_US' LanguageLocaleKey='en_US' EmailEncodingKey='UTF-8' \
ProfileId=$profile_id" -o "$org" >/dev/null
  fi

  assign_permset "$org" "$AGENT_USERNAME"
}

run_seed_apex() {
  local org="$1" file="$2" placeholder="$3" value="$4"
  local tmp
  tmp=$(mktemp)
  trap 'rm -f "$tmp"; trap - RETURN' RETURN
  sed "s/$placeholder/$value/" "$file" > "$tmp"
  sf apex run -f "$tmp" -o "$org" >/dev/null
}

seed_portal_records() {
  echo "    seed: portal records for $PORTAL_USERNAME"
  run_seed_apex "$1" scripts/apex/seedPortalData.apex __PORTAL_USERNAME__ "$PORTAL_USERNAME"
}

seed_property_agents() {
  echo "    seed: property agents -> $AGENT_USERNAME"
  run_seed_apex "$1" scripts/apex/seedPropertyAgents.apex __AGENT_USERNAME__ "$AGENT_USERNAME"
}

create_org() {
  local org="$1"
  echo "    creating scratch org '$org'"
  sf org create scratch -f config/project-scratch-def.json -a "$org" -y "$DURATION"
}

# ---- Main flow ----

echo "==> [1/3] Bootstrap preconditions (fail-fast)"
sf org display --target-org DevHub >/dev/null 2>&1 \
  || { echo "ERROR: Dev Hub not authorized. Authorize the Dev Hub first."; exit 1; }

echo "==> [2/3] Core (idempotent, fails on any error)"

ORG_EXISTS=false
if sf org display --target-org "$ALIAS" >/dev/null 2>&1; then
  ORG_EXISTS=true
fi

if [ "$ORG_EXISTS" = "true" ] && [ "$RECREATE" != "true" ]; then
  echo "    org '$ALIAS' exists -> reuse (idempotent). Use RECREATE=true to rebuild."
else
  if [ "$ORG_EXISTS" = "true" ]; then
    echo "    org '$ALIAS' exists; RECREATE=true -> delete + recreate"
    sf org delete scratch --target-org "$ALIAS" --no-prompt
  fi
  create_org "$ALIAS"
fi

# 1. Deploy metadata in two stages (objects must exist before data import).
#    Stage 1 holds back ONLY the guest profile: it needs the Guest User
#    License, which the org provisions together with the Experience site.
#    The customer profile must ship in stage 1 - Network references it as
#    the self-registration profile and fails to deploy without it.
PROFILES_DIR="force-app/main/default/profiles"
GUEST_PROFILE_NAME="EstateHub Profile.profile-meta.xml"
PROFILES_HOLD="$(mktemp -d)"

echo "    deploying metadata (stage 1: without the guest profile)"
mv "$PROFILES_DIR/$GUEST_PROFILE_NAME" "$PROFILES_HOLD/"
trap 'if [ -f "$PROFILES_HOLD/$GUEST_PROFILE_NAME" ]; then mv "$PROFILES_HOLD/$GUEST_PROFILE_NAME" "$PROFILES_DIR/"; fi' EXIT
sf project deploy start --target-org "$ALIAS" --source-dir force-app

# 1b. Publish the Experience site so guest access goes live (idempotent)
echo "    publishing Experience site"
sf community publish --name "EstateHub" --target-org "$ALIAS"

echo "    deploying metadata (stage 2: guest profile)"
mv "$PROFILES_HOLD/$GUEST_PROFILE_NAME" "$PROFILES_DIR/"
trap - EXIT
sf project deploy start --target-org "$ALIAS" --source-dir "$PROFILES_DIR/$GUEST_PROFILE_NAME"

# 2. Assign permission set (idempotent)
ADMIN_USERNAME=$(sf org display --target-org "$ALIAS" --json \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['result']['username'])")
assign_permset "$ALIAS" "$ADMIN_USERNAME"

# 3. Self-registration prerequisites (data, not metadata)
setup_self_registration "$ALIAS"
seed_portal_user "$ALIAS"
seed_agent_user "$ALIAS"

# 4. Seed data (idempotent)
seed_properties "$ALIAS"
seed_portal_records "$ALIAS"
seed_property_agents "$ALIAS"

echo "==> [3/3] Optional post-install"
if [ "$WITH_CMS" = "true" ]; then
  echo "    [cms] seeding demo guides"
  SF_TARGET_ORG="$ALIAS" node scripts/setup/importCmsContent.mjs
else
  echo "    [cms] skipped (set WITH_CMS=true to enable)"
fi

if [ "$WITH_AI" = "true" ]; then
  if [ -n "${LLM_API_KEY:-}" ]; then
    echo "    [ai] writing LLM key into the external credential"
    SF_TARGET_ORG="$ALIAS" node scripts/setup/setExternalCredential.mjs
  else
    echo "    [ai] WARNING: WITH_AI=true but LLM_API_KEY is not set -> skipped"
  fi
else
  echo "    [ai] skipped (set WITH_AI=true and LLM_API_KEY to enable)"
fi

sf org open --target-org "$ALIAS"
echo "==> org:init complete for alias '$ALIAS' (portal user: $PORTAL_USERNAME, agent: $AGENT_USERNAME)"
