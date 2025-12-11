import { http, createConfig } from 'wagmi';
import { mainnet } from 'wagmi/chains';
import { getDefaultConfig } from '@rainbow-me/rainbowkit';

// Define Story Protocol Aenaid Testnet
const storyAenaid = {
  id: 1315,
  name: 'Story IP Aenaid Testnet',
  nativeCurrency: {
    decimals: 18,
    name: 'IP',
    symbol: 'IP',
  },
  rpcUrls: {
    default: {
      http: ['https://aeneid.storyrpc.io'],
    },
    public: {
      http: ['https://aeneid.storyrpc.io'],
    },
  },
  blockExplorers: {
    default: {
      name: 'Story Explorer',
      url: 'https://aeneid.storyscan.xyz',
    },
  },
  testnet: true,
} as const;

// Create wagmi config with RainbowKit
export const config = getDefaultConfig({
  appName: 'IPFi Platform',
  projectId: '99b743faf0c2a506af938f354c3bb254', // Reown Project ID
  chains: [storyAenaid, mainnet],
  transports: {
    [storyAenaid.id]: http('https://aeneid.storyrpc.io'),
    [mainnet.id]: http(),
  },
  ssr: false,
});

// Export chain for use in components
export { storyAenaid };

// Export wagmiConfig as alias for config
export const wagmiConfig = config;

// Contract addresses (update after deployment)
export const CONTRACTS = {
  adminRegistry: import.meta.env.VITE_ADMIN_REGISTRY_ADDRESS || '',
  crewNFT: import.meta.env.VITE_CREW_NFT_ADDRESS || '',
  paymentSplitterFactory: import.meta.env.VITE_PAYMENT_SPLITTER_FACTORY_ADDRESS || '',
  fractionFactory: import.meta.env.VITE_FRACTION_FACTORY_ADDRESS || '',
  remixLinker: import.meta.env.VITE_REMIX_LINKER_ADDRESS || '',
};

export default config;
