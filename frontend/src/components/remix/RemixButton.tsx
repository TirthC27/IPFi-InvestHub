import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAccount } from 'wagmi';
import {
  X,
  GitBranch,
  Upload,
  FileText,
  AlertCircle,
  Loader2,
  CheckCircle,
  Info,
} from 'lucide-react';
import { Post, api } from '../../utils/api';

interface RemixButtonProps {
  parentPost: Post;
  onClose: () => void;
}

export default function RemixButton({ parentPost, onClose }: RemixButtonProps) {
  const navigate = useNavigate();
  const { address } = useAccount();

  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState(`Remix of ${parentPost.title}`);
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [result, setResult] = useState<{ tokenId: string; txHash: string } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
    }
  };

  const handleRemix = async () => {
    if (!file || !address || !parentPost.tokenId) return;

    try {
      setLoading(true);
      setError(null);

      // Upload file first
      const uploadResult = await api.uploadFile(file, address, {
        title,
        description,
        tags: [...(parentPost.tags || []), 'remix'],
      });

      // Generate license
      const licenseResult = await api.generateLicense({
        title,
        description,
        contentType: file.type,
        isRemix: true,
        parentTitle: parentPost.title,
      });

      // Create remix with correct parameters
      const remixResult = await api.createRemix({
        parentTokenIds: [parseInt(parentPost.tokenId)],
        contentCID: uploadResult.fileCid || uploadResult.metadataCid,
        title,
        creator: address,
        description,
      });

      setResult(remixResult);
      setSuccess(true);
    } catch (err: any) {
      setError(err.message || 'Failed to create remix');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative glass-card rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto animate-fade-in">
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
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-neon-cyan to-neon-purple flex items-center justify-center mx-auto mb-4">
                <GitBranch className="w-7 h-7 text-white" />
              </div>
              <h2 className="text-xl font-bold text-white">Create Remix</h2>
              <p className="text-gray-400 text-sm mt-1">
                Build on top of existing IP
              </p>
            </div>

            {/* Parent Post Preview */}
            <div className="p-4 bg-white/5 rounded-xl mb-6">
              <p className="text-xs text-gray-500 mb-2">Remixing</p>
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-neon-purple/50 to-neon-cyan/50 flex items-center justify-center text-white font-bold">
                  {parentPost.title?.charAt(0) || '#'}
                </div>
                <div>
                  <p className="text-white font-medium">{parentPost.title}</p>
                  <p className="text-gray-400 text-sm">Token #{parentPost.tokenId}</p>
                </div>
              </div>
            </div>

            {/* File Upload */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Upload Your Remix *
              </label>
              {file ? (
                <div className="flex items-center space-x-3 p-4 bg-white/5 rounded-xl">
                  <FileText className="w-8 h-8 text-neon-cyan" />
                  <div className="flex-1 min-w-0">
                    <p className="text-white truncate">{file.name}</p>
                    <p className="text-gray-400 text-sm">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                  <button
                    onClick={() => setFile(null)}
                    className="text-gray-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-white/20 rounded-xl hover:border-neon-cyan/50 transition-colors cursor-pointer">
                  <input
                    type="file"
                    className="hidden"
                    onChange={handleFileChange}
                    accept="image/*,video/*,audio/*,.pdf"
                  />
                  <Upload className="w-8 h-8 text-gray-500 mb-2" />
                  <p className="text-gray-400 text-sm">Click to upload your remix</p>
                </label>
              )}
            </div>

            {/* Title */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-neon-cyan/50"
                placeholder="Enter remix title"
              />
            </div>

            {/* Description */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Description
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-neon-cyan/50 resize-none"
                placeholder="Describe your remix..."
              />
            </div>

            {/* Info Note */}
            <div className="flex items-start space-x-2 p-3 bg-neon-cyan/10 border border-neon-cyan/20 rounded-xl mb-6">
              <Info className="w-4 h-4 text-neon-cyan flex-shrink-0 mt-0.5" />
              <p className="text-sm text-gray-300">
                A portion of revenue from your remix will automatically flow to the original creator
                based on the remix fee set in the parent IP asset.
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
                onClick={handleRemix}
                disabled={loading || !file || !title}
                className="flex-1 neon-button disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <GitBranch className="w-4 h-4 mr-2" />
                    Create Remix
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
            <h2 className="text-xl font-bold text-white mb-2">Remix Created!</h2>
            <p className="text-gray-400 mb-6">
              Your remix has been registered on Story Protocol.
            </p>

            {result && (
              <div className="space-y-3 mb-6">
                <div className="flex justify-between p-3 bg-white/5 rounded-xl">
                  <span className="text-gray-400">Token ID</span>
                  <span className="text-white font-mono">{result.tokenId}</span>
                </div>
                <a
                  href={`https://aeneid.storyscan.xyz/tx/${result.txHash}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-neon-cyan hover:underline text-sm block"
                >
                  View transaction →
                </a>
              </div>
            )}

            <div className="flex space-x-3">
              <button
                onClick={() => navigate(`/post/${result?.tokenId}`)}
                className="flex-1 neon-button"
              >
                View Remix
              </button>
              <button
                onClick={onClose}
                className="flex-1 px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/10 rounded-xl text-white font-medium transition-all duration-200"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
