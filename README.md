# Accord

A decentralized forum built on Ethereum. Users post, reply, and vote using **PSCL** (Pascal Token), a custom ERC20 token. All interactions are recorded on-chain and costs are enforced at the smart contract level.

Deployed on the **Sepolia** testnet.

---

## Contracts

| Contract | Address |
|---|---|
| PascalToken (PSCL) | `0x4D919BFc0012e66668b2261d35555D9775886870` |
| Accord | `0x46FAd9F0aa5c53BD7ce5155E5A9A6D266Ff4AB6b` |

## Token Economy

| Action | Cost |
|---|---|
| Create post | 1 PSCL (burned) |
| Reply | 0.5 PSCL (burned) |
| Upvote | 0.25 PSCL (transferred to post author) |
| Downvote | 0.25 PSCL (burned from voter + 0.25 burned from author) |

New users are onboarded by the admin who mints them 5 PSCL to cover their registration and first interactions.

---

## Stack

- **Smart Contracts**: Solidity `^0.8.0`, OpenZeppelin ERC20
- **Frontend**: Vanilla HTML/CSS/JS
- **Web3**: ethers.js v6
- **Network**: Ethereum Sepolia testnet
- **Wallet**: MetaMask

---

## Structure

```
accord.sol          — main forum contract (posts, replies, votes)
pascaltoken.sol     — ERC20 token contract (PSCL)
index.html          — frontend UI
app.js              — wallet connection and contract interaction
style.css           — styling
assets/             — logo and vote icons
```

---

## Running Locally

No build step required. Open `index.html` in a browser with MetaMask installed and set to the Sepolia network.

1. Clone the repo
2. Open `index.html` directly in your browser
3. Connect MetaMask (Sepolia)
4. Contact the admin wallet to get onboarded with 5 PSCL

---

## How It Works

1. **Admin** deploys both contracts and holds the admin key
2. **Admin** mints 5 PSCL to a new user's wallet
3. **User** connects MetaMask, sees they have funds, and picks a username
4. **User** approves the Accord contract to spend their PSCL
5. From there, the user can post, reply, and vote — all enforced on-chain

Usernames are unique and stored on-chain. Votes are one-per-wallet per post.
