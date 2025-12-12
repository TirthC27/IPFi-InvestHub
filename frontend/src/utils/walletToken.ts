// Helper functions for adding tokens to wallet via wallet_watchAsset

export interface TokenDetails {
  address: string;
  symbol: string;
  decimals: number;
  image?: string;
  name?: string;
}

// Add a token to the user's wallet using wallet_watchAsset
export const addTokenToWallet = async (token: TokenDetails): Promise<boolean> => {
  const ethereum = (window as any).ethereum;
  if (!ethereum) {
    console.error('No ethereum provider found');
    return false;
  }

  try {
    const wasAdded = await ethereum.request({
      method: 'wallet_watchAsset',
      params: {
        type: 'ERC20',
        options: {
          address: token.address,
          symbol: token.symbol,
          decimals: token.decimals,
          image: token.image || '',
        },
      },
    });

    if (wasAdded) {
      console.log(`Token ${token.symbol} was added to wallet`);
      return true;
    } else {
      console.log(`User declined to add token ${token.symbol}`);
      return false;
    }
  } catch (error) {
    console.error('Error adding token to wallet:', error);
    return false;
  }
};

// Add CrewNFT token to wallet (for created assets)
export const addCrewNFTToWallet = async (
  tokenId: string | number,
  _name: string
): Promise<boolean> => {
  const crewNFTAddress = (import.meta as any).env?.VITE_CREW_NFT_ADDRESS;
  
  if (!crewNFTAddress) {
    console.error('CrewNFT contract address not configured');
    return false;
  }

  // For NFTs we can't use wallet_watchAsset as it's for ERC20
  // Instead, we'll open the explorer link
  const explorerUrl = `https://aeneid.storyscan.xyz/token/${crewNFTAddress}?a=${tokenId}`;
  window.open(explorerUrl, '_blank');
  return true;
};

// Add fraction token to wallet (for investors)
export const addFractionTokenToWallet = async (
  fractionTokenAddress: string,
  symbol: string,
  name: string
): Promise<boolean> => {
  return addTokenToWallet({
    address: fractionTokenAddress,
    symbol: symbol.slice(0, 11), // MetaMask limits symbol to 11 chars
    decimals: 18,
    name,
  });
};

// Format token symbol for IPFi fraction tokens
export const formatFractionSymbol = (tokenId: string | number): string => {
  return `IPF${tokenId}`;
};
