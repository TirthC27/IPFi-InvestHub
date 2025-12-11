import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAccount } from 'wagmi';
import {
  ArrowLeft,
  Heart,
  Share2,
  GitBranch,
  Wallet,
  Users,
  ExternalLink,
  Loader2,
  AlertCircle,
  FileText,
  Clock,
  TrendingUp,
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import InvestModal from '../components/invest/InvestModal';
import RemixButton from '../components/remix/RemixButton';
import { api, Post } from '../utils/api';
import { getIpfsUrl } from '../utils/ipfs';
import { formatEth, shortenAddress } from '../utils/contracts';

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { address, isConnected } = useAccount();

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [liked, setLiked] = useState(false);
  const [showInvestModal, setShowInvestModal] = useState(false);
  const [showRemixModal, setShowRemixModal] = useState(false);

  useEffect(() => {
    if (id) {
      loadPost();
    }
  }, [id]);

  const loadPost = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getPost(id!);
      setPost(data);
    } catch (err: any) {
      console.error('Failed to load post:', err);
      setError(err.message || 'Failed to load post');
    } finally {
      setLoading(false);
    }
  };

  const handleShare = async () => {
    try {
      await navigator.share({
        title: post?.title,
        text: post?.description,
        url: window.location.href,
      });
    } catch {
      navigator.clipboard.writeText(window.location.href);
      // Could show toast notification here
    }
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <Loader2 className="w-8 h-8 text-neon-purple animate-spin" />
        </div>
      </MainLayout>
    );
  }

  if (error || !post) {
    return (
      <MainLayout>
        <div className="glass-card rounded-2xl p-12 text-center max-w-md mx-auto">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-white mb-2">Post Not Found</h2>
          <p className="text-gray-400 mb-6">{error || 'This IP asset could not be found.'}</p>
          <button onClick={() => navigate('/')} className="neon-button">
            Back to Explore
          </button>
        </div>
      </MainLayout>
    );
  }

  const isOwner = address?.toLowerCase() === post.owner?.toLowerCase();

  return (
    <MainLayout showSidebar={false}>
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Back Button */}
        <button
          onClick={() => navigate(-1)}
          className="flex items-center text-gray-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-5 h-5 mr-2" />
          Back
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Media Preview */}
          <div className="lg:col-span-2">
            <div className="glass-card rounded-2xl overflow-hidden">
              {post.fileType?.startsWith('image/') ? (
                <img
                  src={getIpfsUrl(post.fileCid)}
                  alt={post.title}
                  className="w-full h-auto max-h-[70vh] object-contain bg-black/50"
                />
              ) : post.fileType?.startsWith('video/') ? (
                <video
                  src={getIpfsUrl(post.fileCid)}
                  controls
                  className="w-full h-auto max-h-[70vh]"
                />
              ) : post.fileType?.startsWith('audio/') ? (
                <div className="p-12 flex flex-col items-center justify-center">
                  <FileText className="w-24 h-24 text-neon-purple mb-4" />
                  <audio src={getIpfsUrl(post.fileCid)} controls className="w-full" />
                </div>
              ) : (
                <div className="p-12 flex flex-col items-center justify-center">
                  <FileText className="w-24 h-24 text-gray-500 mb-4" />
                  <a
                    href={getIpfsUrl(post.fileCid)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="neon-button"
                  >
                    View File
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Details Sidebar */}
          <div className="space-y-4">
            {/* Title & Actions */}
            <div className="glass-card rounded-2xl p-6">
              <h1 className="text-2xl font-bold text-white mb-2">{post.title}</h1>
              <p className="text-gray-400 mb-4">{post.description}</p>

              {/* Tags */}
              {post.tags && post.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {post.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 bg-neon-purple/20 text-neon-purple rounded-full text-sm"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Quick Actions */}
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => setLiked(!liked)}
                  className={`p-2 rounded-xl transition-all duration-200 ${
                    liked
                      ? 'bg-red-500/20 text-red-400'
                      : 'bg-white/5 text-gray-400 hover:text-red-400'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${liked ? 'fill-current' : ''}`} />
                </button>
                <button
                  onClick={handleShare}
                  className="p-2 rounded-xl bg-white/5 text-gray-400 hover:text-white transition-colors"
                >
                  <Share2 className="w-5 h-5" />
                </button>
                <a
                  href={`https://aeneid.storyscan.xyz/token/${post.contractAddress}/${post.tokenId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-xl bg-white/5 text-gray-400 hover:text-neon-cyan transition-colors"
                >
                  <ExternalLink className="w-5 h-5" />
                </a>
              </div>
            </div>

            {/* Owner Info */}
            <div className="glass-card rounded-2xl p-6">
              <h3 className="text-sm text-gray-500 mb-3">Creator</h3>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-purple to-neon-cyan flex items-center justify-center text-white text-sm font-medium">
                  {post.owner?.slice(2, 4).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-medium truncate">
                    {shortenAddress(post.owner || '')}
                  </p>
                  {isOwner && (
                    <span className="text-xs text-neon-cyan">You</span>
                  )}
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="glass-card rounded-2xl p-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-3 bg-white/5 rounded-xl">
                  <TrendingUp className="w-5 h-5 text-neon-purple mx-auto mb-1" />
                  <p className="text-xl font-bold text-white">
                    {formatEth(post.totalInvested || '0')}
                  </p>
                  <p className="text-xs text-gray-400">IP Invested</p>
                </div>
                <div className="text-center p-3 bg-white/5 rounded-xl">
                  <GitBranch className="w-5 h-5 text-neon-cyan mx-auto mb-1" />
                  <p className="text-xl font-bold text-white">{post.remixCount || 0}</p>
                  <p className="text-xs text-gray-400">Remixes</p>
                </div>
              </div>
            </div>

            {/* Team Members */}
            {post.teamMembers && post.teamMembers.length > 0 && (
              <div className="glass-card rounded-2xl p-6">
                <h3 className="flex items-center text-sm text-gray-500 mb-3">
                  <Users className="w-4 h-4 mr-2" />
                  Team ({post.teamMembers.length})
                </h3>
                <div className="space-y-2">
                  {post.teamMembers.map((member, i) => (
                    <div key={i} className="flex items-center justify-between p-2 bg-white/5 rounded-lg">
                      <span className="text-gray-300 text-sm truncate">
                        {shortenAddress(member.wallet)}
                      </span>
                      <span className="text-neon-purple font-medium">
                        {member.sharePercent}%
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            {!isOwner && isConnected && (
              <div className="space-y-3">
                <button
                  onClick={() => setShowInvestModal(true)}
                  className="w-full neon-button flex items-center justify-center"
                >
                  <Wallet className="w-5 h-5 mr-2" />
                  Invest in IP Asset
                </button>
                <button
                  onClick={() => setShowRemixModal(true)}
                  className="w-full px-6 py-3 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl text-white font-medium transition-all duration-200 flex items-center justify-center"
                >
                  <GitBranch className="w-5 h-5 mr-2" />
                  Create Remix
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Parent Remix Info */}
        {post.parentTokenId && (
          <div className="glass-card rounded-2xl p-6">
            <h3 className="flex items-center text-white font-medium mb-4">
              <GitBranch className="w-5 h-5 mr-2 text-neon-cyan" />
              Remix of
            </h3>
            <button
              onClick={() => navigate(`/post/${post.parentTokenId}`)}
              className="flex items-center space-x-3 p-4 bg-white/5 rounded-xl hover:bg-white/10 transition-colors w-full text-left"
            >
              <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-neon-purple/50 to-neon-cyan/50 flex items-center justify-center">
                <FileText className="w-6 h-6 text-white" />
              </div>
              <div>
                <p className="text-white">View Parent IP Asset</p>
                <p className="text-gray-400 text-sm">Token #{post.parentTokenId}</p>
              </div>
            </button>
          </div>
        )}

        {/* Remix Children */}
        {post.remixes && post.remixes.length > 0 && (
          <div className="glass-card rounded-2xl p-6">
            <h3 className="flex items-center text-white font-medium mb-4">
              <GitBranch className="w-5 h-5 mr-2 text-neon-purple" />
              Remixes ({post.remixes.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {post.remixes.map((remix) => (
                <button
                  key={remix.tokenId}
                  onClick={() => navigate(`/post/${remix.tokenId}`)}
                  className="flex items-center space-x-3 p-4 bg-white/5 rounded-xl hover:bg-white/10 transition-colors text-left"
                >
                  <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-neon-purple/30 to-neon-cyan/30 flex items-center justify-center">
                    <FileText className="w-6 h-6 text-gray-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-white truncate">{remix.title || `Remix #${remix.tokenId}`}</p>
                    <p className="text-gray-400 text-sm">
                      by {shortenAddress(remix.owner || '')}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Invest Modal */}
      {showInvestModal && (
        <InvestModal
          post={post}
          onClose={() => setShowInvestModal(false)}
          onSuccess={() => {
            setShowInvestModal(false);
            loadPost();
          }}
        />
      )}

      {/* Remix Modal */}
      {showRemixModal && (
        <RemixButton
          parentPost={post}
          onClose={() => setShowRemixModal(false)}
        />
      )}
    </MainLayout>
  );
}
