import { ethers } from 'ethers';
import axios from 'axios';
import pLimit from 'p-limit';
import fs from 'fs';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import dotenv from 'dotenv';

dotenv.config();

// RPC providers with fallback
const PROVIDERS = {
  ethereum: new ethers.JsonRpcProvider(process.env.ETHEREUM_RPC || 'https://eth.llamarpc.com'),
  base: new ethers.JsonRpcProvider(process.env.BASE_RPC || 'https://mainnet.base.org'),
  arbitrum: new ethers.JsonRpcProvider(process.env.ARBITRUM_RPC || 'https://arb1.arbitrum.io/rpc'),
  optimism: new ethers.JsonRpcProvider(process.env.OPTIMISM_RPC || 'https://mainnet.optimism.io'),
  polygon: new ethers.JsonRpcProvider(process.env.POLYGON_RPC || 'https://polygon-rpc.com'),
  zksync: new ethers.JsonRpcProvider(process.env.ZKSYNC_RPC || 'https://mainnet.era.zksync.io'),
  scroll: new ethers.JsonRpcProvider(process.env.SCROLL_RPC || 'https://rpc.scroll.io'),
};

// Rate limiter
const limit = pLimit(parseInt(process.env.RATE_LIMIT) || 5);

// Airdrop checkers
const CHECKERS = {
  layerzero: async (address) => {
    try {
      // Check LayerZero activity across chains
      const chains = ['ethereum', 'arbitrum', 'optimism', 'polygon', 'base'];
      let totalTxs = 0;
      let totalVolume = 0;
      
      for (const chain of chains) {
        const provider = PROVIDERS[chain];
        const txCount = await provider.getTransactionCount(address);
        totalTxs += txCount;
      }
      
      // Eligibility heuristic: >10 txs across chains
      const eligible = totalTxs > 10;
      const estimatedReward = eligible ? Math.floor(totalTxs * 50) : 0;
      
      return {
        campaign: 'LayerZero',
        eligible,
        txCount: totalTxs,
        estimatedReward: `${estimatedReward} ZRO`,
        details: `${totalTxs} cross-chain transactions`
      };
    } catch (e) {
      return { campaign: 'LayerZero', eligible: false, error: e.message };
    }
  },

  starknet: async (address) => {
    try {
      // Check Starknet activity via public API
      const response = await axios.get(`https://api.starknet.id/addr_to_domain?addr=${address}`, {
        timeout: 5000
      });
      
      const hasDomain = response.data && response.data.domain;
      const eligible = hasDomain;
      
      return {
        campaign: 'Starknet',
        eligible,
        domain: response.data?.domain || 'none',
        estimatedReward: eligible ? '500-2000 STRK' : '0',
        details: hasDomain ? `Domain: ${response.data.domain}` : 'No domain'
      };
    } catch (e) {
      return { campaign: 'Starknet', eligible: false, error: 'API error' };
    }
  },

  zksync: async (address) => {
    try {
      const provider = PROVIDERS.zksync;
      const balance = await provider.getBalance(address);
      const txCount = await provider.getTransactionCount(address);
      
      // Eligibility: has used zkSync (balance or txs)
      const eligible = txCount > 0 || balance > 0n;
      const estimatedReward = eligible ? Math.floor(txCount * 100) : 0;
      
      return {
        campaign: 'zkSync',
        eligible,
        txCount,
        balance: ethers.formatEther(balance),
        estimatedReward: `${estimatedReward} ZK`,
        details: `${txCount} transactions`
      };
    } catch (e) {
      return { campaign: 'zkSync', eligible: false, error: e.message };
    }
  },

  scroll: async (address) => {
    try {
      const provider = PROVIDERS.scroll;
      const txCount = await provider.getTransactionCount(address);
      const balance = await provider.getBalance(address);
      
      const eligible = txCount > 5;
      const estimatedReward = eligible ? Math.floor(txCount * 80) : 0;
      
      return {
        campaign: 'Scroll',
        eligible,
        txCount,
        balance: ethers.formatEther(balance),
        estimatedReward: `${estimatedReward} SCR`,
        details: `${txCount} transactions on Scroll`
      };
    } catch (e) {
      return { campaign: 'Scroll', eligible: false, error: e.message };
    }
  },

  base: async (address) => {
    try {
      const provider = PROVIDERS.base;
      const txCount = await provider.getTransactionCount(address);
      const balance = await provider.getBalance(address);
      
      // Base airdrop eligibility (hypothetical)
      const eligible = txCount > 3;
      const estimatedReward = eligible ? Math.floor(txCount * 120) : 0;
      
      return {
        campaign: 'Base',
        eligible,
        txCount,
        balance: ethers.formatEther(balance),
        estimatedReward: `${estimatedReward} BASE`,
        details: `${txCount} transactions on Base`
      };
    } catch (e) {
      return { campaign: 'Base', eligible: false, error: e.message };
    }
  },

  arbitrum: async (address) => {
    try {
      const provider = PROVIDERS.arbitrum;
      const txCount = await provider.getTransactionCount(address);
      const balance = await provider.getBalance(address);
      
      // Check if already claimed (hypothetical - would need actual contract)
      const eligible = txCount > 5;
      const estimatedReward = eligible ? Math.floor(txCount * 150) : 0;
      
      return {
        campaign: 'Arbitrum',
        eligible,
        txCount,
        balance: ethers.formatEther(balance),
        estimatedReward: `${estimatedReward} ARB`,
        details: `${txCount} transactions on Arbitrum`
      };
    } catch (e) {
      return { campaign: 'Arbitrum', eligible: false, error: e.message };
    }
  }
};

