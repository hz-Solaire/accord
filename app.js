const PASCAL_TOKEN_ADDRESS = "0x4D919BFc0012e66668b2261d35555D9775886870";
const ACCORD_ADDRESS       = "0x46FAd9F0aa5c53BD7ce5155E5A9A6D266Ff4AB6b";

const PASCAL_ABI = [
    "function balanceOf(address) view returns (uint256)",
    "function approve(address spender, uint256 amount) returns (bool)",
    "function allowance(address owner, address spender) view returns (uint256)",
    "function mint(address to, uint256 amount)",
    "function admin() view returns (address)"
];

const ACCORD_ABI = [
    "function register(string username)",
    "function createPost(string content)",
    "function createReply(uint256 postId, string content)",
    "function upvote(uint256 postId)",
    "function downvote(uint256 postId)",
    "function getUser(address) view returns (string)",
    "function getReplies(uint256 postId) view returns (tuple(address author, string content, uint256 timestamp, int256 score)[])",
    "function posts(uint256) view returns (uint256 postID, address author, string content, uint256 timestamp, int256 score, uint256 replyCount)",
    "function users(address) view returns (bool registered, string username)",
    "function postCount() view returns (uint256)",
    "function admin() view returns (address)"
];

let provider, signer, userAddress;
let pascalContract, accordContract;
let currentPostId = null;
let fundingPollTimer = null;

async function connectWallet() {
    if (!window.ethereum) {
        showStatus("MetaMask not found. Please install it.");
        return;
    }

    provider = new ethers.BrowserProvider(window.ethereum);

    await provider.send("wallet_requestPermissions", [{ eth_accounts: {} }]);
    await provider.send("eth_requestAccounts", []);

    const network = await provider.getNetwork();
    if (network.chainId !== 11155111n) {
        try {
            await provider.send("wallet_switchEthereumChain", [{ chainId: "0xaa36a7" }]);
            provider = new ethers.BrowserProvider(window.ethereum);
            signer = await provider.getSigner();
        } catch (err) {
            showStatus("Please switch MetaMask to Sepolia testnet.");
            return;
        }
    }

    signer = await provider.getSigner();
    userAddress = await signer.getAddress();

    pascalContract = new ethers.Contract(PASCAL_TOKEN_ADDRESS, PASCAL_ABI, signer);
    accordContract = new ethers.Contract(ACCORD_ADDRESS, ACCORD_ABI, signer);

    const user = await accordContract.users(userAddress);

    if (!user.registered) {
        document.getElementById("connect-screen").classList.add("hidden");
        await showRegisterScreen();
    } else {
        const adminAddress = await pascalContract.admin();
        const isAdmin = adminAddress.toLowerCase() === userAddress.toLowerCase();
        await loadApp(isAdmin);
    }
}

async function showRegisterScreen() {
    document.getElementById("register-screen").classList.remove("hidden");

    const balance = await pascalContract.balanceOf(userAddress);
    const hasFunds = balance >= ethers.parseEther("5");

    if (hasFunds) {
        document.getElementById("reg-unfunded").classList.add("hidden");
        document.getElementById("reg-funded").classList.remove("hidden");
        stopFundingPoll();
    } else {
        document.getElementById("reg-address-display").textContent = userAddress;
        document.getElementById("reg-unfunded").classList.remove("hidden");
        document.getElementById("reg-funded").classList.add("hidden");
        startFundingPoll();
    }
}

function startFundingPoll() {
    stopFundingPoll();
    fundingPollTimer = setInterval(async () => {
        const balance = await pascalContract.balanceOf(userAddress);
        if (balance >= ethers.parseEther("5")) {
            stopFundingPoll();
            showStatus("Wallet funded! Choose a username to continue.");
            document.getElementById("reg-unfunded").classList.add("hidden");
            document.getElementById("reg-funded").classList.remove("hidden");
        }
    }, 8000);
}

function stopFundingPoll() {
    if (fundingPollTimer) {
        clearInterval(fundingPollTimer);
        fundingPollTimer = null;
    }
}

