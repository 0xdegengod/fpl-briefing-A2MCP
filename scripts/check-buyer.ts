/**
 * Show buyer wallet address and X Layer balances (OKB gas + USD₮0).
 * Usage: npm run check:buyer
 */
import "dotenv/config";
import { createPublicClient, formatEther, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const XLAYER = {
  id: 196,
  name: "X Layer",
  nativeCurrency: { name: "OKB", symbol: "OKB", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.xlayer.tech"] } },
} as const;

const USDT0 = "0x779ded0c9e1022225f8e0630b35a9b54be713736" as const;

const erc20Abi = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
] as const;

async function main() {
  const pkRaw = process.env.BUYER_PRIVATE_KEY?.trim();
  if (!pkRaw) {
    throw new Error("BUYER_PRIVATE_KEY is not set in .env");
  }
  const pk = (pkRaw.startsWith("0x") ? pkRaw : `0x${pkRaw}`) as `0x${string}`;
  const account = privateKeyToAccount(pk);

  const client = createPublicClient({
    chain: XLAYER,
    transport: http(),
  });

  const [okbWei, usdtRaw, decimals] = await Promise.all([
    client.getBalance({ address: account.address }),
    client.readContract({
      address: USDT0,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [account.address],
    }),
    client.readContract({
      address: USDT0,
      abi: erc20Abi,
      functionName: "decimals",
    }),
  ]);

  const usdt = Number(usdtRaw) / 10 ** Number(decimals);

  console.log("Buyer wallet (X Layer mainnet eip155:196)");
  console.log("Address:", account.address);
  console.log("OKB (gas):", formatEther(okbWei));
  console.log("USD₮0:", usdt.toFixed(6));
  console.log("");
  console.log("Paid local test needs roughly: OKB > 0.0001, USD₮0 >= 0.02");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
