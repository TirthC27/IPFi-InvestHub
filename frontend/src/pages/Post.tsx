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
  AlertCircle,
  FileText,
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
      console.log('Loaded post:', data);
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
        title: post?.title || 'IP Asset',
        text: post?.description,
        url: window.location.href,
      });
    } catch {
      navigator.clipboard.writeText(window.location.href);
    }
  };

  // Better title handling
  const displayTitle = post?.title || 'Untitled IP Asset';
  const finalTitle = (displayTitle.startsWith('content_') || displayTitle.length > 50) 
    ? `IP Asset #${post?.tokenId || 'New'}`
    : displayTitle;

  if (loading) {
    return (
      <MainLayout showSearch={false}>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-12 h-12 border-4 border-[#f59e0b] border-t-transparent rounded-full animate-spin" />
        </div>
      </MainLayout>
    );
  }

  if (error || !post) {
    return (
      <MainLayout showSearch={false}>
        <div className="max-w-md mx-auto mt-20">
          <div className="rounded-2xl p-12 text-center bg-white/5 border border-white/10">
            <AlertCircle className="w-16 h-16 text-red-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">IP Asset Not Found</h2>
            <p className="text-gray-400 mb-6">{error || 'This IP asset could not be found.'}</p>
            <button 
              onClick={() => navigate('/')}
              className="px-8 py-3 bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-white font-semibold rounded-lg hover:shadow-xl transition-all"
            >
              Back to Explore
            </button>
          </div>
        </div>
      </MainLayout>
    );
  }

  const isOwner = address?.toLowerCase() === post.owner?.toLowerCase();

  return (
    <MainLayout showSearch={false}>
      <div className="max-w-7xl mx-auto px-8 py-6">
        {/* Back Button */}
        <button
          onClick={() => navigate(-1)}
          className="flex items-center space-x-2 text-gray-400 hover:text-white transition-colors mb-6 group"
        >
          <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
          <span>Back</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Media Preview */}
          <div className="lg:col-span-2">
            <div className="rounded-2xl overflow-hidden bg-black/50 border border-white/10">
              {post.fileType?.startsWith('image/') ? (
                <img
                  src={getIpfsUrl(post.fileCid)}
                  alt={finalTitle}
                  className="w-full h-auto max-h-[70vh] object-contain"
                />
              ) : post.fileType?.startsWith('video/') ? (
                <video
                  src={getIpfsUrl(post.fileCid)}
                  controls
                  className="w-full h-auto max-h-[70vh] bg-black"
                  poster={post.fileUrl}
                />
              ) : post.fileType?.startsWith('audio/') ? (
                <div className="p-12 flex flex-col items-center justify-center min-h-[400px] bg-gradient-to-br from-[#f59e0b]/20 to-[#d97706]/20">
                  <div className="w-24 h-24 rounded-full bg-[#f59e0b]/30 flex items-center justify-center mb-6">
                    <svg className="w-12 h-12 text-[#f59e0b]" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M18 3a1 1 0 00-1.196-.98l-10 2A1 1 0 006 5v9.114A4.369 4.369 0 005 14c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V7.82l8-1.6v5.894A4.37 4.37 0 0015 12c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V3z" />
                    </svg>
                  </div>
                  <audio src={getIpfsUrl(post.fileCid)} controls className="w-full max-w-md" />
                </div>
              ) : (
                <div className="p-12 flex flex-col items-center justify-center min-h-[400px]">
                  <FileText className="w-24 h-24 text-gray-500 mb-6" />
                  <a
                    href={getIpfsUrl(post.fileCid)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-8 py-3 bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-white font-semibold rounded-lg hover:shadow-xl transition-all"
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
            <div className="rounded-2xl p-6 bg-white/5 border border-white/10">
              <h1 className="text-2xl font-bold text-white mb-3">{finalTitle}</h1>
              {post.description && (
                <p className="text-gray-300 mb-4 leading-relaxed">{post.description}</p>
              )}

              {/* Tags */}
              {post.tags && post.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {post.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1.5 bg-[#f59e0b]/20 text-[#f59e0b] rounded-full text-xs font-medium border border-[#f59e0b]/30"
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
                  className={`p-3 rounded-lg transition-all duration-200 ${
                    liked
                      ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                      : 'bg-white/5 text-gray-400 hover:text-red-400 hover:bg-white/10 border border-white/10'
                  }`}
                >
                  <Heart className={`w-5 h-5 ${liked ? 'fill-current' : ''}`} />
                </button>
                <button
                  onClick={handleShare}
                  className="p-3 rounded-lg bg-white/5 text-gray-400 hover:text-white hover:bg-white/10 border border-white/10 transition-all"
                >
                  <Share2 className="w-5 h-5" />
                </button>
                <a
                  href={`https://aeneid.storyscan.xyz/token/${post.contractAddress}/${post.tokenId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3 rounded-lg bg-white/5 text-gray-400 hover:text-[#f59e0b] hover:bg-white/10 border border-white/10 transition-all"
                >
                  <ExternalLink className="w-5 h-5" />
                </a>
              </div>
            </div>

            {/* Owner Info */}
            <div className="rounded-2xl p-6 bg-white/5 border border-white/10">
              <h3 className="text-sm text-gray-400 mb-3 uppercase tracking-wide">Creator</h3>
              <div className="flex items-center space-x-3">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-[#f59e0b] to-[#d97706] flex items-center justify-center text-white font-bold">
                  {post.owner?.slice(2, 4).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-medium truncate">
                    {shortenAddress(post.owner || '')}
                  </p>
                  {isOwner && (
                    <span className="text-xs text-[#f59e0b]">You</span>
                  )}
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className="rounded-2xl p-6 bg-white/5 border border-white/10">
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-4 bg-black/30 rounded-xl border border-white/5">
                  <TrendingUp className="w-5 h-5 text-[#f59e0b] mx-auto mb-2" />
                  <p className="text-xl font-bold text-white">
                    {formatEth(post.totalInvested || '0')}
                  </p>
                  <p className="text-xs text-gray-400 mt-1">IP Invested</p>
                </div>
                <div className="text-center p-4 bg-black/30 rounded-xl border border-white/5">
                  <GitBranch className="w-5 h-5 text-[#f59e0b] mx-auto mb-2" />
                  <p className="text-xl font-bold text-white">{post.remixCount || 0}</p>
                  <p className="text-xs text-gray-400 mt-1">Remixes</p>
                </div>
              </div>
            </div>

            {/* Team Members */}
            {post.teamMembers && post.teamMembers.length > 0 && (
              <div className="rounded-2xl p-6 bg-white/5 border border-white/10">
                <h3 className="flex items-center text-sm text-gray-400 mb-3 uppercase tracking-wide">
                  <Users className="w-4 h-4 mr-2" />
                  Team ({post.teamMembers.length})
                </h3>
                <div className="space-y-2">
                  {post.teamMembers.map((member, i) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-black/30 rounded-lg border border-white/5">
                      <span className="text-gray-300 text-sm truncate">
                        {shortenAddress(member.wallet)}
                      </span>
                      <span className="text-[#f59e0b] font-semibold">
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
                  className="w-full py-4 px-6 bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-white font-semibold rounded-lg hover:shadow-xl hover:shadow-[#f59e0b]/20 transition-all flex items-center justify-center"
                >
                  <Wallet className="w-5 h-5 mr-2" />
                  Invest in IP Asset
                </button>
                <button
                  onClick={() => setShowRemixModal(true)}
                  className="w-full px-6 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-white font-semibold transition-all flex items-center justify-center"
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
          <div className="rounded-2xl p-6 bg-white/5 border border-white/10">
            <h3 className="flex items-center text-white font-semibold mb-4 text-lg">
              <GitBranch className="w-5 h-5 mr-2 text-[#f59e0b]" />
              Remix of
            </h3>
            <button
              onClick={() => navigate(`/post/${post.parentTokenId}`)}
              className="flex items-center space-x-4 p-4 bg-black/30 rounded-xl hover:bg-black/50 transition-all w-full text-left border border-white/5"
            >
              <div className="w-14 h-14 rounded-lg bg-gradient-to-br from-[#f59e0b]/50 to-[#d97706]/50 flex items-center justify-center">
                <FileText className="w-7 h-7 text-white" />
              </div>
              <div>
                <p className="text-white font-medium">View Parent IP Asset</p>
                <p className="text-gray-400 text-sm">Token #{post.parentTokenId}</p>
              </div>
            </button>
          </div>
        )}

        {/* Remix Children */}
        {post.remixes && post.remixes.length > 0 && (
          <div className="rounded-2xl p-6 bg-white/5 border border-white/10">
            <h3 className="flex items-center text-white font-semibold mb-4 text-lg">
              <GitBranch className="w-5 h-5 mr-2 text-[#f59e0b]" />
              Remixes ({post.remixes.length})
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {post.remixes.map((remix) => (
                <button
                  key={remix.tokenId}
                  onClick={() => navigate(`/post/${remix.tokenId}`)}
                  className="flex items-center space-x-3 p-4 bg-black/30 rounded-xl hover:bg-black/50 transition-all text-left border border-white/5"
                >
                  <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-[#f59e0b]/30 to-[#d97706]/30 flex items-center justify-center">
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
