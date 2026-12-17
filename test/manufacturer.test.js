import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCertificatePem, parseRkpManufacturer } from "../src/analyzer.js";

// Leaf certificate from a real realme RKP keybox.
const REALME_LEAF = `-----BEGIN CERTIFICATE-----
MIIB/zCCAaWgAwIBAgIQDMGjkfotWVzTbyAUTwNmbDAKBggqhkjOPQQDAjApMRMw
EQYDVQQKEwpHb29nbGUgTExDMRIwEAYDVQQDEwlEcm9pZCBDQTMwHhcNMjYxMjE0
MDkzMDI3WhcNMjYxMjI3MDc1NDA4WjA5MQwwCgYDVQQKEwNURUUxKTAnBgNVBAMT
IDBjYzFhMzkxZmEyZDU5NWNkMzZmMjAxNDRmMDM2NjZjMFkwEwYHKoZIzj0CAQYI
KoZIzj0DAQcDQgAEOeyYGF0IFfOztZy7vLSLhBc1jyHi8CjFFp8RzzU29ARN/RZw
iCOXDsL2Txl6QoUMFloM72ditrJZaiuLnV3miqOBnjCBmzAdBgNVHQ4EFgQUmBMX
8dBWgATKnRjetGL6qAI1WlowHwYDVR0jBBgwFoAUAT9Psaf7LRDu1TMI8AksvEgA
bjcwDwYDVR0TAQH/BAUwAwEB/zAOBgNVHQ8BAf8EBAMCAgQwOAYKKwYBBAHWeQIB
HgQqpQEYIANmcmVhbG1lBaEBbE5PVF9BUFBST1ZFRAcaATTaaQhmb3JhbmdlMAoG
CCqGSM49BAMCA0gAMEUCIQCVgh9We0CfqKqKqv5Z0M8RbhZMmmX4tdU99wJ3I6yG
oAIgQFDEQI7yISaWeg0/CPCG4OOsFqEQKfKPLtHx8fLgrms=
-----END CERTIFICATE-----`;

function leafWithExtension(hex) {
  return { extensions: [{ oid: "1.3.6.1.4.1.11129.2.1.30", value: Buffer.from(hex, "hex") }] };
}

test("parseRkpManufacturer reads the vendor from a real leaf certificate", () => {
  const leaf = parseCertificatePem(REALME_LEAF);
  assert.equal(parseRkpManufacturer(leaf), "realme");
});

test("parseRkpManufacturer reads Xiaomi from an approved-device payload", () => {
  // A5 01 02 03 66 "Xiaomi" 05 A3 01 68 "APPROVED"...
  const hex = "a5010203665869616f6d6905a30168415050524f56454402784037396132643566323634346434376532353962636361326365646466616639336165313265326534306435343065363565616263613962363535353530353836066550484f4e45071a013528ed08666f72616e6765";
  assert.equal(parseRkpManufacturer(leafWithExtension(hex)), "Xiaomi");
});

test("parseRkpManufacturer reads a single-byte-text vendor like realme", () => {
  const hex = "a501182003667265616c6d6505a1016c4e4f545f415050524f564544071a0134da6908666f72616e6765";
  assert.equal(parseRkpManufacturer(leafWithExtension(hex)), "realme");
});

test("parseRkpManufacturer skips a device id whose bytes look like text", () => {
  // A5 01 01 | 03 67 "OnePlus" | 05 A3 01 68 "APPROVED" | 02 78 40 <64-char id> | 06 66 "TABLET"
  const hex = "a5010103674f6e65506c757305a30168415050524f5645440278403232303433333138663664616331626639326631383032343139656333303463386331393133633361653637393061346535613162343166383439623331373006665441424c4554071a0135011508666f72616e6765";
  assert.equal(parseRkpManufacturer(leafWithExtension(hex)), "OnePlus");
});

test("parseRkpManufacturer returns null when the extension is missing", () => {
  assert.equal(parseRkpManufacturer({ extensions: [] }), null);
  assert.equal(parseRkpManufacturer({}), null);
  assert.equal(parseRkpManufacturer(null), null);
});

test("parseRkpManufacturer returns null for a malformed payload", () => {
  assert.equal(parseRkpManufacturer(leafWithExtension("a5ff")), null);
  assert.equal(parseRkpManufacturer(leafWithExtension("00")), null);
});
