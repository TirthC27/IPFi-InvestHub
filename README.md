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

### FractionToken & Factory (Investment System)
ERC-20 fractional ownership tokens with full investment lifecycle:

**FractionToken (ERC-20 + EIP-2612)**
- **Total Supply**: 1,000,000 tokens per asset (fixed)
- **Features**: Permit signatures for gasless approvals
- **Events**: `RevenueReceived`, `ClaimReleased` for dividend tracking
- **Dividend Distribution**: Proportional to token holdings

**FractionSale**
- Handles primary token sales in native Aenaid tokens (IP)
- Tracks investors, amounts purchased, and funds raised
- Configurable price per token and funding goal
- Events: `FractionsPurchased` with full purchase details

**FractionFactory**
- Deploys both FractionToken and FractionSale per asset
- Enforces unique asset names (prevents duplicates)
- Events: `FractionCreated`, `FractionSaleCreated`

### RemixLinker
Parent-child relationship management:
- Tracks remix chains
- Routes revenue to parent assets
- Manages remix fees

## 💰 Investment System

### Overview
The investment system allows creators to tokenize their IP assets and sell fractional ownership to investors. Revenue generated from the asset is automatically distributed proportionally to all token holders.

### Investment Flow

1. **Creator Enables Investment**
   - Toggle "Enable Investment" on upload page
   - Set unique asset name (e.g., "MyFilm2025")
   - Configure fraction to sell (1-100%)
   - Set price per token in IP
   - Define funding goal

2. **Smart Contract Deployment**
   - FractionFactory creates FractionToken (1M supply)
   - FractionFactory creates FractionSale contract
   - Creator receives full token supply
   - Sale supply transferred to FractionSale contract

3. **Investor Purchases**
   - Investors call `buy()` on FractionSale
   - Pay native IP tokens
   - Receive ERC-20 fraction tokens
   - Pinata fractions.json updated automatically

4. **Revenue Distribution**
   - Revenue sent to FractionToken contract
   - Distributed proportionally to all holders
   - Holders call `claimDividend()` to withdraw

### API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/investments/create` | POST | Create investment (deploy contracts) |
| `/api/investments/buy` | POST | Get transaction data for purchase |
| `/api/investments/sale/:address` | GET | Get sale contract info |
| `/api/investments/check-name/:name` | GET | Check if asset name is unique |
| `/api/investments/post/:postId/fractions` | GET | Get fractions data for post |

### Pinata Storage Structure

```
/ipfi-platform/
├── users/
│   └── <wallet_address>/
│       └── posts/
│           └── post_<id>/
│               ├── metadata.json    # Post metadata
│               └── fractions.json   # Investment data
├── posts_index.json                 # Global post index
├── users_index.json                 # Global user index
└── latest_index_pointer.json        # Points to current index CID
```

**fractions.json Schema:**
```json
{
  "assetTokenId": 1,
  "assetName": "MyFilm2025",
  "fractionTokenAddress": "0x...",
  "fractionSaleAddress": "0x...",
  "totalSupply": 1000000,
  "fractionBpsToSell": 2000,
  "pricePerTokenIP": "0.000001",
  "fundingGoalIP": "1",
  "createdAt": "2025-01-15T...",
  "purchases": [
    {
      "buyer": "0x...",
      "amountTokens": 5000,
      "amountNativeWei": "5000000000000000",
      "txHash": "0x...",
      "timestamp": "2025-01-15T..."
    }
  ]
}
```

### Events Tracked

| Event | Contract | Description |
|-------|----------|-------------|
| `FractionCreated` | FractionFactory | New token deployed |
| `FractionSaleCreated` | FractionFactory | New sale deployed |
| `FractionsPurchased` | FractionSale | Investor bought tokens |
| `RevenueReceived` | FractionToken | Revenue deposited |
| `ClaimReleased` | FractionToken | Dividend claimed |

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
# Smart contract tests (Hardhat)
cd contracts && npm run test

# Backend API tests (Jest)
cd backend && npm run test

# Run all tests
npm run test

# Run audit script
npm run audit
```

### Audit Script
The audit script performs comprehensive checks:
- ✅ Environment variables validation
- ✅ Network configuration (chainId 1315)
- ✅ Pinata index integrity
- ✅ API endpoint health
- ✅ Smart contract deployment verification
- ✅ On-chain event scanning
- ✅ Token supply verification (1,000,000)

```bash
npm run audit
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
