type Digest = (data: BufferSource) => Promise<ArrayBuffer>;

/**
 * Phones have no Web Crypto, but signing a note needs a SHA-256 fingerprint. This adds only that
 * part, so the shared signing code runs the same on the phone and in the browser.
 */
export function installDigest(target: { crypto?: Crypto }, sha256: Digest): void {
  if (target.crypto?.subtle) return;
  const subtle = {
    digest: async (algorithm: string, data: BufferSource) => {
      if (algorithm !== "SHA-256") throw new Error(`Unsupported digest: ${algorithm}`);
      return sha256(data);
    },
  };
  target.crypto = Object.assign(target.crypto ?? {}, { subtle }) as unknown as Crypto;
}
