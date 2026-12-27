# appmodule

Registration of the agent-manager app-core module with app-core, and staging of its packaged files. `appModuleManifest.ts` stays at the src root, see `../README.md`.

- `AppCoreRegistration.ts` - `attemptRegistration`: registers the module with app-core.
- `appModuleStaging.ts` - staged module folders under the config dir, packaged-install check.
- `registerAfterUpdate.ts` - re-registration after a CLI update (`readAppModuleVersion`).
- `*.test.ts` - tests of the file with the same name.
