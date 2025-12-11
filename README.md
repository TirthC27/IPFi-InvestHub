# IPFi - Decentralized IP Platform

A full-stack decentralized platform for intellectual property monetization built on Story Protocol's Aenaid Testnet.

![IPFi Platform](https://via.placeholder.com/800x400?text=IPFi+Platform)

## 🌟 Features

- **IP Asset Creation**: Upload and register creative works as IP assets on Story Protocol
- **Fractional Ownership**: Invest in IP assets with ERC-20 fractional tokens
- **Team Revenue Sharing**: Automatic revenue distribution to team members
- **Remix Support**: Create derivative works with automatic royalty flows to parent assets
- **AI License Generation**: Generate custom license terms using AI
- **Decentralized Storage**: All content stored on IPFS via Pinata

## 🏗️ Architecture

```
IPFi/
├── contracts/          # Solidity smart contracts
├── backend/           # Node.js Express API
└── frontend/          # React + Vite frontend
```

## 🛠️ Tech Stack

### Smart Contracts
- Solidity ^0.8.20
- OpenZeppelin Contracts
- Hardhat Development Framework
- Story Protocol Integration

### Backend
- Node.js & Express
- TypeScript
- Pinata SDK (IPFS)
- OpenAI API (License Generation)
- ethers.js v6

### Frontend
- React 18
- Vite
- TailwindCSS (Dark Theme)
- wagmi & viem
- RainbowKit

## 🚀 Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn
- MetaMask or compatible wallet
- Pinata account (for IPFS)
- Gemini API key (optional, for AI features)

### Environment Setup

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/ipfi.git
cd ipfi
```

2. **Install dependencies**
```bash
# Install all dependencies
cd contracts && npm install && cd ..
cd backend && npm install && cd ..
cd frontend && npm install && cd ..
```

3. **Configure environment variables**

Copy `.env.example` to `.env` in each directory and fill in the values:

**contracts/.env**
```env
PRIVATE_KEY=your_private_key
RPC_URL=https://aeneid.storyrpc.io
```

**backend/.env**
```env
PORT=4000
PINATA_API_KEY=your_pinata_api_key
PINATA_SECRET_KEY=your_pinata_secret_key
PINATA_JWT=your_pinata_jwt
GEMINI_API_KEY=your_gemini_api_key
RPC_URL=https://aeneid.storyrpc.io
PRIVATE_KEY=backend_wallet_private_key
```

**frontend/.env**
```env
VITE_API_URL=http://localhost:4000/api
VITE_WALLETCONNECT_PROJECT_ID=your_project_id
```

### Deploy Smart Contracts

```bash
cd contracts

# Compile contracts
npm run compile

# Run tests
npm run test

# Deploy to Aenaid Testnet
npm run deploy
```

After deployment, copy the contract addresses to your `.env` files.

### Start the Backend

```bash
cd backend
npm run dev
```

The API will be available at `http://localhost:4000`.

### Start the Frontend

```bash
cd frontend
npm run dev
```

The app will be available at `http://localhost:3000`.

## 📜 Smart Contracts

### AdminRegistry
Platform administration, fee management (2.5% default), and operator authorization.

### CrewNFT
ERC-721 NFT representing IP assets with:
- Team member share tracking
- Remix parent linking
- Story Protocol IP Asset integration

### PaymentSplitter & Factory
Revenue distribution system:
- Automatic splitting to team members
- Remix royalty payments
- Investor dividend distribution

### FractionToken & Factory
ERC-20 fractional ownership tokens:
- Investment tracking
- Proportional dividend distribution
- Transfer restrictions (optional)

### RemixLinker
Parent-child relationship management:
- Tracks remix chains
- Routes revenue to parent assets
- Manages remix fees

## 🎨 UI Theme

- **Background**: `#0d0d10`
- **Neon Purple**: `#8b5cf6`
- **Neon Cyan**: `#22d3ee`
- **Glassmorphism cards** with blur effects
- Responsive design for mobile and desktop

## 📁 API Endpoints

### Upload
- `POST /api/upload/file` - Upload file to IPFS
- `GET /api/upload/metadata/:cid` - Get metadata

### AI
- `POST /api/ai/license` - Generate AI license terms

### Mint
- `POST /api/mint/nft` - Mint IP asset NFT
- `GET /api/mint/token/:id` - Get token details

### Invest
- `POST /api/invest/buy` - Purchase fraction tokens
- `GET /api/invest/tokens/:wallet` - Get user investments

### Remix
- `POST /api/remix/create` - Create remix
- `GET /api/remix/children/:tokenId` - Get remixes of asset

### Payout
- `POST /api/payout/distribute` - Distribute revenue
- `GET /api/payout/history/:tokenId` - Get payout history

## 🔗 Network Configuration

**Story Protocol Aenaid Testnet**
- Chain ID: `1315`
- RPC URL: `https://aeneid.storyrpc.io`
- Explorer: `https://aeneid.storyscan.xyz`
- Currency: `IP` (testnet)

Get testnet tokens from the [Story Protocol Faucet](https://faucet.story.foundation).

## 🧪 Testing

```bash
# Smart contract tests
cd contracts && npm run test

# Backend tests
cd backend && npm run test

# Frontend tests
cd frontend && npm run test
```

## 📄 License

MIT License - see [LICENSE](LICENSE) for details.

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 🙏 Acknowledgments

- [Story Protocol](https://story.foundation) - IP infrastructure
- [Pinata](https://pinata.cloud) - IPFS storage
- [OpenZeppelin](https://openzeppelin.com) - Secure contracts
- [RainbowKit](https://rainbowkit.com) - Wallet connection

---

Built with ❤️ for the Story Protocol Hackathon
