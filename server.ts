/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';
import { 
  Player, 
  Item, 
  ChatMessage, 
  MarketplaceListing, 
  EVMTransaction, 
  EVMBlock, 
  CharacterClass,
  ItemRarity,
  ItemType
} from './src/types.js'; // Use .js extension for ESM resolution in Node

const app = express();
const server = http.createServer(app);
const PORT = 3000;

// Create data directory if not exists
const DATA_DIR = path.join(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const STATS_FILE = path.join(DATA_DIR, 'game_state.json');

// Memory state definitions
interface GameState {
  players: Record<string, Player>;
  items: Record<string, Item>;
  listings: Record<string, MarketplaceListing>;
  chats: ChatMessage[];
  transactions: EVMTransaction[];
  blocks: EVMBlock[];
}

let state: GameState = {
  players: {},
  items: {},
  listings: {},
  chats: [],
  transactions: [],
  blocks: []
};

// Utilities for EVM hashing
function generateHash(prefix: string): string {
  return `${prefix}_0x${Math.random().toString(16).substring(2, 10)}${Math.random().toString(16).substring(2, 10)}`;
}

// Generate default items for sale or trade
const SEED_ITEMS_TEMPLATES = [
  { name: 'Starter Energy Staff', type: 'Weapon', rarity: 'Common', stat: '+8 Energy Surge', goldValue: 10 },
  { name: 'Damaged Laser Sword', type: 'Weapon', rarity: 'Rare', stat: '+18 Laser Pierce', goldValue: 50 },
  { name: 'Cyber Aegis Shield', type: 'Shield', rarity: 'Epic', stat: '+25 Shield Barrier', goldValue: 150 },
  { name: 'Overcharged Plasma Sword', type: 'Weapon', rarity: 'Legendary', stat: '+45 Laser Pierce', goldValue: 500 },
  { name: 'Evasive Cloaking Cape', type: 'Armor', rarity: 'Rare', stat: '+15 Stealth Index', goldValue: 40 },
  { name: 'Cortex Visor HUD', type: 'Helmet', rarity: 'Epic', stat: '+22 Focus Core', goldValue: 180 },
  { name: 'Suicide Drone EMP (Forged)', type: 'Weapon', rarity: 'Legendary', stat: 'Detonating EMP Blast', goldValue: 450 }
];

function initializeDefaultData() {
  if (fs.existsSync(STATS_FILE)) {
    try {
      state = JSON.parse(fs.readFileSync(STATS_FILE, 'utf-8'));
      console.log('Loaded game state from persistent storage.');
      return;
    } catch (e) {
      console.error('Failed to parse persistent state, re-seeding...', e);
    }
  }

  // Generate NPC merchant "Ironfoot" and "Grand Mage"
  const npcMerchantId = 'npc_ironfoot';
  state.players[npcMerchantId] = {
    id: npcMerchantId,
    name: 'Vektra Flux (Cyber-Broker)',
    charClass: 'Warrior',
    x: 6,
    y: 4,
    gold: 10000,
    usdcBalance: 5000,
    usdtBalance: 5000,
    lastActive: Date.now(),
    isNpc: true
  };

  const npcQuestgiverId = 'npc_elara';
  state.players[npcQuestgiverId] = {
    id: npcQuestgiverId,
    name: 'Seraph Net (Resistance Hacker)',
    charClass: 'Mage',
    x: 3,
    y: 7,
    gold: 5000,
    usdcBalance: 2000,
    usdtBalance: 2000,
    lastActive: Date.now(),
    isNpc: true
  };

  // Create starting items owned by NPCs
  const item1: Item = {
    id: 'item_sunreaver',
    name: 'Overcharged Plasma Sword',
    type: 'Weapon',
    rarity: 'Legendary',
    stat: '+45 Laser Pierce',
    goldValue: 500,
    ownerId: npcMerchantId,
    isListed: true,
    listingPrice: 150,
    listingCurrency: 'USDC'
  };

  const item2: Item = {
    id: 'item_champion_crown',
    name: 'Cortex Visor HUD',
    type: 'Helmet',
    rarity: 'Epic',
    stat: '+22 focus stats',
    goldValue: 180,
    ownerId: npcMerchantId,
    isListed: true,
    listingPrice: 85,
    listingCurrency: 'USDT'
  };

  const item3: Item = {
    id: 'item_void_book',
    name: 'Suicide Drone EMP (Forged)',
    type: 'Weapon',
    rarity: 'Legendary',
    stat: 'Detonating EMP Blast',
    goldValue: 450,
    ownerId: npcQuestgiverId,
    isListed: true,
    listingPrice: 200,
    listingCurrency: 'USDC'
  };

  const item4: Item = {
    id: 'item_shadow_cloak',
    name: 'Evasive Cloaking Cape',
    type: 'Armor',
    rarity: 'Rare',
    stat: '+15 Stealth Index',
    goldValue: 40,
    ownerId: npcMerchantId,
    isListed: false
  };

  state.items[item1.id] = item1;
  state.items[item2.id] = item2;
  state.items[item3.id] = item3;
  state.items[item4.id] = item4;

  // Add initial marketplace listings corresponding to listed items
  state.listings[item1.id] = {
    id: `listing_${item1.id}`,
    itemId: item1.id,
    itemName: item1.name,
    itemType: item1.type,
    itemRarity: item1.rarity,
    itemStat: item1.stat,
    sellerId: npcMerchantId,
    sellerName: state.players[npcMerchantId].name,
    price: 150,
    currency: 'USDC',
    timestamp: Date.now() - 3600000
  };

  state.listings[item2.id] = {
    id: `listing_${item2.id}`,
    itemId: item2.id,
    itemName: item2.name,
    itemType: item2.type,
    itemRarity: item2.rarity,
    itemStat: item2.stat,
    sellerId: npcMerchantId,
    sellerName: state.players[npcMerchantId].name,
    price: 85,
    currency: 'USDT',
    timestamp: Date.now() - 1800000
  };

  state.listings[item3.id] = {
    id: `listing_${item3.id}`,
    itemId: item3.id,
    itemName: item3.name,
    itemType: item3.type,
    itemRarity: item3.rarity,
    itemStat: item3.stat,
    sellerId: npcQuestgiverId,
    sellerName: state.players[npcQuestgiverId].name,
    price: 200,
    currency: 'USDC',
    timestamp: Date.now() - 900000
  };

  // Seed chat history
  state.chats = [
    {
      id: 'chat_init_1',
      playerId: 'system',
      playerName: 'System',
      text: '⚡ Welcome to NEO-TOKYO 2040: EVASIVE ACTION. Covertly eliminate alien Eagons, intercept mining drills, capture glowing Eam memorabilia, and forge hybrid powerhouses! ⚡',
      timestamp: Date.now() - 7200000,
      type: 'System'
    },
    {
      id: 'chat_init_2',
      playerId: npcMerchantId,
      playerName: 'Vektra Flux (Cyber-Broker)',
      playerClass: 'Warrior',
      text: 'Pssst, resistance fighters. I got an Overcharged Plasma Sword listed on the decentralized stablecoin board for 150 USDC! Slice through Eagon suits easily.',
      timestamp: Date.now() - 3500000,
      type: 'Chat'
    },
    {
      id: 'chat_init_3',
      playerId: npcQuestgiverId,
      playerName: 'Seraph Net (Resistance Hacker)',
      playerClass: 'Mage',
      text: 'Trying to defend against Eagon scouts? Swap materials or buy my forged Suicide Drone EMP for 200 USDC. Instant squad annihilation.',
      timestamp: Date.now() - 800000,
      type: 'Chat'
    }
  ];

  // Seed initial Ethereum Simulated Block
  const genesisTx: EVMTransaction = {
    hash: generateHash('tx'),
    from: '0x0000000000000000000000000000000000000000',
    to: '0x3fe87C17a6A8f644bEbC156F3F19A2b3Bf5C3b9E', // Contract deployer
    amount: 1000000,
    currency: 'USDC',
    gasUsed: 42000,
    status: 'Confirmed',
    timestamp: Date.now() - 7200000,
    blockNumber: 104250,
    memo: 'Contract Mint stablecoins: 1,000,000 USDC supply initialized'
  };

  const seedBlock: EVMBlock = {
    number: 104250,
    hash: generateHash('block'),
    parentHash: '0x0000000000000000000000000000000000000000000000000000000000000000',
    timestamp: Date.now() - 7200000,
    transactions: [genesisTx]
  };

  state.transactions = [genesisTx];
  state.blocks = [seedBlock];

  saveState();
}

function saveState() {
  try {
    fs.writeFileSync(STATS_FILE, JSON.stringify(state, null, 2));
  } catch (error) {
    console.error('Failed to save state to network file system:', error);
  }
}

// Daily Quests Templates configuration
const QUESTS_TEMPLATES = [
  {
    id: 'quest_hack',
    title: 'Decrypt Eagon Central Relay',
    description: 'Bypass the central transmission proxy at district D-40 to extract alien intelligence logs.',
    rewardGold: 125,
    icon: '⚡',
    type: 'hack'
  },
  {
    id: 'quest_harvest_crystals',
    title: 'Secure Eam Memorabilia',
    description: 'Harvest 2 Arcane Crystals (Eam Fragments) from the patrol zones to feed the weapon engine.',
    rewardGold: 200,
    icon: '✨',
    type: 'harvest',
    targetCount: 2
  },
  {
    id: 'quest_claim_faucet',
    title: 'Charge Bio-Batteries',
    description: 'Sync your wallet profile and claim USDC or USDT stablecoin gas from the decentralized faucet.',
    rewardGold: 80,
    icon: '🔋',
    type: 'faucet'
  },
  {
    id: 'quest_list_market',
    title: 'Recycle Black Market Gear',
    description: 'List any completed combat component or mod visor on the public P2P Black Market board.',
    rewardGold: 155,
    icon: '💼',
    type: 'list_market'
  }
];

// REST Middlewares
app.use(express.json());

// Express endpoints
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', playersCount: Object.keys(state.players).length });
});

