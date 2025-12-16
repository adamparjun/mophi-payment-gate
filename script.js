// ==================== KONFIGURASI ==================== 
// ⚠️ GANTI DENGAN DATA ANDA! ⚠️

const CONFIG = {
    // Contract Token $MPI
    contractAddress: "0x9DD4c65F6221b359a23b476Ab96f1BED416d8c5a",
    
    // Wallet penerima (wallet Anda tempat token MPI dikirim)
    receiverWallet: "0xCf8B02f08B7631928C2b9299db5950F515c34EF1", // ⚠️ GANTI DENGAN WALLET ANDA
    
    // Harga akses (dalam token MPI)
    priceInTokens: 100, // 100 $MPI
    
    // Network
    chainId: 11155111, // Sepolia
    chainName: "Sepolia",
    rpcUrl: "https://sepolia.infura.io/v3/", // Bisa public RPC
    
    // Linktree link (untuk redirect setelah pembayaran)
    linktreeUrl: "https://linktr.ee/celipto1"
};

// ==================== GLOBAL VARIABLES ====================
let web3;
let userAccount;
let tokenContract;
let hasUnlocked = false;

// ==================== INITIALIZATION ====================

document.addEventListener('DOMContentLoaded', async () => {
    initializeWeb3();
    setupEventListeners();
    loadUnlockStatus(); // Cek apakah user sudah pernah unlock
});

// ==================== WEB3 SETUP ====================

function initializeWeb3() {
    if (typeof window.ethereum !== 'undefined') {
        web3 = new Web3(window.ethereum);
        console.log("✅ MetaMask detected!");
    } else {
        console.error("❌ MetaMask not installed!");
        showStatus("❌ MetaMask tidak terdeteksi. Instal MetaMask terlebih dahulu!", "error");
    }
}

// ==================== EVENT LISTENERS ====================

function setupEventListeners() {
    document.getElementById('connect-wallet-btn').addEventListener('click', connectWallet);
    document.getElementById('pay-button').addEventListener('click', handlePayment);
}

// ==================== CONNECT WALLET ====================

async function connectWallet() {
    try {
        // Request akses ke wallet
        const accounts = await window.ethereum.request({
            method: 'eth_requestAccounts'
        });

        userAccount = accounts[0];
        console.log("✅ Wallet connected:", userAccount);

        // Check & switch network ke Sepolia
        await switchToSepolia();

        // Update UI
        updateWalletStatus();
        await checkUserBalance();

        // Buat contract instance
        loadTokenContract();

    } catch (error) {
        console.error("Error connecting wallet:", error);
        showStatus("❌ Gagal menghubungkan wallet: " + error.message, "error");
    }
}

// ==================== SWITCH NETWORK ====================

async function switchToSepolia() {
    try {
        await window.ethereum.request({
            method: 'wallet_switchEthereumChain',
            params: [{ chainId: web3.utils.toHex(CONFIG.chainId) }],
        });
        console.log("✅ Network switched to Sepolia");
    } catch (error) {
        // Network belum ditambahkan, tambahkan
        if (error.code === 4902) {
            try {
                await window.ethereum.request({
                    method: 'wallet_addEthereumChain',
                    params: [
                        {
                            chainId: web3.utils.toHex(CONFIG.chainId),
                            chainName: CONFIG.chainName,
                            rpcUrls: ['https://rpc.sepolia.org'],
                            blockExplorerUrls: ['https://sepolia.etherscan.io']
                        }
                    ],
                });
                console.log("✅ Sepolia network added");
            } catch (addError) {
                throw addError;
            }
        } else {
            throw error;
        }
    }
}

// ==================== UPDATE WALLET STATUS ====================

function updateWalletStatus() {
    const statusText = document.getElementById('wallet-status-text');
    const connectBtn = document.getElementById('connect-wallet-btn');
    const payButton = document.getElementById('pay-button');

    if (userAccount) {
        const shortAddress = userAccount.slice(0, 6) + '...' + userAccount.slice(-4);
        statusText.textContent = `✅ Wallet Connected: ${shortAddress}`;
        statusText.style.color = '#10b981';
        
        connectBtn.style.display = 'none';
        payButton.style.display = 'block';
    } else {
        statusText.textContent = '🔌 Hubungkan MetaMask untuk mulai';
        statusText.style.color = '#666';
        
        connectBtn.style.display = 'block';
        payButton.style.display = 'none';
    }
}

// ==================== CHECK BALANCE ====================

