export function assertSeedTarget({ emulatorHost, allowProd }: { emulatorHost?: string; allowProd?: boolean }): void {
  if (emulatorHost) {
    if (emulatorHost.startsWith("127.0.0.1:") || emulatorHost.startsWith("localhost:")) {
      return;
    }
    throw new Error("catalog seed: refusing — set FIRESTORE_EMULATOR_HOST or pass --allow-prod");
  }
  if (allowProd === true) {
    return;
  }
  throw new Error("catalog seed: refusing — set FIRESTORE_EMULATOR_HOST or pass --allow-prod");
}
