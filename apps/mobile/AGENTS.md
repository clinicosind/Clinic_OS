# Phone app (Expo SDK 58)

- Expo changes every SDK: check https://docs.expo.dev/versions/v58.0.0/ before using an API, and add packages with `npx expo install <package>`.
- Clinic rules (roles, slots, allergies, notes) come from `@saarthi/core`. Fix or extend them there, never here.
- Screens live in `src/app/` (Expo Router). Logic that Node can test lives in `src/lib/` without React Native imports; its tests are in the root `tests/` folder.
- `android/` and `ios/` are generated. Configure native behaviour in `app.json`.
- Never put a secret key in this app. WhatsApp and SMS are not sent; screens must say so.
