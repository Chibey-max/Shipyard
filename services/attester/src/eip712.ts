import { TypedDataEncoder, keccak256, toUtf8Bytes, type BaseWallet } from "ethers";

/** Mirrors `MeIdAttestation` in contracts/solidity/src/MeIdAttestation.sol. */
export interface MeIdAttestation {
  subject: string;
  didHash: string;
  kycLevel: number;
  issuedAt: number;
  expiresAt: number;
  /** uint256 as a 0x-prefixed 32-byte hex string */
  nonce: string;
}

export interface Eip712Domain {
  name: string;
  version: string;
  chainId: number;
  verifyingContract: string;
}

export const DOMAIN_NAME = "Shipyard MeIdRegistry";
export const DOMAIN_VERSION = "1";

export const ATTESTATION_TYPES = {
  MeIdAttestation: [
    { name: "subject", type: "address" },
    { name: "didHash", type: "bytes32" },
    { name: "kycLevel", type: "uint8" },
    { name: "issuedAt", type: "uint64" },
    { name: "expiresAt", type: "uint64" },
    { name: "nonce", type: "uint256" },
  ],
};

export const REVOKE_TYPES = {
  Revoke: [
    { name: "subject", type: "address" },
    { name: "nonce", type: "uint256" },
  ],
};

export const ROTATE_TYPES = {
  RotateAttester: [
    { name: "oldAttester", type: "address" },
    { name: "newAttester", type: "address" },
    { name: "nonce", type: "uint256" },
  ],
};

export function registryDomain(chainId: number, registry: string): Eip712Domain {
  return { name: DOMAIN_NAME, version: DOMAIN_VERSION, chainId, verifyingContract: registry };
}

/** keccak256 of the DID string, as stored on chain. The DID itself never leaves the attester. */
export function didHash(did: string): string {
  return keccak256(toUtf8Bytes(did));
}

export function attestationDigest(domain: Eip712Domain, att: MeIdAttestation): string {
  return TypedDataEncoder.hash(domain, ATTESTATION_TYPES, att);
}

export function attestationStructHash(att: MeIdAttestation): string {
  return TypedDataEncoder.from(ATTESTATION_TYPES).hash(att);
}

export function domainSeparator(domain: Eip712Domain): string {
  return TypedDataEncoder.hashDomain(domain);
}

/** 65-byte r||s||v signature (v = 27 or 28), as MeIdRegistry expects. */
export function signAttestation(wallet: BaseWallet, domain: Eip712Domain, att: MeIdAttestation): Promise<string> {
  return wallet.signTypedData(domain, ATTESTATION_TYPES, att);
}

export function signRevoke(wallet: BaseWallet, domain: Eip712Domain, subject: string, nonce: string): Promise<string> {
  return wallet.signTypedData(domain, REVOKE_TYPES, { subject, nonce });
}

export function signRotate(
  wallet: BaseWallet,
  domain: Eip712Domain,
  oldAttester: string,
  newAttester: string,
  nonce: string,
): Promise<string> {
  return wallet.signTypedData(domain, ROTATE_TYPES, { oldAttester, newAttester, nonce });
}
