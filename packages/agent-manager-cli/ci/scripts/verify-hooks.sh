#!/usr/bin/env bash
# agent-manager specifics of the shared CI verification (node_modules/@wadeck-app/shared-cli/ci/verify/, README.md there). Sourced by the shared
# lib.sh through VERIFY_HOOKS, never run. Everything generic (install, --version, self-check, update, rollback, block, re-install) is the shared scripts' job.
#
# Run locally (after `npm ci`, with npm configured for GitHub Packages):
#   export VERIFY_PACKAGE=@wadeck-app/agent-manager-cli VERIFY_BIN=agent-manager VERIFY_CONFIG_DIR_VAR=AGENT_MANAGER_CONFIG_DIR
#   export VERIFY_HOOKS="$PWD/packages/agent-manager-cli/ci/scripts/verify-hooks.sh"
#   bash node_modules/@wadeck-app/shared-cli/ci/verify/verify-install.sh <version>
#   bash node_modules/@wadeck-app/shared-cli/ci/verify/verify-update.sh <version>
# The config folder of the CLI is $VERIFY_CONFIG_DIR (the shared lib exports AGENT_MANAGER_CONFIG_DIR to it): the staged copy of the app-module,
# the update state, the updater logs and blocked-versions.json live there.

# --- both scripts -------------------------------------------------------------------------------------------------------

# End of isolate_env. Nothing listens on APP_CORE_PORT: a run of the CLI can never reach the app-core of the user (port 4850 or the one it wrote).
# APP_CORE_CONFIG_DIR is a folder of the temp root, never the real ~/.config/app-core: `cli register` leaves its pending registration there when
# app-core is not running.
verify_hook_isolate() {
  export APP_CORE_CONFIG_DIR="$VERIFY_ROOT/app-core"
  mkdir -p "$APP_CORE_CONFIG_DIR"
  APP_CORE_PORT="$(free_port)"
  export APP_CORE_PORT
  echo "app-core is not running: APP_CORE_PORT=$APP_CORE_PORT (nothing listens there), APP_CORE_CONFIG_DIR=$APP_CORE_CONFIG_DIR"
}

# --- verify-install.sh --------------------------------------------------------------------------------------------------

verify_hook_install() {
  local status_code=0 package_dir

  step "(d) with no daemon running: status fails explicitly (exit 3, with the fix), stop is a no-op that says so"
  # `start` is not run here: it would leave a daemon process on the runner (the daemon itself is covered by the tests of the package).
  run_cli status || status_code=$?
  [ "$status_code" -eq 3 ] || fail "agent-manager status exited $status_code with no daemon running: expected 3"
  assert_contains "agent-manager status" "daemon is not running" "$(last_stderr)"
  assert_contains "agent-manager status" "agent-manager start --detach" "$(last_stderr)"
  run_cli stop || fail "agent-manager stop exited with status $? with no daemon running: it must be a no-op"
  assert_contains "agent-manager stop" "nothing to stop" "$(last_stdout)"

  step "(e) the package ships the app-module (the Agents pages of app-core) and 'agent-manager cli register' defers it when app-core is not running"
  package_dir="$(installed_package_dir)"
  assert_file "the packaged manifest of the app-module" "$package_dir/app-module/manifest.json"
  assert_contains "the packaged manifest of the app-module" "\"id\": \"agent-manager\"" "$(cat "$package_dir/app-module/manifest.json")"
  assert_contains "the packaged manifest of the app-module" "\"version\": \"$VERSION\"" "$(cat "$package_dir/app-module/manifest.json")"
  echo "APP_CORE_PORT=$APP_CORE_PORT APP_CORE_CONFIG_DIR=$APP_CORE_CONFIG_DIR"
  run_cli cli register --json || fail "agent-manager cli register exited with status $? (it must defer when app-core is not running)"
  assert_contains "agent-manager cli register" "\"status\": \"deferred\"" "$(last_stdout)"
  # The copy app-core will load at its next start lives in the config folder: it must survive an update or removal of the npm folder.
  assert_file "the staged copy of the app-module" "$VERIFY_CONFIG_DIR/app-module/$VERSION/manifest.json"
  assert_file "the pending registration for app-core" "$APP_CORE_CONFIG_DIR/modules/agent-manager.json"
  run_cli cli unregister --json || fail "agent-manager cli unregister exited with status $?"
  [ ! -e "$APP_CORE_CONFIG_DIR/modules/agent-manager.json" ] || fail "agent-manager cli unregister left the pending registration $APP_CORE_CONFIG_DIR/modules/agent-manager.json"
  [ ! -e "$VERIFY_CONFIG_DIR/app-module" ] || fail "agent-manager cli unregister left the staged copy $VERIFY_CONFIG_DIR/app-module"
  echo "ok: the pending registration and the staged copy were removed"

  step "(f) with no app-core config folder at all (app-core not installed), cli register is skipped: exit 0, nothing written there"
  local missing_app_core_dir="$VERIFY_ROOT/no-app-core-installed"
  APP_CORE_CONFIG_DIR="$missing_app_core_dir" run_cli cli register --json || fail "agent-manager cli register exited with status $? (it must be skipped when app-core is not installed)"
  assert_contains "agent-manager cli register" "\"status\": \"skipped\"" "$(last_stdout)"
  [ ! -e "$missing_app_core_dir" ] || fail "agent-manager cli register created $missing_app_core_dir: a machine without app-core must get no app-core folder"
  APP_CORE_CONFIG_DIR="$missing_app_core_dir" run_cli cli unregister --json || fail "agent-manager cli unregister exited with status $?"
  echo "ok: nothing was written for a missing app-core"
}

