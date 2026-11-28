import { createNetworkConfig } from "@mysten/dapp-kit";
import { getFullnodeUrl } from "@mysten/sui.js/client";

import { PACKAGE_ID } from "./constants";

const { networkConfig } = createNetworkConfig({
  testnet: {
    url: getFullnodeUrl("testnet"),
    variables: { packageId: PACKAGE_ID },
  },
  mainnet: {
    url: getFullnodeUrl("mainnet"),
    variables: { packageId: PACKAGE_ID },
  },
});

export { networkConfig };