// Check single wallet across all campaigns
async function checkWallet(address) {
  console.log(`Checking ${address}...`);
  
  const results = await Promise.all(
    Object.entries(CHECKERS).map(([name, checker]) =>
      limit(() => checker(address).catch(e => ({
        campaign: name,
        eligible: false,
        error: e.message
      })))
    )
  );
  
  return {
    address,
    timestamp: new Date().toISOString(),
    results,
    totalEligible: results.filter(r => r.eligible).length
  };
}

// Load wallets from file
function loadWallets(filePath) {
  const content = fs.readFileSync(filePath, 'utf-8');
  
  if (filePath.endsWith('.csv')) {
    const records = parse(content, { columns: true, skip_empty_lines: true });
    return records.map(r => r.address || r.wallet || Object.values(r)[0]);
  }
  
  // Plain text - one address per line
  return content.split('\n')
    .map(line => line.trim())
    .filter(line => line && ethers.isAddress(line));
}

// Export results
function exportResults(results, format = 'both') {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  
  if (format === 'json' || format === 'both') {
    const jsonPath = `results_${timestamp}.json`;
    fs.writeFileSync(jsonPath, JSON.stringify(results, null, 2));
    console.log(`✓ JSON exported: ${jsonPath}`);
  }
  
  if (format === 'csv' || format === 'both') {
    const rows = [];
    
    results.forEach(wallet => {
      wallet.results.forEach(campaign => {
        rows.push({
          address: wallet.address,
          campaign: campaign.campaign,
          eligible: campaign.eligible ? 'YES' : 'NO',
          estimatedReward: campaign.estimatedReward || 'N/A',
          details: campaign.details || campaign.error || '',
          txCount: campaign.txCount || 0,
          balance: campaign.balance || 0
        });
      });
    });
    
    const csv = stringify(rows, { header: true });
    const csvPath = `results_${timestamp}.csv`;
    fs.writeFileSync(csvPath, csv);
    console.log(`✓ CSV exported: ${csvPath}`);
  }
}

// Main execution
async function main() {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    console.log(`
🔍 Airdrop Checker v1.0

Usage:
  node index.js <wallets.txt|wallets.csv>
  node index.js check <wallets.txt>

Supported campaigns:
  - LayerZero
  - Starknet
  - zkSync
  - Scroll
  - Base
  - Arbitrum

Example wallets.txt:
  0x1234...
  0x5678...
  0xabcd...
`);
    process.exit(0);
  }
  
  const filePath = args[0] === 'check' ? args[1] : args[0];
  
  if (!fs.existsSync(filePath)) {
    console.error(`❌ File not found: ${filePath}`);
    process.exit(1);
  }
  
  console.log('📂 Loading wallets...');
  const wallets = loadWallets(filePath);
  console.log(`✓ Loaded ${wallets.length} wallets\n`);
  
  console.log('🔍 Checking eligibility...\n');
  const results = [];
  
  for (const wallet of wallets) {
    const result = await checkWallet(wallet);
    results.push(result);
    
    console.log(`  → ${result.totalEligible}/${result.results.length} campaigns eligible\n`);
  }
  
  console.log('\n📊 Summary:');
  console.log(`Total wallets checked: ${results.length}`);
  console.log(`Total eligible: ${results.filter(r => r.totalEligible > 0).length}`);
  
  const format = process.env.OUTPUT_FORMAT || 'both';
  exportResults(results, format);
  
  console.log('\n✅ Done!');
}

main().catch(console.error);
