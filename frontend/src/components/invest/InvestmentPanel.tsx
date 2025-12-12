import { useState, useEffect } from 'react';
import { useAccount, useSendTransaction, useWaitForTransactionReceipt } from 'wagmi';
import { parseEther, formatEther } from 'viem';
import { 
  TrendingUp, 
  Users, 
  Target, 
  Wallet, 
  Loader2, 
  CheckCircle,
  AlertCircle,
  ExternalLink
} from 'lucide-react';
import { api } from '../../utils/api';

interface InvestmentPanelProps {
  postCid?: string;
  saleAddress?: string;
  fractionTokenAddress?: string;
  assetName?: string;
  onInvestSuccess?: () => void;
}

interface SaleInfo {
  fractionTokenAddress: string;
  assetTokenId: number;
  assetName: string;
  pricePerTokenWei: string;
  seller: string;
  saleSupply: string;
  tokensSold: string;
  totalRaised: string;
  saleActive: boolean;
  fundingGoalWei: string;
  remainingTokens: string;
  investorCount: number;
  fundingProgressBps: number;
}

export default function InvestmentPanel({
  postCid,
  saleAddress,
  fractionTokenAddress,
  assetName,
  onInvestSuccess
}: InvestmentPanelProps) {
  const { address, isConnected } = useAccount();
  const [saleInfo, setSaleInfo] = useState<SaleInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tokenAmount, setTokenAmount] = useState<string>('1000');
  const [buying, setBuying] = useState(false);
  
  // Transaction state
  const { 
    data: txHash, 
    sendTransaction, 
    isPending: isSending 
  } = useSendTransaction();
  
  const { isLoading: isConfirming, isSuccess: isConfirmed } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  // Load sale info
  useEffect(() => {
    const loadSaleInfo = async () => {
      if (!saleAddress) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        const info = await api.getSaleInfo(saleAddress);
        setSaleInfo(info);
      } catch (err: any) {
        console.error('Error loading sale info:', err);
        setError('Failed to load investment details');
      } finally {
        setLoading(false);
      }
    };

    loadSaleInfo();
  }, [saleAddress]);

  // Handle successful transaction
  useEffect(() => {
    if (isConfirmed && onInvestSuccess) {
      onInvestSuccess();
    }
  }, [isConfirmed, onInvestSuccess]);

  const handleInvest = async () => {
    if (!saleAddress || !address || !tokenAmount || !saleInfo) return;

    try {
      setBuying(true);
      setError(null);

      // Get purchase transaction data
      const purchaseData = await api.buyFractionsData({
        buyerWallet: address,
        saleAddress,
        amountTokens: parseInt(tokenAmount)
      });

      // Send transaction using wagmi
      sendTransaction({
        to: purchaseData.purchaseTxData.to as `0x${string}`,
        value: BigInt(purchaseData.purchaseTxData.value),
        data: purchaseData.purchaseTxData.data as `0x${string}`,
      });
    } catch (err: any) {
      console.error('Investment error:', err);
      setError(err.message || 'Failed to process investment');
      setBuying(false);
    }
  };

  // Calculate cost
  const calculateCost = () => {
    if (!saleInfo || !tokenAmount) return '0';
    const priceWei = BigInt(saleInfo.pricePerTokenWei);
    const amount = BigInt(tokenAmount || '0');
    const totalWei = priceWei * amount;
    return formatEther(totalWei);
  };

  // Format large numbers
  const formatNumber = (num: string | number) => {
    return Number(num).toLocaleString();
  };

  if (loading) {
    return (
      <div className="glass-card rounded-2xl p-6">
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-8 h-8 text-neon-purple animate-spin" />
        </div>
      </div>
    );
  }

  if (!saleAddress || !saleInfo) {
    return (
      <div className="glass-card rounded-2xl p-6">
        <div className="text-center py-8">
          <Target className="w-12 h-12 text-gray-500 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-400 mb-2">
            Investment Not Enabled
          </h3>
          <p className="text-gray-500 text-sm">
            The owner has not enabled investment for this asset.
          </p>
        </div>
      </div>
    );
  }

  const progressPercent = saleInfo.fundingProgressBps / 100;
  const remainingTokens = parseInt(saleInfo.remainingTokens);
  const isSoldOut = remainingTokens <= 0;

  return (
    <div className="glass-card rounded-2xl p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-bold text-white flex items-center">
          <TrendingUp className="w-5 h-5 mr-2 text-neon-cyan" />
          Invest in {assetName || 'Asset'}
        </h3>
        <span className={`px-3 py-1 rounded-full text-xs font-medium ${
          saleInfo.saleActive && !isSoldOut
            ? 'bg-green-500/20 text-green-400'
            : 'bg-red-500/20 text-red-400'
        }`}>
          {isSoldOut ? 'Sold Out' : saleInfo.saleActive ? 'Active' : 'Paused'}
        </span>
      </div>

      {/* Progress Bar */}
      <div>
        <div className="flex justify-between text-sm mb-2">
          <span className="text-gray-400">Funding Progress</span>
          <span className="text-white font-medium">{progressPercent.toFixed(1)}%</span>
        </div>
        <div className="h-3 bg-white/10 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-neon-purple to-neon-cyan transition-all duration-500"
            style={{ width: `${Math.min(progressPercent, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>{formatEther(BigInt(saleInfo.totalRaised))} IP raised</span>
          <span>Goal: {formatEther(BigInt(saleInfo.fundingGoalWei))} IP</span>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-white/5 rounded-xl p-4">
          <div className="flex items-center text-gray-400 text-sm mb-1">
            <Wallet className="w-4 h-4 mr-1" />
            Price per Token
          </div>
          <p className="text-white font-bold">
            {formatEther(BigInt(saleInfo.pricePerTokenWei))} IP
          </p>
        </div>
        <div className="bg-white/5 rounded-xl p-4">
          <div className="flex items-center text-gray-400 text-sm mb-1">
            <Users className="w-4 h-4 mr-1" />
            Investors
          </div>
          <p className="text-white font-bold">{saleInfo.investorCount}</p>
        </div>
        <div className="bg-white/5 rounded-xl p-4">
          <div className="text-gray-400 text-sm mb-1">Tokens Sold</div>
          <p className="text-white font-bold">
            {formatNumber(saleInfo.tokensSold)} / {formatNumber(saleInfo.saleSupply)}
          </p>
        </div>
        <div className="bg-white/5 rounded-xl p-4">
          <div className="text-gray-400 text-sm mb-1">Available</div>
          <p className="text-white font-bold">
            {formatNumber(saleInfo.remainingTokens)}
          </p>
        </div>
      </div>

      {/* Investment Form */}
      {isConnected && saleInfo.saleActive && !isSoldOut && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Tokens to Buy
            </label>
            <input
              type="number"
              min="1"
              max={remainingTokens}
              value={tokenAmount}
              onChange={(e) => setTokenAmount(e.target.value)}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-neon-purple/50"
              placeholder="Enter amount"
            />
            <div className="flex justify-between text-xs text-gray-500 mt-1">
              <span>Min: 1 token</span>
              <span>Max: {formatNumber(remainingTokens)} tokens</span>
            </div>
          </div>

          <div className="p-4 bg-neon-purple/10 border border-neon-purple/30 rounded-xl">
            <div className="flex justify-between mb-2">
              <span className="text-gray-400">Tokens</span>
              <span className="text-white font-medium">
                {formatNumber(tokenAmount || '0')}
              </span>
            </div>
            <div className="flex justify-between mb-2">
              <span className="text-gray-400">Price per Token</span>
              <span className="text-white">
                {formatEther(BigInt(saleInfo.pricePerTokenWei))} IP
              </span>
            </div>
            <div className="border-t border-white/10 pt-2 mt-2">
              <div className="flex justify-between">
                <span className="text-gray-300 font-medium">Total Cost</span>
                <span className="text-neon-cyan font-bold">
                  {calculateCost()} IP
                </span>
              </div>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="flex items-center space-x-2 p-3 bg-red-500/10 border border-red-500/30 rounded-xl">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          {/* Transaction Status */}
          {txHash && (
            <div className={`flex items-center space-x-2 p-3 rounded-xl ${
              isConfirmed
                ? 'bg-green-500/10 border border-green-500/30'
                : 'bg-yellow-500/10 border border-yellow-500/30'
            }`}>
              {isConfirming ? (
                <>
                  <Loader2 className="w-5 h-5 text-yellow-400 animate-spin" />
                  <span className="text-yellow-400 text-sm">Confirming transaction...</span>
                </>
              ) : isConfirmed ? (
                <>
                  <CheckCircle className="w-5 h-5 text-green-400" />
                  <span className="text-green-400 text-sm">Investment successful!</span>
                </>
              ) : null}
              <a
                href={`https://aeneid.storyscan.xyz/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-auto text-neon-cyan hover:underline text-sm flex items-center"
              >
                View <ExternalLink className="w-3 h-3 ml-1" />
              </a>
            </div>
          )}

          {/* Buy Button */}
          <button
            onClick={handleInvest}
            disabled={isSending || isConfirming || !tokenAmount || parseInt(tokenAmount) <= 0}
            className="w-full neon-button py-3 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSending || isConfirming ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                {isSending ? 'Confirm in Wallet...' : 'Processing...'}
              </>
            ) : (
              <>
                <Wallet className="w-5 h-5 mr-2" />
                Invest {calculateCost()} IP
              </>
            )}
          </button>
        </div>
      )}

      {/* Connect Wallet Prompt */}
      {!isConnected && saleInfo.saleActive && !isSoldOut && (
        <div className="text-center py-4">
          <p className="text-gray-400 mb-4">Connect your wallet to invest</p>
        </div>
      )}

      {/* Contract Links */}
      <div className="pt-4 border-t border-white/10 space-y-2">
        <a
          href={`https://aeneid.storyscan.xyz/address/${fractionTokenAddress}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between text-sm text-gray-400 hover:text-neon-cyan transition-colors"
        >
          <span>Fraction Token Contract</span>
          <ExternalLink className="w-4 h-4" />
        </a>
        <a
          href={`https://aeneid.storyscan.xyz/address/${saleAddress}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between text-sm text-gray-400 hover:text-neon-cyan transition-colors"
        >
          <span>Sale Contract</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}