function copyAddress() {
    navigator.clipboard.writeText(userAddress).then(() => {
        showStatus("Address copied to clipboard.");
    });
}

async function register() {
    const username = document.getElementById("reg-username").value.trim();
    if (!username) { showStatus("Username cannot be empty."); return; }

    try {
        showStatus("Registering...");
        const tx = await accordContract.register(username);
        await tx.wait();

        const adminAddress = await pascalContract.admin();
        const isAdmin = adminAddress.toLowerCase() === userAddress.toLowerCase();
        await loadApp(isAdmin);
        showStatus("Welcome to Accord, " + username + ".");
    } catch (err) {
        showStatus("Error: " + (err.reason || err.message));
    }
}

async function loadApp(isAdmin) {
    document.getElementById("connect-screen").classList.add("hidden");
    document.getElementById("register-screen").classList.add("hidden");
    document.getElementById("app").classList.remove("hidden");

    if (isAdmin) {
        document.getElementById("admin-panel").classList.remove("hidden");
    }

    await updateSidebar();
    await loadPosts();
}

async function updateSidebar() {
    const username = await accordContract.getUser(userAddress);
    const rawBalance = await pascalContract.balanceOf(userAddress);
    const balance = parseFloat(ethers.formatEther(rawBalance)).toFixed(2);

    document.getElementById("sb-username").textContent = username;
    document.getElementById("sb-wallet").textContent =
        userAddress.slice(0, 6) + "..." + userAddress.slice(-4);
    document.getElementById("sb-balance").textContent = balance + " PSCL";
}

async function approveAccord() {
    try {
        showStatus("Approving Accord to spend your PSCL...");
        const tx = await pascalContract.approve(
            ACCORD_ADDRESS,
            ethers.parseEther("1000")
        );
        await tx.wait();
        showStatus("Approved. You can now post, reply, and vote.");
    } catch (err) {
        showStatus("Error: " + (err.reason || err.message));
    }
}

async function loadPosts() {
    const container = document.getElementById("posts-container");
    container.innerHTML = `<div style="color:var(--text-dim); text-align:center; padding:30px; font-size:0.85rem;">loading transmissions...</div>`;

    const count = await accordContract.postCount();
    document.getElementById("post-count").textContent = count + " records";

    if (count === 0n) {
        container.innerHTML = `<div style="color:var(--text-dim); text-align:center; padding:30px; font-size:0.85rem;">no transmissions yet. be the first.</div>`;
        return;
    }

    container.innerHTML = "";

    for (let i = Number(count) - 1; i >= 0; i--) {
        const post = await accordContract.posts(i);
        const username = await accordContract.getUser(post.author);
        container.appendChild(renderPost(i, post, username));
    }

    await updateSidebar();
}

function renderPost(id, post, username) {
    const div = document.createElement("div");
    div.className = "nier-box post-card";

    const score = Number(post.score);
    const scoreClass = score > 0 ? "positive" : score < 0 ? "negative" : "";
    const scoreText = (score > 0 ? "+" : "") + score;
    const date = new Date(Number(post.timestamp) * 1000).toLocaleString();

    div.innerHTML = `
        <div class="post-header">
            <span class="post-author">${username}</span>
            <span class="post-time">${date}</span>
        </div>
        <div class="post-content">${post.content}</div>
        <div class="post-actions">
            <button class="vote-btn success" onclick="vote(${id}, true)">
                <img src="upvote.png" alt="▲" /> upvote
            </button>
            <button class="vote-btn danger" onclick="vote(${id}, false)">
                <img src="downvote.png" alt="▼" /> downvote
            </button>
            <button class="inline" onclick="openReplies(${id})">
                [ ${post.replyCount} replies ]
            </button>
            <span class="post-score ${scoreClass}">${scoreText}</span>
        </div>
    `;

    return div;
}

