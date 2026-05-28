# 🔍 Airdrop Checker

Multi-wallet airdrop eligibility checker with batch processing. Check hundreds of wallets across multiple airdrop campaigns simultaneously.

## Features

✅ **Multi-campaign support**: LayerZero, Starknet, zkSync, Scroll, Base, Arbitrum  
✅ **Batch processing**: Check 100s of wallets with rate limiting  
✅ **Multiple input formats**: TXT, CSV  
✅ **Export results**: JSON, CSV, or both  
✅ **RPC fallback**: Built-in public RPCs + custom RPC support  
✅ **Eligibility estimation**: Heuristic-based reward estimates  

## Installation

```bash
npm install
```

Copy `.env.example` to `.env` and configure (optional - works with defaults):

```bash
cp .env.example .env
```

## Usage

### Basic check

```bash
node index.js wallets.txt
```

### With CSV input

```bash
node index.js wallets.csv
```

### Input file formats

**wallets.txt** (one address per line):
```
0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb
0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045
0x1234567890123456789012345678901234567890
```

**wallets.csv**:
```csv
address
0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb
0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045
```

## Output

Results are exported to timestamped files:

- `results_2026-05-28T03-51-35.json` - Full JSON output
- `results_2026-05-28T03-51-35.csv` - Spreadsheet-friendly format

### CSV columns

| Column | Description |
|--------|-------------|
| address | Wallet address |
| campaign | Airdrop campaign name |
| eligible | YES/NO |
| estimatedReward | Estimated token amount |
| details | Additional info (tx count, etc) |
| txCount | Number of transactions |
| balance | Current balance on chain |

## Supported Campaigns

| Campaign | Check Method | Eligibility Criteria |
|----------|--------------|---------------------|
| **LayerZero** | Cross-chain tx count | >10 transactions across chains |
| **Starknet** | Domain registration | Has .stark domain |
| **zkSync** | On-chain activity | >0 transactions on zkSync Era |
| **Scroll** | On-chain activity | >5 transactions on Scroll |
| **Base** | On-chain activity | >3 transactions on Base |
| **Arbitrum** | On-chain activity | >5 transactions on Arbitrum |

## Configuration

Edit `.env` to customize:

```bash
# RPC endpoints (use your own for better rate limits)
ETHEREUM_RPC=https://eth.llamarpc.com
BASE_RPC=https://mainnet.base.org
ARBITRUM_RPC=https://arb1.arbitrum.io/rpc

# Rate limiting (requests per second)
RATE_LIMIT=5

# Output format: csv, json, both
OUTPUT_FORMAT=both
```

## Advanced Usage

### Custom RPC endpoints

For better performance, use paid RPC providers:

```bash
ETHEREUM_RPC=https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY
ARBITRUM_RPC=https://arb-mainnet.g.alchemy.com/v2/YOUR_KEY
```

### Increase rate limit

With paid RPCs, you can increase throughput:

```bash
RATE_LIMIT=20
```

### Export JSON only

```bash
OUTPUT_FORMAT=json node index.js wallets.txt
```

## Example Output

```
📂 Loading wallets...
✓ Loaded 3 wallets

🔍 Checking eligibility...

Checking 0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb...
  → 4/6 campaigns eligible

Checking 0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045...
  → 2/6 campaigns eligible

📊 Summary:
Total wallets checked: 3
Total eligible: 2
✓ JSON exported: results_2026-05-28T03-51-35.json
✓ CSV exported: results_2026-05-28T03-51-35.csv

✅ Done!
```

## Extending

Add new airdrop checkers in `index.js`:

```javascript
const CHECKERS = {
  // ... existing checkers
  
  mynewcampaign: async (address) => {
    // Your check logic here
    return {
      campaign: 'MyNewCampaign',
      eligible: true,
      estimatedReward: '1000 TOKEN',
      details: 'Eligible based on X'
    };
  }
};
```

## Limitations

- **Estimates only**: Reward amounts are heuristic-based, not official
- **Public data**: Uses on-chain data + public APIs only
- **Rate limits**: Free RPCs have rate limits (use paid for large batches)
- **Snapshot timing**: Some airdrops use historical snapshots

## Troubleshooting

**"Too many requests" error**  
→ Lower `RATE_LIMIT` in `.env` or use paid RPC endpoints

**"Invalid address" error**  
→ Check wallet addresses are valid checksummed Ethereum addresses

**Slow performance**  
→ Increase `RATE_LIMIT` with paid RPCs or reduce wallet count

## License

MIT

## Author

Jago - Built with Hermes Agent

---

**Disclaimer**: This tool provides eligibility estimates based on on-chain activity. Actual airdrop eligibility is determined by each project's official criteria and snapshot data.
