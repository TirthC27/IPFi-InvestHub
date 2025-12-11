import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAccount, useWalletClient } from 'wagmi';
import { 
  Upload as UploadIcon, 
  FileText, 
  Users, 
  Sparkles, 
  AlertCircle,
  CheckCircle,
  Loader2,
  X,
  Plus
} from 'lucide-react';
import MainLayout from '../components/layout/MainLayout';
import { api, TeamMember, UploadResponse } from '../utils/api';
import { ConnectButton } from '@rainbow-me/rainbowkit';

interface FormData {
  title: string;
  description: string;
  tags: string[];
  file: File | null;
  teamMembers: TeamMember[];
  investmentEnabled: boolean;
  allowRemix: boolean;
}

type Step = 'upload' | 'details' | 'team' | 'confirm' | 'minting';

export default function UploadPage() {
  const navigate = useNavigate();
  const { address, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  
  const [step, setStep] = useState<Step>('upload');
  const [formData, setFormData] = useState<FormData>({
    title: '',
    description: '',
    tags: [],
    file: null,
    teamMembers: [],
    investmentEnabled: false,
    allowRemix: true,
  });
  const [tagInput, setTagInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadResult, setUploadResult] = useState<UploadResponse | null>(null);
  const [mintResult, setMintResult] = useState<{ tokenId: string; txHash: string } | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFormData({ ...formData, file });
      setStep('details');
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setFormData({ ...formData, file });
      setStep('details');
    }
  };

  const addTag = () => {
    if (tagInput && !formData.tags.includes(tagInput)) {
      setFormData({ ...formData, tags: [...formData.tags, tagInput] });
      setTagInput('');
    }
  };

  const removeTag = (tag: string) => {
    setFormData({ ...formData, tags: formData.tags.filter((t) => t !== tag) });
  };

  const addTeamMember = () => {
    setFormData({
      ...formData,
      teamMembers: [...formData.teamMembers, { wallet: '', sharePercent: 0 }],
    });
  };

  const updateTeamMember = (index: number, field: keyof TeamMember, value: string | number) => {
    const updated = [...formData.teamMembers];
    updated[index] = { ...updated[index], [field]: value };
    setFormData({ ...formData, teamMembers: updated });
  };

  const removeTeamMember = (index: number) => {
    setFormData({
      ...formData,
      teamMembers: formData.teamMembers.filter((_, i) => i !== index),
    });
  };

  const totalShares = formData.teamMembers.reduce((sum, m) => sum + m.sharePercent, 0);
  const ownerShare = 100 - totalShares;

  const handleUpload = async () => {
    if (!formData.file || !address) return;

    try {
      setLoading(true);
      setError(null);

      // Upload to IPFS
      const result = await api.uploadFile(
        formData.file,
        address,
        {
          title: formData.title,
          description: formData.description,
          tags: formData.tags,
        }
      );

      setUploadResult(result);
      setStep('confirm');
    } catch (err: any) {
      setError(err.message || 'Upload failed');
    } finally {
      setLoading(false);
    }
  };

  const handleMint = async () => {
    if (!uploadResult || !address || !walletClient) return;

    try {
      setLoading(true);
      setError(null);
      setStep('minting');

      // Prepare team members (add owner if not present)
      const allMembers = [...formData.teamMembers];
      if (ownerShare > 0 && !allMembers.find(m => m.wallet.toLowerCase() === address.toLowerCase())) {
        allMembers.unshift({ wallet: address, sharePercent: ownerShare });
      }

      // Generate AI license terms
      const licenseResult = await api.generateLicense({
        title: formData.title,
        description: formData.description,
        contentType: formData.file?.type || 'unknown',
        isRemix: false,
      });

      // Mint NFT with all required fields
      const mintResponse = await api.mintNFT({
        wallet: address,
        metadataCid: uploadResult.metadataCid || uploadResult.fileCid,
        contentCID: uploadResult.fileCid || uploadResult.metadataCid,
        title: formData.title,
        description: formData.description,
        contentType: formData.file?.type || 'general',
        teamMembers: allMembers.map(m => ({
          wallet: m.wallet,
          shareBps: m.sharePercent * 100,
          name: '',
        })),
        licenseCid: licenseResult.cid,
        investmentEnabled: formData.investmentEnabled,
        remixEnabled: formData.allowRemix,
      });

      setMintResult(mintResponse);
    } catch (err: any) {
      setError(err.message || 'Minting failed');
      setStep('confirm');
    } finally {
      setLoading(false);
    }
  };

  if (!isConnected) {
    return (
      <MainLayout>
        <div className="glass-card rounded-2xl p-12 text-center max-w-md mx-auto">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-neon-purple to-neon-cyan flex items-center justify-center mx-auto mb-6">
            <UploadIcon className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-4">Connect Wallet</h2>
          <p className="text-gray-400 mb-6">
            Connect your wallet to create and upload IP assets to the platform.
          </p>
          <ConnectButton />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-3xl font-bold mb-2">
            <span className="neon-text">Create</span> IP Asset
          </h1>
          <p className="text-gray-400">
            Upload your work and register it on Story Protocol
          </p>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center space-x-4">
          {['upload', 'details', 'team', 'confirm'].map((s, i) => (
            <div key={s} className="flex items-center">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all duration-200 ${
                  step === s || ['upload', 'details', 'team', 'confirm'].indexOf(step) > i
                    ? 'bg-gradient-to-r from-neon-purple to-neon-cyan text-white'
                    : 'bg-white/10 text-gray-500'
                }`}
              >
                {i + 1}
              </div>
              {i < 3 && (
                <div
                  className={`w-12 h-0.5 mx-2 transition-all duration-200 ${
                    ['upload', 'details', 'team', 'confirm'].indexOf(step) > i
                      ? 'bg-gradient-to-r from-neon-purple to-neon-cyan'
                      : 'bg-white/10'
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Error Message */}
        {error && (
          <div className="glass-card rounded-xl p-4 border border-red-500/30 bg-red-500/10 flex items-center space-x-3">
            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
            <p className="text-red-400">{error}</p>
          </div>
        )}

        {/* Step Content */}
        <div className="glass-card rounded-2xl p-6">
          {/* Upload Step */}
          {step === 'upload' && (
            <div
              className="border-2 border-dashed border-white/20 rounded-xl p-12 text-center hover:border-neon-purple/50 transition-all duration-200 cursor-pointer"
              onDrop={handleDrop}
              onDragOver={(e) => e.preventDefault()}
              onClick={() => document.getElementById('file-input')?.click()}
            >
              <input
                id="file-input"
                type="file"
                className="hidden"
                accept="image/*,video/*,audio/*,.pdf,.doc,.docx"
                onChange={handleFileChange}
              />
              <UploadIcon className="w-12 h-12 text-gray-500 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-white mb-2">
                Drop your file here
              </h3>
              <p className="text-gray-400 text-sm mb-4">
                or click to browse
              </p>
              <p className="text-gray-500 text-xs">
                Supported: Images, Videos, Audio, Documents
              </p>
            </div>
          )}

          {/* Details Step */}
          {step === 'details' && (
            <div className="space-y-6">
              <div className="flex items-center space-x-4 p-4 bg-white/5 rounded-xl">
                <FileText className="w-10 h-10 text-neon-purple" />
                <div className="flex-1 min-w-0">
                  <p className="text-white font-medium truncate">{formData.file?.name}</p>
                  <p className="text-gray-400 text-sm">
                    {((formData.file?.size || 0) / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
                <button
                  onClick={() => {
                    setFormData({ ...formData, file: null });
                    setStep('upload');
                  }}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Title *
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-neon-purple/50"
                  placeholder="Enter title for your IP asset"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Description
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={4}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-neon-purple/50 resize-none"
                  placeholder="Describe your work..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Tags
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {formData.tags.map((tag) => (
                    <span
                      key={tag}
                      className="px-3 py-1 bg-neon-purple/20 text-neon-purple rounded-full text-sm flex items-center"
                    >
                      {tag}
                      <button
                        onClick={() => removeTag(tag)}
                        className="ml-2 hover:text-white"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex space-x-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && addTag()}
                    className="flex-1 px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-neon-purple/50"
                    placeholder="Add a tag"
                  />
                  <button onClick={addTag} className="neon-button px-4">
                    Add
                  </button>
                </div>
              </div>

              <div className="flex justify-end space-x-4">
                <button
                  onClick={() => setStep('upload')}
                  className="px-6 py-2 text-gray-400 hover:text-white transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep('team')}
                  disabled={!formData.title}
                  className="neon-button disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Continue
                </button>
              </div>
            </div>
          )}

          {/* Team Step */}
          {step === 'team' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-medium text-white flex items-center">
                    <Users className="w-5 h-5 mr-2 text-neon-cyan" />
                    Team Members
                  </h3>
                  <p className="text-gray-400 text-sm">
                    Add collaborators and set revenue shares
                  </p>
                </div>
                <button onClick={addTeamMember} className="neon-button text-sm">
                  <Plus className="w-4 h-4 mr-1 inline" />
                  Add Member
                </button>
              </div>

              {/* Owner Share */}
              <div className="p-4 bg-gradient-to-r from-neon-purple/10 to-neon-cyan/10 border border-neon-purple/30 rounded-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-purple to-neon-cyan flex items-center justify-center text-white text-sm font-medium">
                      You
                    </div>
                    <div>
                      <p className="text-white font-medium">Your Share</p>
                      <p className="text-gray-400 text-sm truncate max-w-[200px]">
                        {address}
                      </p>
                    </div>
                  </div>
                  <div className="text-2xl font-bold text-white">{ownerShare}%</div>
                </div>
              </div>

              {/* Team Members */}
              {formData.teamMembers.map((member, index) => (
                <div key={index} className="p-4 bg-white/5 rounded-xl space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-400">Team Member #{index + 1}</span>
                    <button
                      onClick={() => removeTeamMember(index)}
                      className="text-gray-400 hover:text-red-400"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <input
                    type="text"
                    value={member.wallet}
                    onChange={(e) => updateTeamMember(index, 'wallet', e.target.value)}
                    className="w-full px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-neon-purple/50"
                    placeholder="Wallet address (0x...)"
                  />
                  <div className="flex items-center space-x-4">
                    <input
                      type="range"
                      min="0"
                      max={100 - totalShares + member.sharePercent}
                      value={member.sharePercent}
                      onChange={(e) => updateTeamMember(index, 'sharePercent', parseInt(e.target.value))}
                      className="flex-1"
                    />
                    <span className="text-white font-medium w-16 text-right">
                      {member.sharePercent}%
                    </span>
                  </div>
                </div>
              ))}

              {totalShares > 100 && (
                <p className="text-red-400 text-sm">
                  Total shares exceed 100%. Please adjust the values.
                </p>
              )}

              <div className="flex justify-end space-x-4">
                <button
                  onClick={() => setStep('details')}
                  className="px-6 py-2 text-gray-400 hover:text-white transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={handleUpload}
                  disabled={loading || totalShares > 100}
                  className="neon-button disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Uploading...
                    </>
                  ) : (
                    'Upload to IPFS'
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Confirm Step */}
          {step === 'confirm' && uploadResult && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
                  <CheckCircle className="w-8 h-8 text-green-400" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">Uploaded to IPFS!</h3>
                <p className="text-gray-400">
                  Your file is now stored on IPFS. Ready to mint as an IP Asset.
                </p>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between p-3 bg-white/5 rounded-xl">
                  <span className="text-gray-400">File CID</span>
                  <span className="text-white font-mono text-sm truncate max-w-[200px]">
                    {uploadResult.fileCid}
                  </span>
                </div>
                <div className="flex justify-between p-3 bg-white/5 rounded-xl">
                  <span className="text-gray-400">Metadata CID</span>
                  <span className="text-white font-mono text-sm truncate max-w-[200px]">
                    {uploadResult.metadataCid}
                  </span>
                </div>
              </div>

              <div className="flex justify-end space-x-4">
                <button
                  onClick={() => setStep('team')}
                  className="px-6 py-2 text-gray-400 hover:text-white transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={handleMint}
                  disabled={loading}
                  className="neon-button flex items-center"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 mr-2" />
                      Mint IP Asset
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Minting Step */}
          {step === 'minting' && !mintResult && (
            <div className="text-center py-12">
              <Loader2 className="w-12 h-12 text-neon-purple mx-auto mb-4 animate-spin" />
              <h3 className="text-xl font-bold text-white mb-2">Minting IP Asset</h3>
              <p className="text-gray-400">
                Please confirm the transaction in your wallet...
              </p>
            </div>
          )}

          {/* Success */}
          {mintResult && (
            <div className="text-center py-8">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-neon-purple to-neon-cyan flex items-center justify-center mx-auto mb-6">
                <CheckCircle className="w-10 h-10 text-white" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">IP Asset Created!</h3>
              <p className="text-gray-400 mb-6">
                Your work is now registered on Story Protocol
              </p>

              <div className="space-y-3 mb-8">
                <div className="flex justify-between p-3 bg-white/5 rounded-xl">
                  <span className="text-gray-400">Token ID</span>
                  <span className="text-white font-mono">{mintResult.tokenId}</span>
                </div>
                <div className="flex justify-between p-3 bg-white/5 rounded-xl">
                  <span className="text-gray-400">Transaction</span>
                  <a
                    href={`https://aeneid.storyscan.xyz/tx/${mintResult.txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-neon-cyan hover:underline font-mono text-sm truncate max-w-[200px]"
                  >
                    {mintResult.txHash.slice(0, 10)}...
                  </a>
                </div>
              </div>

              <div className="flex justify-center space-x-4">
                <button
                  onClick={() => navigate(`/post/${mintResult.tokenId}`)}
                  className="neon-button"
                >
                  View IP Asset
                </button>
                <button
                  onClick={() => navigate('/')}
                  className="px-6 py-2 text-gray-400 hover:text-white transition-colors"
                >
                  Back to Explore
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </MainLayout>
  );
}