async function checkUserBalance() {
    try {
        if (!userAccount || !tokenContract) return;

        // Panggil balanceOf function
        const balance = await tokenContract.methods.balanceOf(userAccount).call();
        
        // Convert dari Wei ke Token (dengan decimal 18)
        const balanceInTokens = web3.utils.fromWei(balance, 'ether');
        
        document.getElementById('balance-display').textContent = 
            parseFloat(balanceInTokens).toFixed(2) + ' $MPI';

        console.log("✅ Balance:", balanceInTokens);

    } catch (error) {
        console.error("Error checking balance:", error);
        document.getElementById('balance-display').textContent = 'Error';
    }
}

// ==================== LOAD TOKEN CONTRACT ====================

function loadTokenContract() {
    // Dapatkan ABI dari abi.json
    // Untuk contract ERC20 standar, gunakan ABI minimal di bawah
    
    const tokenABI = [
        {
            "constant": true,
            "inputs": [{"name": "_owner", "type": "address"}],
            "name": "balanceOf",
            "outputs": [{"name": "balance", "type": "uint256"}],
            "type": "function"
        },
        {
            "constant": false,
            "inputs": [
                {"name": "_to", "type": "address"},
                {"name": "_value", "type": "uint256"}
            ],
            "name": "transfer",
            "outputs": [{"name": "", "type": "bool"}],
            "type": "function"
        },
        {
            "constant": true,
            "inputs": [],
            "name": "decimals",
            "outputs": [{"name": "", "type": "uint8"}],
            "type": "function"
        }
    ];

    tokenContract = new web3.eth.Contract(tokenABI, CONFIG.contractAddress);
    console.log("✅ Token contract loaded");
}

// ==================== HANDLE PAYMENT ====================

async function handlePayment() {
    try {
        if (!userAccount) {
            showStatus("⚠️ Silahkan hubungkan wallet terlebih dahulu", "error");
            return;
        }

        showStatus("⏳ Memproses pembayaran...", "loading");
        document.getElementById('pay-button').disabled = true;

        // Convert jumlah token ke Wei
        const amountInWei = web3.utils.toWei(CONFIG.priceInTokens.toString(), 'ether');

        // Panggil transfer function
        const tx = await tokenContract.methods.transfer(
            CONFIG.receiverWallet,
            amountInWei
        ).send({
            from: userAccount,
            gasPrice: await web3.eth.getGasPrice()
        });

        console.log("✅ Transaction sent:", tx.transactionHash);

        // Pembayaran berhasil
        showStatus(
            `✅ Pembayaran berhasil! \nTx Hash: ${tx.transactionHash.slice(0, 10)}...`,
            "success"
        );

        // Simpan unlock status
        saveUnlockStatus();

        // Tampilkan unlock section
        showUnlockSection();

        // Update balance
        await checkUserBalance();

    } catch (error) {
        console.error("Payment error:", error);
        let errorMsg = "Pembayaran gagal";
        
        if (error.message.includes("insufficient balance")) {
            errorMsg = "❌ Saldo $MPI tidak cukup";
        } else if (error.message.includes("User denied")) {
            errorMsg = "❌ Anda membatalkan transaksi";
        } else {
            errorMsg = "❌ " + error.message;
        }
        
        showStatus(errorMsg, "error");

    } finally {
        document.getElementById('pay-button').disabled = false;
    }
}

// ==================== UI HELPERS ====================

function showStatus(message, type) {
    const statusDiv = document.getElementById('payment-status');
    const statusText = document.getElementById('status-text');

    statusDiv.textContent = message;
    statusText.textContent = message;

    statusDiv.classList.remove('hidden', 'success', 'error', 'loading');
    statusDiv.classList.add('show', type);
}

function showUnlockSection() {
    const unlockSection = document.getElementById('unlock-section');
    unlockSection.classList.remove('hidden');
    unlockSection.classList.add('show');
    
    hasUnlocked = true;
}

// ==================== LOCAL STORAGE (PERSIST UNLOCK) ====================

function saveUnlockStatus() {
    const unlockData = {
        userAccount: userAccount,
        timestamp: new Date().getTime(),
        unlocked: true
    };
    localStorage.setItem('mophi_unlock_' + userAccount, JSON.stringify(unlockData));
    console.log("✅ Unlock status saved");
}

function loadUnlockStatus() {
    // Tunggu sampai wallet connect
    setTimeout(() => {
        if (userAccount) {
            const unlockData = localStorage.getItem('mophi_unlock_' + userAccount);
            if (unlockData) {
                const data = JSON.parse(unlockData);
                if (data.unlocked) {
                    hasUnlocked = true;
                    showUnlockSection();
                    console.log("✅ User sudah unlock sebelumnya");
                }
            }
        }
    }, 500);
}

// ==================== AUTO REFRESH BALANCE ====================

// Refresh balance setiap 5 detik
setInterval(() => {
    if (userAccount && tokenContract) {
        checkUserBalance();
    }
}, 5000);

console.log("🚀 Script loaded successfully!");