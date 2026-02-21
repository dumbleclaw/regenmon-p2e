import { useState, useEffect, useCallback } from 'react'
import { useActiveAccount, useWalletBalance } from 'thirdweb/react'
import { prepareContractCall, getContract, readContract, sendTransaction } from 'thirdweb'
import { defineChain } from 'thirdweb/chains'
import { client } from '../lib/thirdwebClient'

// Monad Testnet
const monadTestnet = defineChain({
  id: 10143,
  name: 'Monad Testnet',
  nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
  rpc: 'https://testnet-rpc.monad.xyz',
  blockExplorers: [{ name: 'Monad Explorer', url: 'https://testnet.monadexplorer.com' }],
})

const TOKEN_ADDRESS = '0x792AC840670942BEeB2A71db7C17992fDE58427D'
const REWARDS_ADDRESS = '0x5950f6291dE9fcc7A9148C3CFA99112Bd356b40E'

const tokenContract = getContract({
  client,
  chain: monadTestnet,
  address: TOKEN_ADDRESS,
})

const rewardsContract = getContract({
  client,
  chain: monadTestnet,
  address: REWARDS_ADDRESS,
})

export default function EarnPage() {
  const account = useActiveAccount()
  const [tokenBalance, setTokenBalance] = useState('0')
  const [hasClaimed, setHasClaimed] = useState(false)
  const [canClaimDaily, setCanClaimDaily] = useState(false)
  const [timeUntilClaim, setTimeUntilClaim] = useState(0)
  const [totalRewards, setTotalRewards] = useState('0')
  const [rewardCount, setRewardCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [txStatus, setTxStatus] = useState(null)
  const [error, setError] = useState(null)

  const fetchData = useCallback(async () => {
    if (!account?.address) return
    try {
      const [bal, claimed, daily, timeLeft, total, count] = await Promise.all([
        readContract({ contract: tokenContract, method: 'function balanceOf(address) view returns (uint256)', params: [account.address] }),
        readContract({ contract: tokenContract, method: 'function hasClaimed(address) view returns (bool)', params: [account.address] }),
        readContract({ contract: rewardsContract, method: 'function canClaimDaily(address) view returns (bool)', params: [account.address] }),
        readContract({ contract: rewardsContract, method: 'function timeUntilNextClaim(address) view returns (uint256)', params: [account.address] }),
        readContract({ contract: rewardsContract, method: 'function totalRewards(address) view returns (uint256)', params: [account.address] }),
        readContract({ contract: rewardsContract, method: 'function rewardCount(address) view returns (uint256)', params: [account.address] }),
      ])
      setTokenBalance((Number(bal) / 1e18).toFixed(0))
      setHasClaimed(claimed)
      setCanClaimDaily(daily)
      setTimeUntilClaim(Number(timeLeft))
      setTotalRewards((Number(total) / 1e18).toFixed(0))
      setRewardCount(Number(count))
    } catch (e) {
      console.error('Error fetching data:', e)
    }
  }, [account?.address])

  useEffect(() => { fetchData() }, [fetchData])
  useEffect(() => {
    if (timeUntilClaim <= 0) return
    const interval = setInterval(() => {
      setTimeUntilClaim(prev => Math.max(0, prev - 1))
    }, 1000)
    return () => clearInterval(interval)
  }, [timeUntilClaim])

  const formatCountdown = (seconds) => {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = seconds % 60
    return `${h}h ${m}m ${s}s`
  }

  const handleClaimWelcome = async () => {
    if (!account) return
    setLoading(true); setError(null); setTxStatus('Claiming welcome tokens...')
    try {
      const tx = prepareContractCall({ contract: tokenContract, method: 'function claimWelcome()', params: [] })
      await sendTransaction({ transaction: tx, account })
      setTxStatus('✅ 500 GT claimed!')
      setHasClaimed(true)
      setTimeout(fetchData, 2000)
    } catch (e) {
      setError(e.message?.slice(0, 100) || 'Transaction failed')
      setTxStatus(null)
    }
    setLoading(false)
  }

  const handleClaimDaily = async () => {
    if (!account) return
    setLoading(true); setError(null); setTxStatus('Claiming daily reward...')
    try {
      const tx = prepareContractCall({ contract: rewardsContract, method: 'function claimDaily()', params: [] })
      await sendTransaction({ transaction: tx, account })
      setTxStatus('✅ 10 GT daily reward claimed!')
      setCanClaimDaily(false)
      setTimeUntilClaim(86400)
      setTimeout(fetchData, 2000)
    } catch (e) {
      setError(e.message?.slice(0, 100) || 'Transaction failed')
      setTxStatus(null)
    }
    setLoading(false)
  }

  if (!account) {
    return (
      <div className="p-6 text-center">
        <div className="text-6xl mb-4">🔗</div>
        <h2 className="text-2xl font-bold text-white mb-2">Connect Wallet</h2>
        <p className="text-gray-400">Connect your wallet to access Play-2-Earn rewards</p>
      </div>
    )
  }

  return (
    <div className="p-4 max-w-md mx-auto">
      <h2 className="text-2xl font-bold text-white text-center mb-6 flex items-center justify-center gap-2">
        💰 Earn
      </h2>

      {/* Token Balance */}
      <div className="bg-gradient-to-br from-yellow-500/20 to-amber-500/10 border border-yellow-500/30 rounded-2xl p-6 mb-4 text-center">
        <p className="text-sm text-gray-400 mb-1">Your Balance</p>
        <p className="text-4xl font-bold text-yellow-400">{tokenBalance} GT</p>
        <p className="text-xs text-gray-500 mt-2 font-mono">{account.address.slice(0, 6)}...{account.address.slice(-4)}</p>
      </div>

      {/* Welcome Claim */}
      {!hasClaimed && (
        <div className="bg-gradient-to-br from-green-500/20 to-emerald-500/10 border border-green-500/30 rounded-2xl p-5 mb-4">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-3xl">🎁</span>
            <div>
              <p className="text-white font-bold">Welcome Gift</p>
              <p className="text-gray-400 text-sm">Claim 500 GT tokens for free!</p>
            </div>
          </div>
          <button
            onClick={handleClaimWelcome}
            disabled={loading}
            className="w-full py-3 bg-gradient-to-r from-green-500 to-emerald-500 rounded-xl text-white font-bold hover:from-green-400 hover:to-emerald-400 disabled:opacity-50 transition-all"
          >
            {loading ? '⏳ Processing...' : '✨ Claim 500 GT'}
          </button>
        </div>
      )}

      {/* Daily Claim */}
      <div className="bg-gradient-to-br from-purple-500/20 to-pink-500/10 border border-purple-500/30 rounded-2xl p-5 mb-4">
        <div className="flex items-center gap-3 mb-3">
          <span className="text-3xl">📅</span>
          <div>
            <p className="text-white font-bold">Daily Reward</p>
            <p className="text-gray-400 text-sm">Claim 10 GT every 24 hours</p>
          </div>
        </div>
        {canClaimDaily ? (
          <button
            onClick={handleClaimDaily}
            disabled={loading}
            className="w-full py-3 bg-gradient-to-r from-purple-500 to-pink-500 rounded-xl text-white font-bold hover:from-purple-400 hover:to-pink-400 disabled:opacity-50 transition-all"
          >
            {loading ? '⏳ Processing...' : '🎯 Claim Daily 10 GT'}
          </button>
        ) : (
          <div className="text-center py-3 bg-white/5 rounded-xl">
            <p className="text-gray-400 text-sm">Next claim in</p>
            <p className="text-xl font-bold text-purple-400">{formatCountdown(timeUntilClaim)}</p>
          </div>
        )}
      </div>

      {/* Reward Stats */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-5 mb-4">
        <h3 className="text-white font-bold mb-3 flex items-center gap-2">📊 Your Stats</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center">
            <p className="text-2xl font-bold text-cyan-400">{totalRewards}</p>
            <p className="text-xs text-gray-400">Total Earned</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-orange-400">{rewardCount}</p>
            <p className="text-xs text-gray-400">Claims Made</p>
          </div>
        </div>
      </div>

      {/* Contract Info */}
      <div className="bg-white/5 border border-white/10 rounded-2xl p-4">
        <h3 className="text-white font-bold mb-2 text-sm">⛓️ On-Chain</h3>
        <p className="text-xs text-gray-500 mb-1">Network: Monad Testnet</p>
        <p className="text-xs text-gray-500 font-mono break-all">Token: {TOKEN_ADDRESS}</p>
      </div>

      {/* Status Messages */}
      {txStatus && (
        <div className="mt-4 p-3 bg-green-500/20 border border-green-500/30 rounded-xl text-green-400 text-center text-sm">
          {txStatus}
        </div>
      )}
      {error && (
        <div className="mt-4 p-3 bg-red-500/20 border border-red-500/30 rounded-xl text-red-400 text-center text-sm">
          ❌ {error}
        </div>
      )}
    </div>
  )
}
