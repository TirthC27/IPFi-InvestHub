#!/usr/bin/env node
/**
 * IPFi Investment System Audit Script
 * 
 * Performs comprehensive automated checks on the investment system:
 * - Environment & Network Configuration
 * - Pinata Index Integrity
 * - API Endpoint Health
 * - Smart Contract Verification
 * - On-chain Event Verification
 */

import { ethers } from 'ethers';
import * as dotenv from 'dotenv';
import axios from 'axios';

dotenv.config();

// ANSI Colors for console output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

interface AuditResult {
  category: string;
  check: string;
  status: 'PASS' | 'FAIL' | 'WARN';
  message: string;
  details?: any;
}

const results: AuditResult[] = [];

function log(result: AuditResult) {
  results.push(result);
  const color = result.status === 'PASS' ? colors.green : 
                result.status === 'FAIL' ? colors.red : colors.yellow;
  console.log(`${color}[${result.status}]${colors.reset} ${result.category} - ${result.check}: ${result.message}`);
}

function header(text: string) {
  console.log(`\n${colors.cyan}${'='.repeat(60)}${colors.reset}`);
  console.log(`${colors.cyan}${text}${colors.reset}`);
  console.log(`${colors.cyan}${'='.repeat(60)}${colors.reset}\n`);
}

// ============================================================================
// ENVIRONMENT & NETWORK CHECKS
// ============================================================================

async function checkEnvironment() {
  header('ENVIRONMENT & NETWORK CHECKS');

  // Check required env vars
  const requiredEnvVars = [
    'PINATA_JWT',
    'PRIVATE_KEY',
    'RPC_URL',
    'FRACTION_FACTORY_ADDRESS',
    'ADMIN_REGISTRY_ADDRESS'
  ];

  for (const envVar of requiredEnvVars) {
    const exists = !!process.env[envVar];
    log({
      category: 'ENV',
      check: `${envVar} exists`,
      status: exists ? 'PASS' : 'FAIL',
      message: exists ? 'Environment variable is set' : 'Missing required environment variable'
    });
  }

  // Check chainId
  try {
    const rpcUrl = process.env.RPC_URL || 'https://aeneid.storyrpc.io';
    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const network = await provider.getNetwork();
    const chainId = Number(network.chainId);
    
    log({
      category: 'NETWORK',
      check: 'Chain ID',
      status: chainId === 1315 ? 'PASS' : 'FAIL',
      message: chainId === 1315 ? 
        'Connected to Aenaid Testnet (chainId: 1315)' : 
        `Wrong network! Expected 1315, got ${chainId}`,
      details: { chainId, rpcUrl }
    });
  } catch (error: any) {
    log({
      category: 'NETWORK',
      check: 'RPC Connection',
      status: 'FAIL',
      message: `Cannot connect to RPC: ${error.message}`
    });
  }

  // Check Pinata JWT format
  const pinataJwt = process.env.PINATA_JWT;
  if (pinataJwt) {
    const isValidFormat = pinataJwt.startsWith('eyJ') && pinataJwt.length > 100;
    log({
      category: 'PINATA',
      check: 'JWT Format',
      status: isValidFormat ? 'PASS' : 'WARN',
      message: isValidFormat ? 'JWT appears valid' : 'JWT format looks unusual'
    });
  }
}

// ============================================================================
// PINATA INDEX INTEGRITY
// ============================================================================

