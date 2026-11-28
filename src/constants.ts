export const PACKAGE_ID =
  import.meta.env.VITE_PACKAGE_ID ??
  "0x7693729a8ed59015b37d9559ce472b58b6d8eb34e69336e4f03bf725d7834450";

// The testnet package has no upgrade yet; badges and equipment share this type origin.
export const ORIGINAL_PACKAGE_ID =
  import.meta.env.VITE_ORIGINAL_PACKAGE_ID ?? PACKAGE_ID;

export const SEASON_OBJECT_ID = import.meta.env.VITE_SEASON_OBJECT_ID ?? "";
export const API_URL = import.meta.env.VITE_API_URL ?? "";
export const DEVNET = "testnet";