# --- verify-update.sh ---------------------------------------------------------------------------------------------------

# The registration after an update is done by the updater of the version being REPLACED, not by the new one: the check of the second update can
# only hold for a previous version whose updater knows how (its bundle carries the capability marker, see UPDATER_CAPABILITIES). The previous versions
# published before the app-module existed have no such updater: the check is skipped, loudly.
AM_MARKER="reregister-on-update:v1"
AM_PREVIOUS_RE_REGISTERS=0
AM_PREVIOUS_SHIPS_APP_MODULE=0
# 1 from the end of the update step to the end of the rollback step: an exit in between dumps the diagnostics (see verify_hook_cleanup).
AM_ROLLBACK_PENDING=0

verify_hook_after_previous_install() {
  local updater="$(installed_package_dir)/agent-manager-updater.cjs"
  echo "APP_CORE_PORT=$APP_CORE_PORT APP_CORE_CONFIG_DIR=$APP_CORE_CONFIG_DIR"
  [ -f "$updater" ] || fail "the updater bundle $updater of $PREVIOUS does not exist: cannot tell whether it re-registers the app-module"
  if grep -q "$AM_MARKER" "$updater"; then
    AM_PREVIOUS_RE_REGISTERS=1
    echo "the updater of $PREVIOUS carries '$AM_MARKER': the update from it is checked to re-register the app-module"
  else
    echo "the updater of $PREVIOUS has no '$AM_MARKER': it cannot re-register the app-module after an update"
  fi
  if [ -f "$(installed_package_dir)/app-module/manifest.json" ]; then
    AM_PREVIOUS_SHIPS_APP_MODULE=1
  fi
  echo "previous version ships the app-module: $AM_PREVIOUS_SHIPS_APP_MODULE"
}

verify_hook_after_update() {
  step "(e2b) the update did NOT register the app-module: the first registration is explicit"
  [ ! -e "$VERIFY_CONFIG_DIR/app-module" ] || fail "the update staged the app-module although it was never registered ($VERIFY_CONFIG_DIR/app-module)"
  [ ! -e "$APP_CORE_CONFIG_DIR/modules/agent-manager.json" ] || fail "the update registered the app-module with app-core although it was never registered"
  echo "ok: nothing was registered by the update"

  step "(e2c) agent-manager cli register (app-core is not running: deferred)"
  run_cli cli register --json || fail "agent-manager cli register exited with status $?"
  assert_contains "agent-manager cli register" "\"status\": \"deferred\"" "$(last_stdout)"
  assert_file "the staged copy of the app-module" "$VERIFY_CONFIG_DIR/app-module/$VERSION/manifest.json"
  assert_file "the pending registration for app-core" "$APP_CORE_CONFIG_DIR/modules/agent-manager.json"
  AM_ROLLBACK_PENDING=1
}

