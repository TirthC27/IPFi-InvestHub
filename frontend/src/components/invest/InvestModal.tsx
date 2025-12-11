import { useState } from 'react';
import { useAccount, useWalletClient } from 'wagmi';
import {
  X,
  Wallet,
  TrendingUp,
  AlertCircle,
  Loader2,
  CheckCircle,
  Info,
} from 'lucide-react';
import { Post, api } from '../../utils/api';
import { formatEth } from '../../utils/contracts';

interface InvestModalProps {
  post: Post;
  onClose: () => void;
  onSuccess: () => void;
}

export default function InvestModal({ post, onClose, onSuccess }: InvestModalProps) {
  const { address } = useAccount();
  const { data: walletClient } = useWalletClient();

  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);

  const handleInvest = async () => {
    if (!amount || !address || !walletClient || !post.tokenId) return;

    try {
      setLoading(true);
      setError(null);

      const result = await api.invest({
        tokenId: post.tokenId,
        amount,
        buyer: address,
      });

      setTxHash(result.txHash);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Investment failed');
    } finally {
      setLoading(false);
    }
  };

  const presetAmounts = ['0.01', '0.05', '0.1', '0.5'];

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

        {!success ? (
          <>
            {/* Header */}
            <div className="text-center mb-6">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-neon-purple to-neon-cyan flex items-center justify-center mx-auto mb-4">
                <Wallet className="w-7 h-7 text-white" />
              </div>
              <h2 className="text-xl font-bold text-white">Invest in IP Asset</h2>
              <p className="text-gray-400 text-sm mt-1">
                Buy fractional ownership tokens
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
                  Token #{post.tokenId}
                </p>
              </div>
            </div>

            {/* Investment Info */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="p-3 bg-white/5 rounded-xl text-center">
                <p className="text-lg font-bold text-white">
                  {formatEth(post.totalInvested || '0')}
                </p>
                <p className="text-xs text-gray-400">Total Invested</p>
              </div>
              <div className="p-3 bg-white/5 rounded-xl text-center">
                <p className="text-lg font-bold text-neon-cyan">
                  {post.investorCount || 0}
                </p>
                <p className="text-xs text-gray-400">Investors</p>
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
                  min="0"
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
            <div className="flex items-start space-x-2 p-3 bg-neon-purple/10 border border-neon-purple/20 rounded-xl mb-6">
              <Info className="w-4 h-4 text-neon-purple flex-shrink-0 mt-0.5" />
              <p className="text-sm text-gray-300">
                You'll receive fractional tokens proportional to your investment.
                Revenue from this IP asset will be distributed to token holders.
              </p>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-center space-x-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl mb-4">
                <AlertCircle className="w-4 h-4 text-red-400" />
                <p className="text-sm text-red-400">{error}</p>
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
              <button
                onClick={handleInvest}
                disabled={loading || !amount || parseFloat(amount) <= 0}
                className="flex-1 neon-button disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <TrendingUp className="w-4 h-4 mr-2" />
                    Invest
                  </>
                )}
              </button>
            </div>
          </>
        ) : (
          /* Success State */
          <div className="text-center py-6">
            <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-green-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">Investment Successful!</h2>
            <p className="text-gray-400 mb-6">
              You've invested {amount} IP in this IP asset.
            </p>

            {txHash && (
              <a
                href={`https://aeneid.storyscan.xyz/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-neon-cyan hover:underline text-sm mb-6 block"
              >
                View transaction →
              </a>
            )}

            <button onClick={onSuccess} className="neon-button w-full">
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
