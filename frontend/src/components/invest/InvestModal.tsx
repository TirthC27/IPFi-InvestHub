import { useState, useEffect } from 'react';
import { useAccount, useSendTransaction, useWaitForTransactionReceipt, useChainId, useSwitchChain } from 'wagmi';
import { parseEther } from 'viem';
import {
  X,
  Wallet,
  TrendingUp,
  AlertCircle,
  Loader2,
  CheckCircle,
  Info,
  ExternalLink,
  Coins,
} from 'lucide-react';
import { Post, api } from '../../utils/api';
import { formatEth } from '../../utils/contracts';
import { storyAenaid } from '../../utils/wallet';

// Use chain ID from wallet config
const STORY_AENAID_CHAIN_ID = storyAenaid.id;

interface InvestModalProps {
  post: Post;
  onClose: () => void;
  onSuccess: () => void;
}

interface AssetInfo {
  assetId: number;
  assetName: string;
  tokenSymbol: string;
  creator: string;
  valuation: string;
  pricePerToken: string;
  availableForSale: string;
}

export default function InvestModal({ post, onClose, onSuccess }: InvestModalProps) {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();
  
  // Direct transaction sending
  const { 
    data: txHash, 
    sendTransaction, 
    isPending: isSending,
    error: sendError,
    reset: resetTx
  } = useSendTransaction();
  
  const { 
    isLoading: isConfirming, 
    isSuccess: isConfirmed 
  } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  const [amount, setAmount] = useState('0.01');
  const [error, setError] = useState<string | null>(null);
  const [assetInfo, setAssetInfo] = useState<AssetInfo | null>(null);
  const [expectedTokens, setExpectedTokens] = useState<string>('0');
  const [expectedOwnership, setExpectedOwnership] = useState<number>(0);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [tokensReceived, setTokensReceived] = useState<string>('');
  
  // Check if on correct network
  const isWrongNetwork = chainId !== STORY_AENAID_CHAIN_ID;

  // Load expected tokens when amount changes
  useEffect(() => {
    if (assetInfo && amount && parseFloat(amount) > 0) {
      calculateExpectedTokens();
    }
  }, [amount, assetInfo]);

  // Try to load asset info on mount
  useEffect(() => {
    loadAssetInfo();
  }, [post]);

  const loadAssetInfo = async () => {
    // Try to get asset info from the new token system
    // This would require the asset to have been created with the new system
    try {
      if (post.tokenId) {
        const info = await api.getAssetTokenInfo(parseInt(post.tokenId));
        if (info) {
          setAssetInfo({
            assetId: info.assetId,
            assetName: info.assetName,
            tokenSymbol: info.tokenSymbol,
            creator: info.creator,
            valuation: info.valuation,
            pricePerToken: info.pricePerToken,
            availableForSale: info.availableForSale,
          });
        }
      }
    } catch (err) {
      // Asset may not be in the new system yet
      console.log('Asset not in new token system, using direct transfer');
    }
  };

  const calculateExpectedTokens = async () => {
    if (!assetInfo || !address || !amount) return;
    
    setLoadingPreview(true);
    try {
      const result = await api.prepareAssetInvestment({
        assetId: assetInfo.assetId,
        investor: address,
        amountIP: amount,
      });
      setExpectedTokens(result.expectedTokens);
      setExpectedOwnership(result.expectedOwnershipBps / 100);
    } catch (err) {
      console.error('Failed to calculate expected tokens:', err);
    } finally {
      setLoadingPreview(false);
    }
  };

  // Handle send error
  useEffect(() => {
    if (sendError) {
      const errMsg = sendError.message || 'Transaction failed';
      if (errMsg.includes('User rejected') || errMsg.includes('user rejected')) {
        setError('Transaction was cancelled');
      } else if (errMsg.includes('insufficient funds')) {
        setError('Insufficient IP tokens in wallet');
      } else {
        setError('Transaction failed. Please try again.');
      }
      console.error('Transaction error:', sendError);
    }
  }, [sendError]);

  // Handle success - record investment on backend
  useEffect(() => {
    if (isConfirmed && txHash) {
      recordInvestment(txHash);
    }
  }, [isConfirmed, txHash]);

  const recordInvestment = async (hash: string) => {
    try {
      if (assetInfo) {
        // New token system - record with asset ID
        const result = await api.recordAssetInvestment({
          assetId: assetInfo.assetId,
          investor: address || '',
          txHash: hash,
        });
        setTokensReceived(result.tokensReceived);
      } else {
        // Legacy system - simple record
        await api.invest({
          tokenId: post.tokenId || post.id || '',
          amount,
          buyer: address || '',
          txHash: hash,
        });
      }
    } catch (err) {
      console.error('Failed to record investment:', err);
    }
  };

  const handleSwitchNetwork = async () => {
    try {
      await switchChain({ chainId: STORY_AENAID_CHAIN_ID });
    } catch (err) {
      console.error('Failed to switch network:', err);
      setError('Failed to switch network. Please switch manually in your wallet.');
    }
  };

  const handleInvest = async () => {
    if (!amount || !address || !post.owner) {
      setError('Missing required information');
      return;
    }

    if (isWrongNetwork) {
      setError('Please switch to Story Aenaid Testnet');
      return;
    }

    if (address.toLowerCase() === post.owner.toLowerCase()) {
      setError('You cannot invest in your own asset');
      return;
    }

    try {
      setError(null);
      resetTx();

      const valueWei = parseEther(amount);
      
      if (assetInfo) {
        // New token system - call factory invest()
        const prepareResult = await api.prepareAssetInvestment({
          assetId: assetInfo.assetId,
          investor: address,
          amountIP: amount,
        });
        
        // Send transaction to factory contract
        sendTransaction({
          to: prepareResult.txData.to as `0x${string}`,
          data: prepareResult.txData.data as `0x${string}`,
          value: BigInt(prepareResult.txData.value),
          chainId: STORY_AENAID_CHAIN_ID,
        });
      } else {
        // Legacy: Send IP tokens directly to asset owner
        sendTransaction({
          to: post.owner as `0x${string}`,
          value: valueWei,
          chainId: STORY_AENAID_CHAIN_ID,
        });
      }
    } catch (err: any) {
      console.error('Invest error:', err);
      setError(err.message || 'Failed to send transaction');
    }
  };

  const presetAmounts = ['0.01', '0.05', '0.1', '0.5', '1'];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative glass-card rounded-2xl max-w-md w-full p-6 animate-fade-in">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {!isConfirmed ? (
          <>
            {/* Header */}
            <div className="text-center mb-6">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-neon-purple to-neon-cyan flex items-center justify-center mx-auto mb-4">
                {assetInfo ? <Coins className="w-7 h-7 text-white" /> : <Wallet className="w-7 h-7 text-white" />}
              </div>
              <h2 className="text-xl font-bold text-white">
                {assetInfo ? 'Buy Fractional Tokens' : 'Invest in IP Asset'}
              </h2>
              <p className="text-gray-400 text-sm mt-1">
                {assetInfo 
                  ? `Purchase ${assetInfo.tokenSymbol} tokens`
                  : 'Send IP tokens to support this creator'
                }
              </p>
            </div>

            {/* Post Preview */}
            <div className="flex items-center space-x-3 p-3 bg-white/5 rounded-xl mb-6">
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-neon-purple/50 to-neon-cyan/50 flex items-center justify-center text-white text-lg font-bold">
                {post.title?.charAt(0) || '#'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-white font-medium truncate">{post.title}</p>
                <p className="text-gray-400 text-sm">
                  By {post.owner?.slice(0, 6)}...{post.owner?.slice(-4)}
                </p>
              </div>
              {assetInfo && (
                <div className="text-right">
                  <p className="text-neon-cyan font-medium text-sm">{assetInfo.tokenSymbol}</p>
                  <p className="text-gray-500 text-xs">10,000 total</p>
                </div>
              )}
            </div>

            {/* Investment Info */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="p-3 bg-white/5 rounded-xl text-center">
                <p className="text-lg font-bold text-white">
                  {assetInfo ? assetInfo.valuation : formatEth(post.totalInvested || '0')} IP
                </p>
                <p className="text-xs text-gray-400">
                  {assetInfo ? 'Valuation' : 'Total Invested'}
                </p>
              </div>
              <div className="p-3 bg-white/5 rounded-xl text-center">
                <p className="text-lg font-bold text-neon-cyan">
                  {assetInfo ? parseFloat(assetInfo.availableForSale).toLocaleString() : post.investorCount || 0}
                </p>
                <p className="text-xs text-gray-400">
                  {assetInfo ? 'Tokens Available' : 'Investors'}
                </p>
              </div>
            </div>

            {/* Amount Input */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Investment Amount (IP)
              </label>
              <div className="relative">
                <input
                  type="number"
                  step="0.01"
                  min="0.001"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-lg placeholder-gray-500 focus:outline-none focus:border-neon-purple/50"
                  placeholder="0.00"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400">
                  IP
                </span>
              </div>
            </div>

            {/* Preset Amounts */}
            <div className="flex flex-wrap gap-2 mb-6">
              {presetAmounts.map((preset) => (
                <button
                  key={preset}
                  onClick={() => setAmount(preset)}
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                    amount === preset
                      ? 'bg-gradient-to-r from-neon-purple to-neon-cyan text-white'
                      : 'bg-white/5 text-gray-400 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {preset} IP
                </button>
              ))}
            </div>

            {/* Info Note */}
            {assetInfo ? (
              <div className="p-4 bg-gradient-to-r from-neon-purple/10 to-neon-cyan/10 border border-neon-purple/20 rounded-xl mb-6">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-gray-400 text-sm">You will receive:</span>
                  {loadingPreview ? (
                    <Loader2 className="w-4 h-4 text-neon-cyan animate-spin" />
                  ) : (
                    <span className="text-neon-cyan font-bold">
                      {parseFloat(expectedTokens).toLocaleString()} {assetInfo.tokenSymbol}
                    </span>
                  )}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-gray-400 text-sm">Ownership:</span>
                  <span className="text-white font-medium">{expectedOwnership.toFixed(2)}%</span>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  IP tokens → Creator • Asset tokens → Your wallet
                </p>
              </div>
            ) : (
              <div className="flex items-start space-x-2 p-3 bg-neon-purple/10 border border-neon-purple/20 rounded-xl mb-6">
                <Info className="w-4 h-4 text-neon-purple flex-shrink-0 mt-0.5" />
                <p className="text-sm text-gray-300">
                  Your IP tokens will be sent directly to the creator ({post.owner?.slice(0, 6)}...{post.owner?.slice(-4)}).
                  This shows your support for their creative work.
                </p>
              </div>
            )}

            {/* Transaction Status */}
            {txHash && !isConfirmed && (
              <div className="flex items-center space-x-2 p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-xl mb-4">
                <Loader2 className="w-5 h-5 text-yellow-400 animate-spin" />
                <span className="text-yellow-400 text-sm flex-1">Confirming transaction...</span>
                <a
                  href={`https://aeneid.storyscan.xyz/tx/${txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-neon-cyan hover:underline"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            )}

            {/* Wrong Network Warning */}
            {isWrongNetwork && (
              <div className="flex items-center justify-between p-3 bg-orange-500/10 border border-orange-500/30 rounded-xl mb-4">
                <div className="flex items-center space-x-2">
                  <AlertCircle className="w-4 h-4 text-orange-400 flex-shrink-0" />
                  <span className="text-sm text-orange-400">Wrong network. Please switch to Story Aeneid Testnet.</span>
                </div>
                <button
                  onClick={handleSwitchNetwork}
                  className="px-3 py-1 bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium rounded-lg transition-colors"
                >
                  Switch
                </button>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="flex items-center space-x-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl mb-4">
                <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0" />
                <p className="text-sm text-red-400 flex-1">{error}</p>
              </div>
            )}

            {/* Actions */}
            <div className="flex space-x-3">
              <button
                onClick={onClose}
                className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white font-medium transition-all duration-200"
              >
                Cancel
              </button>
              {isWrongNetwork ? (
                <button
                  onClick={handleSwitchNetwork}
                  className="flex-1 neon-button flex items-center justify-center"
                >
                  Switch Network
                </button>
              ) : (
                <button
                  onClick={handleInvest}
                  disabled={isSending || isConfirming || !amount || parseFloat(amount) <= 0 || !isConnected}
                  className="flex-1 neon-button disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                >
                  {isSending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Confirm in Wallet...
                    </>
                  ) : isConfirming ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <TrendingUp className="w-4 h-4 mr-2" />
                      Invest {amount} IP
                    </>
                  )}
                </button>
              )}
            </div>
          </>
        ) : (
          /* Success State */
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Investment Successful!</h2>
            <p className="text-gray-400 mb-4">
              You've invested {amount} IP in "{post.title}".
            </p>

            {/* Show tokens received for new system */}
            {assetInfo && tokensReceived && (
              <div className="p-4 bg-white/5 rounded-xl mb-4">
                <p className="text-gray-400 text-sm mb-1">You received:</p>
                <p className="text-2xl font-bold text-neon-cyan">
                  {parseFloat(tokensReceived).toLocaleString()} {assetInfo.tokenSymbol}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Tokens are now in your wallet
                </p>
              </div>
            )}

            {txHash && (
              <a
                href={`https://aeneid.storyscan.xyz/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center text-neon-cyan hover:underline text-sm mb-6"
              >
                View transaction on Explorer <ExternalLink className="w-3 h-3 ml-1" />
              </a>
            )}

            <button onClick={onSuccess} className="neon-button w-full mt-4">
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