async function checkPinataIndex() {
  header('PINATA INDEX INTEGRITY');

  const pinataJwt = process.env.PINATA_JWT;
  if (!pinataJwt) {
    log({
      category: 'PINATA',
      check: 'Authentication',
      status: 'FAIL',
      message: 'Missing PINATA_JWT'
    });
    return;
  }

  // Check Pinata connection
  try {
    const response = await axios.get('https://api.pinata.cloud/data/testAuthentication', {
      headers: { 'Authorization': `Bearer ${pinataJwt}` }
    });

    log({
      category: 'PINATA',
      check: 'Authentication',
      status: 'PASS',
      message: `Authenticated as: ${response.data?.message || 'success'}`
    });
  } catch (error: any) {
    log({
      category: 'PINATA',
      check: 'Authentication',
      status: 'FAIL',
      message: `Authentication failed: ${error.message}`
    });
    return;
  }

  // Check for posts_index file
  try {
    const response = await axios.get('https://api.pinata.cloud/data/pinList', {
      params: {
        'metadata[name]': 'posts_index.json',
        status: 'pinned'
      },
      headers: { 'Authorization': `Bearer ${pinataJwt}` }
    });

    const indexFiles = response.data?.rows || [];
    log({
      category: 'PINATA',
      check: 'Posts Index',
      status: indexFiles.length > 0 ? 'PASS' : 'WARN',
      message: indexFiles.length > 0 ? 
        `Found ${indexFiles.length} posts_index.json file(s)` : 
        'No posts_index.json found (may be new deployment)',
      details: { count: indexFiles.length, latest: indexFiles[0]?.ipfs_pin_hash }
    });
  } catch (error: any) {
    log({
      category: 'PINATA',
      check: 'Posts Index',
      status: 'WARN',
      message: `Could not query posts index: ${error.message}`
    });
  }

  // Check for fractions files
  try {
    const response = await axios.get('https://api.pinata.cloud/data/pinList', {
      params: {
        'metadata[name]': 'fractions.json',
        status: 'pinned'
      },
      headers: { 'Authorization': `Bearer ${pinataJwt}` }
    });

    const fractionsFiles = response.data?.rows || [];
    log({
      category: 'PINATA',
      check: 'Fractions Files',
      status: 'PASS',
      message: `Found ${fractionsFiles.length} fractions.json file(s)`,
      details: { count: fractionsFiles.length }
    });
  } catch (error: any) {
    log({
      category: 'PINATA',
      check: 'Fractions Files',
      status: 'WARN',
      message: `Could not query fractions files: ${error.message}`
    });
  }
}

// ============================================================================
// API ENDPOINT HEALTH
// ============================================================================

async function checkApiEndpoints() {
  header('API ENDPOINT HEALTH');

  const baseUrl = process.env.API_URL || 'http://localhost:4000';
  const endpoints = [
    { method: 'GET', path: '/health', description: 'Health check' },
    { method: 'GET', path: '/api/investments/check-name/TestAsset', description: 'Check asset name' },
  ];

  for (const endpoint of endpoints) {
    try {
      const response = await axios({
        method: endpoint.method as any,
        url: `${baseUrl}${endpoint.path}`,
        timeout: 5000,
        validateStatus: () => true // Don't throw on any status
      });

      const isSuccess = response.status >= 200 && response.status < 400;
      log({
        category: 'API',
        check: endpoint.description,
        status: isSuccess ? 'PASS' : 'WARN',
        message: `${endpoint.method} ${endpoint.path} returned ${response.status}`,
        details: { status: response.status }
      });
    } catch (error: any) {
      log({
        category: 'API',
        check: endpoint.description,
        status: 'FAIL',
        message: `${endpoint.method} ${endpoint.path} - ${error.message}`
      });
    }
  }
}

// ============================================================================
// SMART CONTRACT VERIFICATION
// ============================================================================