app.get('/api/quests', (req, res) => {
  res.json(QUESTS_TEMPLATES);
});

app.post('/api/quests/claim', (req, res) => {
  const { playerId, questId, rewardGold } = req.body;
  const player = state.players[playerId];
  if (!player) {
    return res.status(404).json({ success: false, message: 'Operative profile not found' });
  }

  // Fallback initialize completedQuests
  const completed = (player as any).completedQuests || [];
  if (completed.includes(questId)) {
    return res.status(400).json({ success: false, message: 'Objective bounty already claimed' });
  }

  // Award reward gold
  player.gold += rewardGold;
  completed.push(questId);
  (player as any).completedQuests = completed;

  // Add system chat confirmation that they completed a quest
  const quest = QUESTS_TEMPLATES.find(q => q.id === questId);
  const questTitle = quest ? quest.title : 'Syndicate objective';
  const chatMsg: ChatMessage = {
    id: `chat_quest_${Date.now()}`,
    playerId: 'system',
    playerName: 'Syndicate Terminal',
    text: `🏆 Combat Bounty: ${player.name} completed [${questTitle}] and secured +${rewardGold} Cr!`,
    timestamp: Date.now(),
    type: 'System'
  };
  state.chats.push(chatMsg);

  // Sync player changes over WebSocket broadcasts
  broadcast({
    type: 'player_joined',
    payload: {
      player,
      items: Object.values(state.items).filter(it => it.ownerId === playerId)
    }
  });

  broadcast({
    type: 'chat_message',
    payload: chatMsg
  });

  saveState();

  res.json({ success: true, player });
});

