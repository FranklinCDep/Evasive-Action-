/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type CharacterClass = 'Warrior' | 'Mage' | 'Rogue' | 'Paladin';

export interface Player {
  id: string;
  name: string;
  charClass: CharacterClass;
  x: number;
  y: number;
  gold: number;
  usdcBalance: number;
  usdtBalance: number;
  lastActive: number;
  isNpc?: boolean;
  completedQuests?: string[];
}

export type ItemRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary';
export type ItemType = 'Weapon' | 'Shield' | 'Amulet' | 'Armor' | 'Helmet' | 'Resource';

export interface Item {
  id: string;
  name: string;
  type: ItemType;
  rarity: ItemRarity;
  stat: string;
  goldValue: number;
  ownerId: string;
  isListed: boolean;
  listingPrice?: number;
  listingCurrency?: 'USDC' | 'USDT';
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  playerClass?: CharacterClass;
  text: string;
  timestamp: number;
  type: 'Chat' | 'System' | 'Trade' | 'Transaction';
}

export interface MarketplaceListing {
  id: string;
  itemId: string;
  itemName: string;
  itemType: ItemType;
  itemRarity: ItemRarity;
  itemStat: string;
  sellerId: string;
  sellerName: string;
  price: number;
  currency: 'USDC' | 'USDT';
  timestamp: number;
}

export interface EVMTransaction {
  hash: string;
  from: string;
  to: string;
  amount: number;
  currency: 'USDC' | 'USDT' | 'FANTASY';
  gasUsed: number;
  status: 'Pending' | 'Confirmed' | 'Failed';
  timestamp: number;
  blockNumber: number;
  memo: string;
}

export interface EVMBlock {
  number: number;
  hash: string;
  parentHash: string;
  timestamp: number;
  transactions: EVMTransaction[];
}

export type NetworkType = 'USDC_STABLECOIN_SIMULATOR' | 'METAMASK_TESTNET';