async function checkSmartContracts() {
  header('SMART CONTRACT VERIFICATION');

  const rpcUrl = process.env.RPC_URL || 'https://aeneid.storyrpc.io';
  const provider = new ethers.JsonRpcProvider(rpcUrl);

  const contracts = [
    { name: 'FractionFactory', address: process.env.FRACTION_FACTORY_ADDRESS },
    { name: 'AdminRegistry', address: process.env.ADMIN_REGISTRY_ADDRESS },
    { name: 'PaymentSplitterFactory', address: process.env.PAYMENT_SPLITTER_FACTORY_ADDRESS },
  ];

  for (const contract of contracts) {
    if (!contract.address) {
      log({
        category: 'CONTRACT',
        check: `${contract.name} Address`,
        status: 'WARN',
        message: 'Address not configured in .env'
      });
      continue;
    }

    try {
      const code = await provider.getCode(contract.address);
      const hasCode = code !== '0x';
      
      log({
        category: 'CONTRACT',
        check: `${contract.name} Deployed`,
        status: hasCode ? 'PASS' : 'FAIL',
        message: hasCode ? 
          `Contract exists at ${contract.address.slice(0, 10)}...` : 
          'No contract code at address',
        details: { address: contract.address, hasCode }
      });
    } catch (error: any) {
      log({
        category: 'CONTRACT',
        check: `${contract.name} Check`,
        status: 'FAIL',
        message: `Error checking contract: ${error.message}`
      });
    }
  }

  // Check FractionFactory specific functions
  if (process.env.FRACTION_FACTORY_ADDRESS) {
    const factoryAbi = [
      'function fractionTokens(uint256) view returns (address)',
      'function fractionSales(uint256) view returns (address)',
      'function assetNameExists(string) view returns (bool)'
    ];

    try {
      const factory = new ethers.Contract(
        process.env.FRACTION_FACTORY_ADDRESS,
        factoryAbi,
        provider
      );

      // Test a read function
      const testNameExists = await factory.assetNameExists('__audit_test__');
      
      log({
        category: 'CONTRACT',
        check: 'FractionFactory Interface',
        status: 'PASS',
        message: 'Factory contract interface verified'
      });
    } catch (error: any) {
      log({
        category: 'CONTRACT',
        check: 'FractionFactory Interface',
        status: 'FAIL',
        message: `Interface check failed: ${error.message}`
      });
    }
  }
}

// ============================================================================
// ON-CHAIN EVENT VERIFICATION
// ============================================================================

async function checkOnChainEvents() {
  header('ON-CHAIN EVENT VERIFICATION');

  const rpcUrl = process.env.RPC_URL || 'https://aeneid.storyrpc.io';
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const factoryAddress = process.env.FRACTION_FACTORY_ADDRESS;

  if (!factoryAddress) {
    log({
      category: 'EVENTS',
      check: 'Event Scan',
      status: 'WARN',
      message: 'Cannot scan events - FractionFactory address not configured'
    });
    return;
  }

  const eventSignatures = {
    FractionCreated: ethers.id('FractionCreated(uint256,address,address,uint256,string)'),
    FractionSaleCreated: ethers.id('FractionSaleCreated(uint256,address,address,uint256,uint256)'),
    FractionsPurchased: ethers.id('FractionsPurchased(address,uint256,uint256,uint256)')
  };

  try {
    const currentBlock = await provider.getBlockNumber();
    const fromBlock = Math.max(0, currentBlock - 10000); // Last ~10k blocks

    // Check for FractionCreated events
    const fractionCreatedLogs = await provider.getLogs({
      address: factoryAddress,
      topics: [eventSignatures.FractionCreated],
      fromBlock,
      toBlock: currentBlock
    });

    log({
      category: 'EVENTS',
      check: 'FractionCreated Events',
      status: 'PASS',
      message: `Found ${fractionCreatedLogs.length} FractionCreated event(s)`,
      details: { count: fractionCreatedLogs.length, fromBlock, toBlock: currentBlock }
    });

    // Check for FractionSaleCreated events
    const saleCreatedLogs = await provider.getLogs({
      address: factoryAddress,
      topics: [eventSignatures.FractionSaleCreated],
      fromBlock,
      toBlock: currentBlock
    });

    log({
      category: 'EVENTS',
      check: 'FractionSaleCreated Events',
      status: 'PASS',
      message: `Found ${saleCreatedLogs.length} FractionSaleCreated event(s)`,
      details: { count: saleCreatedLogs.length }
    });

  } catch (error: any) {
    log({
      category: 'EVENTS',
      check: 'Event Scan',
      status: 'FAIL',
      message: `Error scanning events: ${error.message}`
    });
  }
}

// ============================================================================
// TOKEN SUPPLY VERIFICATION
// ============================================================================