async function createPost() {
    const content = document.getElementById("post-content").value.trim();
    if (!content) { showStatus("Cannot transmit an empty message."); return; }

    try {
        showStatus("Transmitting... costs 1 PSCL");
        const tx = await accordContract.createPost(content);
        await tx.wait();

        document.getElementById("post-content").value = "";
        showStatus("Transmission recorded on-chain.");
        await loadPosts();
    } catch (err) {
        showStatus("Error: " + (err.reason || err.message));
    }
}

async function vote(postId, isUpvote) {
    try {
        showStatus((isUpvote ? "Upvoting" : "Downvoting") + "... costs 0.25 PSCL");
        const tx = isUpvote
            ? await accordContract.upvote(postId)
            : await accordContract.downvote(postId);
        await tx.wait();

        showStatus("Vote recorded on-chain.");
        await loadPosts();
    } catch (err) {
        showStatus("Error: " + (err.reason || err.message));
    }
}

async function openReplies(postId) {
    currentPostId = postId;

    const post = await accordContract.posts(postId);
    const username = await accordContract.getUser(post.author);

    document.getElementById("modal-post").innerHTML = `
        <div style="background:var(--bg-tertiary); padding:14px; border-left:2px solid var(--accent-dim);">
            <div class="post-author" style="margin-bottom:8px;">${username}</div>
            <div class="post-content">${post.content}</div>
        </div>
    `;

    const replies = await accordContract.getReplies(postId);
    const repliesContainer = document.getElementById("modal-replies");
    repliesContainer.innerHTML = "";

    if (replies.length === 0) {
        repliesContainer.innerHTML = `<div style="color:var(--text-dim); font-size:0.82rem;">no replies yet.</div>`;
    } else {
        for (const reply of replies) {
            const replyUsername = await accordContract.getUser(reply.author);
            const replyDiv = document.createElement("div");
            replyDiv.className = "reply-card";
            replyDiv.innerHTML = `
                <div class="reply-author">${replyUsername}</div>
                <div class="reply-content">${reply.content}</div>
            `;
            repliesContainer.appendChild(replyDiv);
        }
    }

    document.getElementById("reply-modal").classList.add("open");
}

async function submitReply() {
    const content = document.getElementById("reply-content").value.trim();
    if (!content) { showStatus("Reply cannot be empty."); return; }
    if (currentPostId === null) return;

    try {
        showStatus("Transmitting reply... costs 0.5 PSCL");
        const tx = await accordContract.createReply(currentPostId, content);
        await tx.wait();

        document.getElementById("reply-content").value = "";
        showStatus("Reply recorded.");
        await openReplies(currentPostId);
    } catch (err) {
        showStatus("Error: " + (err.reason || err.message));
    }
}

function closeModal() {
    document.getElementById("reply-modal").classList.remove("open");
    currentPostId = null;
}

async function onboardUser() {
    const address = document.getElementById("onboard-address").value.trim();
    if (!address) { showStatus("Enter a wallet address."); return; }

    try {
        showStatus("Adding user... minting 5 PSCL");
        const tx = await pascalContract.mint(address, ethers.parseEther("5"));
        await tx.wait();

        showStatus("Done. " + address.slice(0,6) + "..." + address.slice(-4) + " can now register.");
        document.getElementById("onboard-address").value = "";
        await updateSidebar();
    } catch (err) {
        showStatus("Error: " + (err.reason || err.message));
    }
}

function logout() {
    stopFundingPoll();
    provider = null;
    signer = null;
    userAddress = null;
    pascalContract = null;
    accordContract = null;

    document.getElementById("app").classList.add("hidden");
    document.getElementById("register-screen").classList.add("hidden");
    document.getElementById("reg-unfunded").classList.add("hidden");
    document.getElementById("reg-funded").classList.add("hidden");
    document.getElementById("connect-screen").classList.remove("hidden");
    document.getElementById("posts-container").innerHTML = "";
}

function showStatus(msg) {
    const el = document.getElementById("status");
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(el._timeout);
    el._timeout = setTimeout(() => { el.style.display = "none"; }, 4000);
}

if (window.ethereum) {
    window.ethereum.on("accountsChanged", () => window.location.reload());
    window.ethereum.on("chainChanged", () => window.location.reload());
}