verify_hook_after_rollback() {
  AM_ROLLBACK_PENDING=0
  # The module was registered before: the second update must register it again. The pending registration is removed to see it come back.
  rm -f "$APP_CORE_CONFIG_DIR/modules/agent-manager.json"
  echo "info: the pending registration was removed, the second update must write it again"
}

# Replaces the default re-install (step 5). A build that knows `cli update --allow-blocked` is asked to lift the block itself; an older one
# (the probe is `cli update --help`) gets the block removed by hand, as the refusal message tells the user, and says so.
verify_hook_reinstall() {
  # The probe is the help of the command itself: the words "allow-blocked" are also in the refusal message of the updater bundle (shared-updater
  # 025), which a build can carry without the CLI option (shared-cli 057+): a grep of the bundle said yes for 996dd6b and the option was refused
  # (run 47645979067).
  local help_status=0
  run_cli cli update --help || help_status=$?
  if [ "$help_status" -eq 0 ] && printf '%s' "$(last_stdout)$(last_stderr)" | grep -qF -- "--allow-blocked"; then
    echo "info: the installed $PREVIOUS knows --allow-blocked: cli update --allow-blocked"
    update_to "$VERSION" --allow-blocked
  else
    echo "info: the installed $PREVIOUS has no --allow-blocked: deleting $VERIFY_CONFIG_DIR/blocked-versions.json by hand (loud, on purpose)"
    rm -f "$VERIFY_CONFIG_DIR/blocked-versions.json"
    update_to "$VERSION"
  fi
}

verify_hook_after_second_update() {
  step "(e4) the second update registers the app-module again (it was registered)"
  assert_file "the staged copy of the app-module after the second update" "$VERIFY_CONFIG_DIR/app-module/$VERSION/manifest.json"
  if [ "$AM_PREVIOUS_SHIPS_APP_MODULE" = "1" ] && [ "$AM_PREVIOUS_RE_REGISTERS" = "1" ]; then
    assert_file "the pending registration for app-core, written by the update" "$APP_CORE_CONFIG_DIR/modules/agent-manager.json"
    assert_contains "the log file of the updater" "re-registering the Agents pages" "$(cat "$VERIFY_CONFIG_DIR"/logs/*.ndjson)"
  elif [ "$AM_PREVIOUS_SHIPS_APP_MODULE" != "1" ]; then
    echo "SKIPPED: the pending registration written by the update: $PREVIOUS ships no app-module, so its updater cannot register one (the check applies from the next release on)"
  else
    echo "SKIPPED: the pending registration written by the update: the updater that ran is the one of $PREVIOUS, which has no '$AM_MARKER' (it is the first release after that one that can be checked this way)"
  fi
}

# On exit, success or failure. A rollback refusal ("Invalid or missing previousVersion") was seen once on Windows (run 72) with no way to tell who
# rewrote the state: when the script ends between the update and the end of the rollback step, show the state file and the updater log so the next
# occurrence is explained by the CI log alone.
verify_hook_cleanup() {
  if [ "$AM_ROLLBACK_PENDING" = "1" ]; then
    echo "--- the script ended before the rollback step was done: update-state.json ($VERIFY_CONFIG_DIR/update-state.json):"
    cat "$VERIFY_CONFIG_DIR/update-state.json" 2>&1 || echo "(unreadable)"
    echo
    echo "--- updater log (last 40 lines):"
    cat "$VERIFY_CONFIG_DIR"/logs/*.ndjson 2>&1 | tail -n 40 || echo "(no log)"
  fi
}
