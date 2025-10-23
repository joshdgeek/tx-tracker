// txwatcher.js — handles fetching and rendering transactions

document.addEventListener('keydown', e => {
    if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && e.key === 'I')) e.preventDefault();
});

const API_BASE = {
    ethereum: 'https://api.etherscan.io/v2/api',
    bsc: 'https://api.etherscan.io/v2/api',
    polygon: 'https://api.etherscan.io/v2/api'
};

const API_KEYS = {
    ethereum: '8ASJ294T3R23QWDQQFYVZFXGXJ7PFG1NSQ',
    bsc: '8ASJ294T3R23QWDQQFYVZFXGXJ7PFG1NSQ',
    polygon: '8ASJ294T3R23QWDQQFYVZFXGXJ7PFG1NSQ'
};

const CHAIN_IDS = {
    ethereum: 1,
    bsc: 56,
    polygon: 137
};
// -----------------------------------------

const addressInput = document.getElementById('addressInput');
const networkSelect = document.getElementById('networkSelect');
const countSelect = document.getElementById('countSelect');
const fetchBtn = document.getElementById('fetchBtn');
const clearBtn = document.getElementById('clearBtn');
const status = document.getElementById('status');
const hashList = document.getElementById('hashList');
const copyAllBtn = document.getElementById('copyAllBtn');
const exportBtn = document.getElementById('exportBtn');

function setStatus(msg, isError = false) {
    status.textContent = msg;
    status.className = isError ? 'mt-3 text-sm text-red-600' : 'mt-3 text-sm text-gray-600';
}

function validateAddress(addr) {
    return addr && addr.trim().length > 0;
}

async function fetchTxs(address, network, limit) {
    const base = API_BASE[network];
    const key = API_KEYS[network] || '';
    const chainid = CHAIN_IDS[network];

    // ✅ proper Etherscan v2 API format
    const url = `${base}?chainid=${chainid}&module=account&action=txlist&address=${encodeURIComponent(
        address
    )}&startblock=0&endblock=9999999999&page=1&offset=${limit}&sort=desc&apikey=${key}`;

    setStatus('Fetching...');
    try {
        const res = await fetch(url);
        const data = await res.json();

        if (!data) throw new Error('No response');
        if (data.status === '0' && data.message === 'NOTOK') throw new Error(data.result || 'API error');

        return data.result || [];
    } catch (err) {
        throw err;
    }
}
function renderTxs(txs) {
    hashList.innerHTML = '';
    if (!txs || txs.length === 0) {
        hashList.innerHTML = '<div class="text-sm text-gray-500">No transactions found.</div>';
        return;
    }

    txs.forEach(tx => {
        const div = document.createElement('div');
        div.className = 'p-3 border rounded flex items-start justify-between gap-2 bg-gray-50';

        const left = document.createElement('div');
        left.className = 'flex-1';
        left.innerHTML = `
      <div class="mono text-sm break-words">${tx.hash}</div>
      <div class="text-xs text-gray-500 mt-1">From: ${tx.from} → To: ${tx.to} | Value: ${tx.value}</div>
    `;

        const right = document.createElement('div');
        right.className = 'flex flex-col items-end gap-2';
        const copyBtn = document.createElement('button');
        copyBtn.className = 'px-2 py-1 bg-blue-600 text-white rounded text-xs';
        copyBtn.textContent = 'Copy';
        copyBtn.onclick = () => navigator.clipboard.writeText(tx.hash).then(() => {
            copyBtn.textContent = 'Copied!';
            setTimeout(() => (copyBtn.textContent = 'Copy'), 1200);
        });

        const openBtn = document.createElement('a');
        openBtn.className = 'px-2 py-1 bg-gray-200 rounded text-xs';
        openBtn.textContent = 'Open';
        openBtn.href = getExplorerTxUrl(tx.hash);
        openBtn.target = '_blank';

        right.appendChild(openBtn);
        right.appendChild(copyBtn);

        div.appendChild(left);
        div.appendChild(right);

        hashList.appendChild(div);
    });
}

function getExplorerTxUrl(hash) {
    const network = networkSelect.value;
    if (network === 'ethereum') return `https://etherscan.io/tx/${hash}`;
    if (network === 'bsc') return `https://bscscan.com/tx/${hash}`;
    if (network === 'polygon') return `https://polygonscan.com/tx/${hash}`;
    return '#';
}

fetchBtn.addEventListener('click', async () => {
    const addr = addressInput.value.trim();
    const network = networkSelect.value;
    const limit = parseInt(countSelect.value, 10) || 10;

    if (!validateAddress(addr)) {
        setStatus('Please enter a valid address.', true);
        return;
    }

    try {
        const txs = await fetchTxs(addr, network, limit);
        renderTxs(txs);
        setStatus(`Loaded ${txs.length} transactions.`);
    } catch (err) {
        console.error(err);
        setStatus('Error fetching transactions: ' + (err.message || err), true);
        hashList.innerHTML = '';
    }
});

clearBtn.addEventListener('click', () => {
    addressInput.value = '';
    hashList.innerHTML = '';
    setStatus('Cleared.');
});

copyAllBtn.addEventListener('click', async () => {
    const hashes = Array.from(hashList.querySelectorAll('.mono')).map(el => el.textContent).filter(Boolean);
    if (hashes.length === 0) {
        setStatus('No hashes to copy.', true);
        return;
    }
    await navigator.clipboard.writeText(hashes.join('\n'));
    setStatus(`Copied ${hashes.length} hashes to clipboard.`);
});

exportBtn.addEventListener('click', () => {
    const rows = Array.from(hashList.querySelectorAll('.mono')).map(el => el.textContent).filter(Boolean);
    if (rows.length === 0) {
        setStatus('No hashes to export.', true);
        return;
    }
    const csv = ['hash,from,to,value'].concat(
        Array.from(hashList.children).map(node => {
            const hash = node.querySelector('.mono')?.textContent || '';
            const meta = node.querySelector('.text-xs.text-gray-500')?.textContent || '';
            const parts = meta.split('|').map(s => s.trim());
            const fromTo = parts[0] ? parts[0].replace('From: ', '').replace(' → To: ', ',') : ',';
            const value = parts[1] ? parts[1].replace('Value: ', '') : '';
            return `${hash},${fromTo},${value}`;
        })
    );

    const blob = new Blob([csv.join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tx_hashes.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatus(`Exported ${rows.length} hashes.`);
});

addressInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') fetchBtn.click();
});