// Start Web3 system
initializeDefaultData();

// WebSocket Logic implementation
const wss = new WebSocketServer({ noServer: true });

// Attach WS Server upgrade to HTTP Server
server.on('upgrade', (request, socket, head) => {
  wss.handleUpgrade(request, socket, head, (ws) => {
    wss.emit('connection', ws, request);
  });
});

// Event broadcasting to all connected users
function broadcast(message: object) {
  const dataStr = JSON.stringify(message);
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(dataStr);
    }
  });
}

// Generate simulated mining materials periodically
setInterval(() => {
  // Simulating random NPC patrol every 20 seconds to give a "living persistent environment" feel
  const patrolNpcs = ['npc_ironfoot', 'npc_elara'];
  patrolNpcs.forEach(npcId => {
    const npc = state.players[npcId];
    if (npc) {
      // Small walk change (-1, 0, or 1)
      const dx = Math.floor(Math.random() * 3) - 1;
      const dy = Math.floor(Math.random() * 3) - 1;
      const nx = Math.max(0, Math.min(11, npc.x + dx));
      const ny = Math.max(0, Math.min(11, npc.y + dy));
      // NPCs stay close to their market stands (Avoid overlapping too much)
      const isNpcStationaryNearStart = (npcId === 'npc_ironfoot' && nx >= 4 && nx <= 8 && ny >= 2 && ny <= 6) ||
                                       (npcId === 'npc_elara' && nx >= 1 && nx <= 5 && ny >= 5 && ny <= 9);
      if (isNpcStationaryNearStart) {
        npc.x = nx;
        npc.y = ny;
        broadcast({
          type: 'player_moved',
          payload: { id: npcId, x: nx, y: ny }
        });
      }
    }
  });
  saveState();
}, 15000);