async function checkTokenSupplies() {
  header('TOKEN SUPPLY VERIFICATION');

  const rpcUrl = process.env.RPC_URL || 'https://aeneid.storyrpc.io';
  const provider = new ethers.JsonRpcProvider(rpcUrl);
  const factoryAddress = process.env.FRACTION_FACTORY_ADDRESS;

  if (!factoryAddress) {
    log({
      category: 'TOKEN',
      check: 'Supply Check',
      status: 'WARN',
      message: 'Cannot verify token supplies - FractionFactory address not configured'
    });
    return;
  }

  const EXPECTED_TOTAL_SUPPLY = 1_000_000n;
  const tokenAbi = ['function totalSupply() view returns (uint256)'];
  const factoryAbi = ['function fractionTokens(uint256) view returns (address)'];

  try {
    const factory = new ethers.Contract(factoryAddress, factoryAbi, provider);
    
    // Try to get first few token addresses (check tokenIds 1-5)
    let checkedTokens = 0;
    let allCorrect = true;

    for (let tokenId = 1; tokenId <= 5; tokenId++) {
      try {
        const tokenAddress = await factory.fractionTokens(tokenId);
        
        if (tokenAddress === ethers.ZeroAddress) continue;

        const token = new ethers.Contract(tokenAddress, tokenAbi, provider);
        const totalSupply = await token.totalSupply();

        if (totalSupply !== EXPECTED_TOTAL_SUPPLY) {
          allCorrect = false;
          log({
            category: 'TOKEN',
            check: `Token ${tokenId} Supply`,
            status: 'FAIL',
            message: `Expected ${EXPECTED_TOTAL_SUPPLY}, got ${totalSupply}`,
            details: { tokenId, tokenAddress, totalSupply: totalSupply.toString() }
          });
        }
        checkedTokens++;
      } catch (e) {
        // Token doesn't exist for this ID, skip
      }
    }

    if (checkedTokens > 0 && allCorrect) {
      log({
        category: 'TOKEN',
        check: 'Total Supply Verification',
        status: 'PASS',
        message: `All ${checkedTokens} checked token(s) have correct supply (1,000,000)`
      });
    } else if (checkedTokens === 0) {
      log({
        category: 'TOKEN',
        check: 'Total Supply Verification',
        status: 'WARN',
        message: 'No fraction tokens found to verify'
      });
    }

  } catch (error: any) {
    log({
      category: 'TOKEN',
      check: 'Supply Check',
      status: 'FAIL',
      message: `Error checking token supplies: ${error.message}`
    });
  }
}

// ============================================================================
// SUMMARY REPORT
// ============================================================================

function printSummary() {
  header('AUDIT SUMMARY');

  const passed = results.filter(r => r.status === 'PASS').length;
  const failed = results.filter(r => r.status === 'FAIL').length;
  const warnings = results.filter(r => r.status === 'WARN').length;
  const total = results.length;

  console.log(`Total Checks: ${total}`);
  console.log(`${colors.green}Passed: ${passed}${colors.reset}`);
  console.log(`${colors.red}Failed: ${failed}${colors.reset}`);
  console.log(`${colors.yellow}Warnings: ${warnings}${colors.reset}`);
  console.log();

  if (failed > 0) {
    console.log(`${colors.red}⚠️  AUDIT FAILED - ${failed} critical issue(s) found${colors.reset}`);
    console.log('\nFailed checks:');
    results.filter(r => r.status === 'FAIL').forEach(r => {
      console.log(`  - ${r.category}: ${r.check} - ${r.message}`);
    });
    process.exit(1);
  } else if (warnings > 0) {
    console.log(`${colors.yellow}⚠️  AUDIT PASSED WITH WARNINGS - ${warnings} warning(s)${colors.reset}`);
    process.exit(0);
  } else {
    console.log(`${colors.green}✅ AUDIT PASSED - All checks successful${colors.reset}`);
    process.exit(0);
  }
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

async function runAudit() {
  console.log(`${colors.blue}╔═══════════════════════════════════════════════════════════╗${colors.reset}`);
  console.log(`${colors.blue}║        IPFi INVESTMENT SYSTEM AUDIT                       ║${colors.reset}`);
  console.log(`${colors.blue}║        ${new Date().toISOString()}                   ║${colors.reset}`);
  console.log(`${colors.blue}╚═══════════════════════════════════════════════════════════╝${colors.reset}`);

  await checkEnvironment();
  await checkPinataIndex();
  await checkApiEndpoints();
  await checkSmartContracts();
  await checkOnChainEvents();
  await checkTokenSupplies();
  
  printSummary();
}

runAudit().catch((error) => {
  console.error(`${colors.red}Audit crashed: ${error.message}${colors.reset}`);
  process.exit(1);
});