// Set up WS message handlers
wss.on('connection', (ws: WebSocket) => {
  let authenticatedPlayerId: string | null = null;

  console.log('Client connected to Web3 Fantasy Realtime network.');

  // Always send initial state payload to connecting client
  ws.send(JSON.stringify({
    type: 'init_state',
    payload: {
      players: state.players,
      items: state.items,
      listings: state.listings,
      chats: state.chats.slice(-40),
      transactions: state.transactions.slice(-30),
      blocks: state.blocks.slice(-15)
    }
  }));

  ws.on('message', (messageBuffer) => {
    try {
      const data = JSON.parse(messageBuffer.toString());
      const { type, payload } = data;

      switch (type) {
        case 'player_join': {
          const { id, name, charClass } = payload;
          authenticatedPlayerId = id;

          // Check if player already exists
          let isNewPlayer = false;
          if (!state.players[id]) {
            isNewPlayer = true;
            state.players[id] = {
              id,
              name,
              charClass,
              x: Math.floor(Math.random() * 4) + 4, // Center map starter
              y: Math.floor(Math.random() * 4) + 4,
              gold: 150,
              usdcBalance: 250, // Let them start with clean stablecoins to explore real P2P marketplace trading!
              usdtBalance: 150,
              lastActive: Date.now()
            };

            // Grant raw startup items
            const swordId = `item_${id}_sword`;
            const elixirId = `item_${id}_elixir`;
            
            const startSword: Item = {
              id: swordId,
              name: 'Novice Sword',
              type: 'Weapon',
              rarity: 'Common',
              stat: '+5 Attack',
              goldValue: 10,
              ownerId: id,
              isListed: false
            };

            const startElixir: Item = {
              id: elixirId,
              name: 'Novice Armor Plate',
              type: 'Armor',
              rarity: 'Common',
              stat: '+8 Protection',
              goldValue: 15,
              ownerId: id,
              isListed: false
            };

            state.items[swordId] = startSword;
            state.items[elixirId] = startElixir;
          } else {
            // Keep existing status but update lastActive
            state.players[id].lastActive = Date.now();
          }

          saveState();

          // Broadcast Join Notification
          broadcast({
            type: 'player_joined',
            payload: {
              player: state.players[id],
              items: Object.values(state.items).filter(it => it.ownerId === id)
            }
          });

          // System automated chat greeting
          if (isNewPlayer) {
            const welcomeMsg: ChatMessage = {
              id: `chat_join_${id}_${Date.now()}`,
              playerId: 'system',
              playerName: 'System',
              text: `⚔️ Challenger ${name} (${charClass}) has arrived in Aetheria! Granted novice items, 250 USDC and 150 USDT faucet tokens.`,
              timestamp: Date.now(),
              type: 'System'
            };
            state.chats.push(welcomeMsg);
            broadcast({
              type: 'chat_message',
              payload: welcomeMsg
            });
          }
          break;
        }

        case 'player_move': {
          const { id, x, y } = payload;
          if (state.players[id]) {
            state.players[id].x = x;
            state.players[id].y = y;
            state.players[id].lastActive = Date.now();
            
            broadcast({
              type: 'player_moved',
              payload: { id, x, y }
            });
          }
          break;
        }

        case 'chat_message': {
          const { playerId, text } = payload;
          const player = state.players[playerId];
          if (player) {
            const newChat: ChatMessage = {
              id: `chat_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
              playerId,
              playerName: player.name,
              playerClass: player.charClass,
              text,
              timestamp: Date.now(),
              type: 'Chat'
            };
            state.chats.push(newChat);
            // Throttle history
            if (state.chats.length > 100) state.chats.shift();
            
            broadcast({
              type: 'chat_message',
              payload: newChat
            });
            saveState();
          }
          break;
        }

        case 'harvest_resource': {
          const { playerId, nodeType, x, y } = payload;
          const player = state.players[playerId];
          if (player) {
            // Give item matching resource harvested
            const resourceId = `item_harvested_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
            let itemName = 'Raw Timber';
            let itemType: ItemType = 'Resource';
            let stat = '+0 Crafting Utility';
            let goldValue = 5;

            if (nodeType === 'iron') {
              itemName = 'Iron Ore';
              stat = '+4 Melee Core Fortifier';
              goldValue = 10;
            } else if (nodeType === 'arcane') {
              itemName = 'Arcane Crystals';
              stat = '+10 Spells Multiplier';
              goldValue = 25;
            }

            const harvestedItem: Item = {
              id: resourceId,
              name: itemName,
              type: itemType,
              rarity: nodeType === 'arcane' ? 'Rare' : 'Common',
              stat,
              goldValue,
              ownerId: playerId,
              isListed: false
            };

            state.items[resourceId] = harvestedItem;

            // Harvest Gold bonus
            const earnedGold = nodeType === 'arcane' ? 20 : (nodeType === 'iron' ? 10 : 5);
            player.gold += earnedGold;

            // System log message
            const actionChat: ChatMessage = {
              id: `chat_log_${Date.now()}`,
              playerId: 'system',
              playerName: 'Economy Engine',
              text: `⛏️ ${player.name} extracted [${harvestedItem.name}] and earned ${earnedGold} Gold.`,
              timestamp: Date.now(),
              type: 'System'
            };
            state.chats.push(actionChat);
            
            broadcast({
              type: 'resource_harvested',
              payload: {
                player,
                item: harvestedItem,
                chat: actionChat
              }
            });
            saveState();
          }
          break;
        }

        case 'claim_stablecoin_faucet': {
          const { playerId, currency } = payload;
          const player = state.players[playerId];
          if (player) {
            const amount = 100;
            if (currency === 'USDC') {
              player.usdcBalance += amount;
            } else {
              player.usdtBalance += amount;
            }

            // Create validated Ethereum Ledger Faucet Tx
            const txHash = generateHash('tx');
            const blockNum = state.blocks[state.blocks.length - 1].number + 1;
            const blockHash = generateHash('block');

            const faucetTx: EVMTransaction = {
              hash: txHash,
              from: '0x0000000000000000000000000000000000000000', // Mint
              to: generateHash('player_wallet_0x'),
              amount,
              currency,
              gasUsed: 21000,
              status: 'Confirmed',
              timestamp: Date.now(),
              blockNumber: blockNum,
              memo: `Smart Faucet: Dispensed ${amount} ${currency} to ${player.name}`
            };

            state.transactions.push(faucetTx);

            const newBlock: EVMBlock = {
              number: blockNum,
              hash: blockHash,
              parentHash: state.blocks[state.blocks.length - 1].hash,
              timestamp: Date.now(),
              transactions: [faucetTx]
            };
            state.blocks.push(newBlock);

            // Keep record size manageable
            if (state.blocks.length > 50) state.blocks.shift();
            if (state.transactions.length > 100) state.transactions.shift();

            const sysMessage: ChatMessage = {
              id: `chat_tx_${Date.now()}`,
              playerId: 'faucet_sc',
              playerName: 'EVM Smart Contract',
              text: `⚓ Blockchain Alert: Block #${blockNum} has mined. Minted ${amount} ${currency} gas token to ${player.name}. Hash: ${txHash.slice(0, 12)}...`,
              timestamp: Date.now(),
              type: 'Transaction'
            };
            state.chats.push(sysMessage);

            broadcast({
              type: 'faucet_claimed',
              payload: {
                player,
                transaction: faucetTx,
                block: newBlock,
                chat: sysMessage
              }
            });
            saveState();
          }
          break;
        }

        case 'list_marketplace_item': {
          const { playerId, itemId, price, currency } = payload;
          const player = state.players[playerId];
          const item = state.items[itemId];

          if (player && item && item.ownerId === playerId && !item.isListed) {
            item.isListed = true;
            item.listingPrice = price;
            item.listingCurrency = currency;

            const listingId = `listing_${itemId}`;
            const newListing: MarketplaceListing = {
              id: listingId,
              itemId,
              itemName: item.name,
              itemType: item.type,
              itemRarity: item.rarity,
              itemStat: item.stat,
              sellerId: playerId,
              sellerName: player.name,
              price,
              currency,
              timestamp: Date.now()
            };

            state.listings[itemId] = newListing;

            // Log listing chat
            const listChat: ChatMessage = {
              id: `chat_list_${Date.now()}`,
              playerId: 'system',
              playerName: 'Broker Agent',
              text: `💼 P2P Listing: ${player.name} listed [${item.name}] (${item.rarity}) in the marketplace for ${price} ${currency}.`,
              timestamp: Date.now(),
              type: 'Trade'
            };
            state.chats.push(listChat);

            broadcast({
              type: 'item_listed',
              payload: {
                item,
                listing: newListing,
                chat: listChat
              }
            });
            saveState();
          }
          break;
        }

        case 'cancel_marketplace_listing': {
          const { playerId, itemId } = payload;
          const player = state.players[playerId];
          const item = state.items[itemId];

          if (player && item && item.ownerId === playerId && item.isListed) {
            item.isListed = false;
            delete state.listings[itemId];

            const cancelChat: ChatMessage = {
              id: `chat_cancel_${Date.now()}`,
              playerId: 'system',
              playerName: 'Broker Agent',
              text: `💼 ${player.name} withdrew [${item.name}] from the marketplace listings.`,
              timestamp: Date.now(),
              type: 'Trade'
            };
            state.chats.push(cancelChat);

            broadcast({
              type: 'listing_cancelled',
              payload: {
                itemId,
                chat: cancelChat
              }
            });
            saveState();
          }
          break;
        }

        case 'buy_marketplace_item': {
          const { buyerId, itemId, blockSignature } = payload;
          const buyer = state.players[buyerId];
          const item = state.items[itemId];
          const listing = state.listings[itemId];

          if (!buyer || !item || !listing) {
            ws.send(JSON.stringify({
              type: 'action_error',
              payload: { message: 'Item listing has expired or seller already withdrew it.' }
            }));
            return;
          }

          const sellerId = item.ownerId;
          const seller = state.players[sellerId];
          const price = listing.price;
          const currency = listing.currency;

          // Check balance
          const hasSufficientBalance = currency === 'USDC' 
            ? buyer.usdcBalance >= price 
            : buyer.usdtBalance >= price;

          if (!hasSufficientBalance) {
            ws.send(JSON.stringify({
              type: 'action_error',
              payload: { message: `Insufficient ${currency} balance to capture this transaction.` }
            }));
            return;
          }

          // Complete transfer
          if (currency === 'USDC') {
            buyer.usdcBalance -= price;
            if (seller) seller.usdcBalance += price;
          } else {
            buyer.usdtBalance -= price;
            if (seller) seller.usdtBalance += price;
          }

          // Transfer item ownership
          item.ownerId = buyerId;
          item.isListed = false;
          item.listingPrice = undefined;
          item.listingCurrency = undefined;

          // Remove market listing
          delete state.listings[itemId];

          // Create finalized Blockchain block & transaction receipt
          const txHash = blockSignature || generateHash('tx');
          const blockNum = state.blocks[state.blocks.length - 1].number + 1;
          const blockHash = generateHash('block');

          const escrowTx: EVMTransaction = {
            hash: txHash,
            from: generateHash('buyer_address_0x'),
            to: generateHash('seller_address_0x'),
            amount: price,
            currency,
            gasUsed: 54100, // Multi-token contract validation cost
            status: 'Confirmed',
            timestamp: Date.now(),
            blockNumber: blockNum,
            memo: `P2P Purchase: [${item.name}] transferred from ${seller ? seller.name : 'Merchant'} to ${buyer.name}`
          };

          state.transactions.push(escrowTx);

          const newBlock: EVMBlock = {
            number: blockNum,
            hash: blockHash,
            parentHash: state.blocks[state.blocks.length - 1].hash,
            timestamp: Date.now(),
            transactions: [escrowTx]
          };
          state.blocks.push(newBlock);

          // Chat transactions alerts
          const txAlertChat: ChatMessage = {
            id: `chat_buy_sc_${Date.now()}`,
            playerId: 'escrow_sc',
            playerName: 'EVM Escrow Router',
            text: `🔒 Smart Contract Verified: Transferred item ownership of ${item.name} (${item.rarity}) to ${buyer.name} in exchange for ${price} ${currency}. Hash: ${txHash.slice(0, 14)}...`,
            timestamp: Date.now(),
            type: 'Transaction'
          };
          state.chats.push(txAlertChat);

          broadcast({
            type: 'item_sold',
            payload: {
              buyer,
              seller: seller || null,
              item,
              transaction: escrowTx,
              block: newBlock,
              chat: txAlertChat
            }
          });
          saveState();
          break;
        }

        case 'mint_crafted_weapon': {
          const { playerId, recipeName, currencyCost } = payload;
          const player = state.players[playerId];
          if (player) {
            // Find materials in user inventory
            const playerItems = Object.values(state.items).filter(it => it.ownerId === playerId && it.type === 'Resource');
            
            // Check formula cost
            let reqWood = 2;
            let reqIron = 2;
            let reqCrystal = 0;
            let customName = 'Refined Blade';
            let stat = '+12 Attack';
            let rarity: ItemRarity = 'Rare';
            let itemType: ItemType = 'Weapon';

            if (recipeName === 'Epic Elixir shield') {
              reqWood = 1;
              reqIron = 3;
              customName = 'Aegis Defender';
              stat = '+24 Armor Base';
              rarity = 'Epic';
              itemType = 'Shield';
            } else if (recipeName === 'Cosmic Wizard Wand') {
              reqWood = 2;
              reqCrystal = 2;
              customName = 'Starlight Staff';
              stat = '+35 Spell Multiplier';
              rarity = 'Legendary';
              itemType = 'Weapon';
            }

            const woodItems = playerItems.filter(it => it.name === 'Raw Timber');
            const ironItems = playerItems.filter(it => it.name === 'Iron Ore');
            const crystalItems = playerItems.filter(it => it.name === 'Arcane Crystals');

            if (woodItems.length < reqWood || ironItems.length < reqIron || crystalItems.length < reqCrystal) {
              ws.send(JSON.stringify({
                type: 'action_error',
                payload: { message: `Insufficient materials to craft/mint. Needs: Wood (${reqWood}), Iron (${reqIron}), Crystal (${reqCrystal})` }
              }));
              return;
            }

            // Consume items (delete from database)
            const consumedIds: string[] = [];
            for (let i = 0; i < reqWood; i++) {
              consumedIds.push(woodItems[i].id);
              delete state.items[woodItems[i].id];
            }
            for (let i = 0; i < reqIron; i++) {
              consumedIds.push(ironItems[i].id);
              delete state.items[ironItems[i].id];
            }
            for (let i = 0; i < reqCrystal; i++) {
              consumedIds.push(crystalItems[i].id);
              delete state.items[crystalItems[i].id];
            }

            // Pay gold
            player.gold = Math.max(0, player.gold - 30);

            // Mint new Item
            const newMintedId = `item_crafted_${Date.now()}`;
            const craftedItem: Item = {
              id: newMintedId,
              name: customName,
              type: itemType,
              rarity,
              stat,
              goldValue: rarity === 'Legendary' ? 400 : (rarity === 'Epic' ? 150 : 60),
              ownerId: playerId,
              isListed: false
            };

            state.items[newMintedId] = craftedItem;

            // Add real-time Block Ledger confirmation
            const txHash = generateHash('tx');
            const blockNum = state.blocks[state.blocks.length - 1].number + 1;
            const blockHash = generateHash('block');

            const craftTx: EVMTransaction = {
              hash: txHash,
              from: '0x0000000000000000000000000000000000000000', // Forge Contract
              to: generateHash('creator_address_0x'),
              amount: 0,
              currency: 'FANTASY',
              gasUsed: 92400, // Contract Mint execution cost
              status: 'Confirmed',
              timestamp: Date.now(),
              blockNumber: blockNum,
              memo: `Smart Forge: Minted ERC-721 NFT weapon [${craftedItem.name}]`
            };

            state.transactions.push(craftTx);

            const newBlock: EVMBlock = {
              number: blockNum,
              hash: blockHash,
              parentHash: state.blocks[state.blocks.length - 1].hash,
              timestamp: Date.now(),
              transactions: [craftTx]
            };
            state.blocks.push(newBlock);

            const systemLog: ChatMessage = {
              id: `chat_forge_${Date.now()}`,
              playerId: 'forge_sc',
              playerName: 'EVM Smart Forge',
              text: `🔨 Forge Alert: ${player.name} compiled materials and minted NFT item: [${craftedItem.name}] (${craftedItem.rarity}) into block #${reqCrystal > 0 ? 'Cosmic' : 'Regular'}.`,
              timestamp: Date.now(),
              type: 'Transaction'
            };
            state.chats.push(systemLog);

            broadcast({
              type: 'weapon_minted',
              payload: {
                player,
                item: craftedItem,
                consumedIds,
                transaction: craftTx,
                block: newBlock,
                chat: systemLog
              }
            });
            saveState();
          }
          break;
        }
      }
    } catch (err) {
      console.error('Error handling WebSocket message incoming:', err);
    }
  });

  ws.on('close', () => {
    console.log(`Connection closed for client session.`);
  });
});

// Serve frontend assets under production, routing all other calls to index.html
if (process.env.NODE_ENV !== 'production') {
  const startVite = async () => {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  };
  startVite();
} else {
  const distPath = path.join(process.cwd(), 'dist');
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Open application server
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server fully online on port ${PORT}`);
});
