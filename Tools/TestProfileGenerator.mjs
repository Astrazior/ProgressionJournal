import assert from "node:assert/strict";
import { generateProfile } from "./ProfileGeneratorCore.mjs";
import { applyVanillaSourceCatalog } from "./VanillaSourceCatalog.mjs";
import {
  isVanillaSupportItem,
  VanillaSupportItemIds
} from "./VanillaSupportItemCatalog.mjs";

const item = (id, values = {}) => ({
  id, name: id, englishName: "", damageClass: "", damage: 0, defense: 0,
  headSlot: -1, bodySlot: -1, legSlot: -1, accessory: false, vanity: false,
  ammo: 0, useAmmo: 0, buffType: 0, buffTime: 0, consumable: false,
  potion: false, healLife: 0, healMana: 0, food: false, flask: false, maxStack: 1,
  createTile: -1, placedTile: "", createWall: -1, pick: 0, axe: 0,
  hammer: 0, mountType: -1, shoot: 0, sentry: false, sourceNamespace: "",
  classEffects: [], ...values
});
const equivalentWeaponVariantGroups = [
  [
    "Terraria/WoodenSword",
    "Terraria/BorealWoodSword",
    "Terraria/RichMahoganySword",
    "Terraria/PalmWoodSword",
    "Terraria/EbonwoodSword",
    "Terraria/ShadewoodSword",
    "Terraria/AshWoodSword"
  ],
  [
    "Terraria/WoodenBow",
    "Terraria/BorealWoodBow",
    "Terraria/RichMahoganyBow",
    "Terraria/PalmWoodBow",
    "Terraria/EbonwoodBow",
    "Terraria/ShadewoodBow",
    "Terraria/AshWoodBow"
  ],
  ["Terraria/CopperShortsword", "Terraria/TinShortsword"],
  ["Terraria/CopperBroadsword", "Terraria/TinBroadsword"],
  ["Terraria/CopperBow", "Terraria/TinBow"],
  ["Terraria/IronShortsword", "Terraria/LeadShortsword"],
  ["Terraria/IronBroadsword", "Terraria/LeadBroadsword"],
  ["Terraria/IronBow", "Terraria/LeadBow"],
  ["Terraria/SilverShortsword", "Terraria/TungstenShortsword"],
  ["Terraria/SilverBroadsword", "Terraria/TungstenBroadsword"],
  ["Terraria/SilverBow", "Terraria/TungstenBow"],
  ["Terraria/GoldShortsword", "Terraria/PlatinumShortsword"],
  ["Terraria/GoldBroadsword", "Terraria/PlatinumBroadsword"],
  ["Terraria/GoldBow", "Terraria/PlatinumBow"]
];
const equivalentArmorVariantGroups = [
  ["Terraria/CopperHelmet", "Terraria/TinHelmet"],
  ["Terraria/CopperChainmail", "Terraria/TinChainmail"],
  ["Terraria/CopperGreaves", "Terraria/TinGreaves"],
  ["Terraria/IronHelmet", "Terraria/LeadHelmet"],
  ["Terraria/IronChainmail", "Terraria/LeadChainmail"],
  ["Terraria/IronGreaves", "Terraria/LeadGreaves"],
  ["Terraria/SilverHelmet", "Terraria/TungstenHelmet"],
  ["Terraria/SilverChainmail", "Terraria/TungstenChainmail"],
  ["Terraria/SilverGreaves", "Terraria/TungstenGreaves"],
  ["Terraria/GoldHelmet", "Terraria/PlatinumHelmet"],
  ["Terraria/GoldChainmail", "Terraria/PlatinumChainmail"],
  ["Terraria/GoldGreaves", "Terraria/PlatinumGreaves"]
];
const equivalentVariantGroups = [
  ...equivalentWeaponVariantGroups,
  ...equivalentArmorVariantGroups
];
const snapshot = {
  format: "ProgressionJournalSnapshot",
  version: 7,
  mods: [{ name: "Test", version: "1.2.3" }],
  items: [
    item("Test/Ore"),
    item("Test/Bar"),
    item("Test/Sword", { damageClass: "Melee", damage: 30 }),
    item("Test/Potion", { buffType: 1, consumable: true }),
    item("Test/WorldHerb"),
    item("Test/WorldHerbPotion", { buffType: 1, consumable: true }),
    item("Test/OrphanPotion", { buffType: 1, consumable: true }),
    item("Test/EventMaterial"),
    item("Test/EventGun", { damageClass: "Melee", damage: 20 }),
    item("Test/ShopBlade", { damageClass: "Melee", damage: 18 }),
    item("Test/CurrencyShopBlade", { damageClass: "Melee", damage: 19 }),
    item("Test/ShopCurrency"),
    item("Test/CurrencyGatedShopBlade", { damageClass: "Melee", damage: 20 }),
    item("Test/ObservedTypedShopBlade", { damageClass: "Melee", damage: 20 }),
    item("Test/ObservedManualShopBlade", { damageClass: "Melee", damage: 21 }),
    item("Test/ObservedAmmo", {
      damageClass: "Terraria/DefaultDamageClass",
      damage: 1,
      ammo: 7001,
      consumable: true,
      maxStack: 9999,
      shoot: 7002
    }),
    item("Test/ObservedAmmoWeapon", {
      damageClass: "Magic",
      damage: 100,
      useAmmo: 7001,
      shoot: 7002
    }),
    item("Test/ObservedAmmoMaterial"),
    item("Test/ScriptedReward", { damageClass: "Magic", damage: 30 }),
    item("Test/StartingBlade", { damageClass: "Melee", damage: 31 }),
    item("Test/HybridDefaultWeapon", {
      damageClass: "Terraria/DefaultDamageClass",
      damage: 30,
      classEffects: [
        { damageClass: "Terraria/MeleeDamageClass", damage: true },
        { damageClass: "Terraria/MagicDamageClass", damage: true }
      ]
    }),
    item("Test/ManualShopBlade", { damageClass: "Melee", damage: 17 }),
    item("Test/UnknownShopBlade", { damageClass: "Melee", damage: 19 }),
    item("Test/KeyedEyeBlade", { damageClass: "Melee", damage: 22 }),
    item("Test/NeutralRecipeBlade", { damageClass: "Melee", damage: 23 }),
    item("Test/ClassTool", { damageClass: "Melee" }),
    item("Test/ZeroDamageSummonStaff", {
      damageClass: "Terraria/SummonDamageClass",
      shoot: 3
    }),
    item("Test/BossBag"),
    item("Test/BagBlade", { damageClass: "Melee", damage: 21 }),
    item("Test/ConditionalBagBlade", { damageClass: "Melee", damage: 22 }),
    item("Test/ZeroRateBlade", { damageClass: "Melee", damage: 23 }),
    item("Test/FlooredBlade", { damageClass: "Melee", damage: 24 }),
    item("Test/WorldFlooredBlade", { damageClass: "Melee", damage: 25 }),
    item("Test/LateDrop", { damageClass: "Melee", damage: 40 }),
    item("Test/GlobalBlade", { damageClass: "Melee", damage: 37 }),
    item("Test/StructuredProgressionBlade", { damageClass: "Melee", damage: 38 }),
    item("Test/CompositeAllBlade", { damageClass: "Melee", damage: 38 }),
    item("Test/CompositeAnyBlade", { damageClass: "Melee", damage: 38 }),
    item("Test/CompositeSingleBlade", { damageClass: "Melee", damage: 38 }),
    item("Test/EnvironmentalBlade", { damageClass: "Melee", damage: 38 }),
    item("Test/BloodMoonBlade", { damageClass: "Melee", damage: 36 }),
    item("Test/ManualLateDrop", { damageClass: "Melee", damage: 39 }),
    item("Test/CollisionSource"),
    item("Test/CollisionBlade", { damageClass: "Melee", damage: 38 }),
    item("Test/WikiOnlyBlade", { damageClass: "Melee", damage: 41 }),
    item("Terraria/FilteredSword", { damageClass: "Melee", damage: 25 }),
    item("Terraria/ModifiedSword", { damageClass: "Melee", damage: 26 }),
    item("Terraria/UnknownVanillaSword", { damageClass: "Melee", damage: 24 }),
    item("Terraria/UnknownSourceSword", { damageClass: "Melee", damage: 23 }),
    item("Terraria/ZeroDamageGun", { damageClass: "Melee", useAmmo: 1, shoot: 1 }),
    item("Terraria/WorldGlobe", {
      damageClass: "Magic",
      damage: -1,
      consumable: true,
      shoot: 2
    }),
    item("Terraria/WikiSword", {
      englishName: "Localized Wiki Sword",
      damageClass: "Melee",
      damage: 27
    }),
    item("Terraria/Present"),
    item("Terraria/CandyCaneSword", { damageClass: "Melee", damage: 20 }),
    item("Terraria/VanillaSummonerAccessory", { accessory: true }),
    item("Terraria/VanillaUtilityAccessory", { accessory: true }),
    item("Terraria/VanillaMagicHelmet", { defense: 5, headSlot: 12 }),
    item("Terraria/VanillaMeleeHelmet", { defense: 8, headSlot: 13 }),
    item("Terraria/VanillaOverriddenHelmet", { defense: 4, headSlot: 16 }),
    item("Terraria/VanillaRuntimeMagicHelmet", {
      defense: 6,
      headSlot: 14,
      classEffects: [{ damageClass: "Magic", damage: true }]
    }),
    item("Terraria/OrichalcumMask", {
      defense: 19,
      headSlot: 15,
      classEffects: [{ damageClass: "Melee", damage: true, attackSpeed: true }]
    }),
    item("Test/EarlyWikiSword", { damageClass: "Melee", damage: 28 }),
    item("Test/RenamedBlade", { name: "Renamed Blade", damageClass: "Melee", damage: 29 }),
    item("Test/ExampleHelmet", {
      name: "Локализованный шлем",
      englishName: "Example Helmet",
      defense: 3,
      headSlot: 1
    }),
    item("Test/ExampleBreastplate", {
      name: "Локализованный нагрудник",
      englishName: "Example Breastplate",
      defense: 4,
      bodySlot: 1
    }),
    item("Test/ExampleGreaves", {
      name: "Локализованные поножи",
      englishName: "Example Greaves",
      defense: 2,
      legSlot: 1
    }),
    item("Test/GenericMagicHelmet", {
      name: "Generic Magic Helmet",
      defense: 5,
      headSlot: 15,
      classEffects: [
        { damageClass: "GenericDamageClass", damage: true },
        { damageClass: "Magic", damage: true }
      ]
    }),
    item("Test/ExamplePartyHat", { name: "Example Party Hat", headSlot: 2 }),
    item("Test/BuffStation", {
      name: "Buff Station",
      createTile: 100,
      placedTile: "Test/BuffStationTile",
      consumable: true
    }),
    item("Test/BlueChime", { name: "Blue Chime", damageClass: "Magic", damage: 12 }),
    item("Test/RedChime", { name: "Red Chime", damageClass: "Magic", damage: 12 }),
    item("Test/TwinMask", { name: "Twin Mask", defense: 3, headSlot: 3 }),
    item("Test/TwinMask2", { name: "Twin Mask", defense: 3, headSlot: 4 }),
    item("Test/TwinShirt", { name: "Twin Shirt", defense: 4, bodySlot: 3 }),
    item("Test/TwinShirt2", { name: "Twin Shirt", defense: 4, bodySlot: 4 }),
    item("Test/TwinLeggings", { name: "Twin Leggings", defense: 2, legSlot: 3 }),
    item("Test/TwinLeggings2", { name: "Twin Leggings", defense: 2, legSlot: 4 }),
    item("Test/MeleeAccessory", {
      name: "Melee Accessory",
      damage: 10,
      accessory: true,
      classEffects: [{ damageClass: "Melee", damage: true }]
    }),
    item("Test/UniversalAccessory", {
      name: "Universal Accessory",
      accessory: true,
      classEffects: [{ damageClass: "GenericDamageClass", damage: true }]
    }),
    item("Test/MixedAccessory", {
      name: "Mixed Accessory",
      accessory: true,
      classEffects: [
        { damageClass: "Melee", damage: true },
        { damageClass: "Magic", crit: true }
      ]
    }),
    item("Test/GenericMeleeAccessory", {
      name: "Generic Melee Accessory",
      accessory: true,
      classEffects: [
        { damageClass: "GenericDamageClass", damage: true },
        { damageClass: "Melee", damage: true }
      ]
    }),
    item("Test/UtilityAccessory", {
      name: "Utility Accessory",
      accessory: true
    }),
    item("Test/SupportTool", { damageClass: "Melee" }),
    item("Other/Material"),
    item("Other/Sword", { damageClass: "Melee", damage: 100 }),
    item("Test/ForeignRecipeSword", { damageClass: "Melee", damage: 90 }),
    item("Test/CycleA", { damageClass: "Melee", damage: 1 }),
    item("Test/CycleB"),
    item("Test/ManualOnlyBlade", { damageClass: "Melee", damage: 2 }),
    item("Test/Forge", { createTile: 1, placedTile: "Test/ForgeTile" }),
    item("Test/ForgeSword", { damageClass: "Melee", damage: 35 }),
    item("Test/SeedSword", { damageClass: "Melee", damage: 99 }),
    item("Test/FirstPlanteraBlade", { damageClass: "Melee", damage: 36 }),
    item("Test/VanityAccessory", { accessory: true, vanity: true }),
    item("Test/NamespaceVanity", {
      accessory: true,
      sourceNamespace: "Test.Items.Accessories.Vanity"
    }),
    item("Test/RemovedBlade", {
      damageClass: "Melee",
      damage: 50,
      sourceNamespace: "Test.Items.ZRemoved"
    }),
    item("Terraria/WhiteString", { accessory: true }),
    item("Terraria/BrownString", { accessory: true }),
    item("Terraria/BlackString", { accessory: true }),
    ...equivalentWeaponVariantGroups.flatMap(group => group.map(id => item(id, {
      damageClass: "Melee",
      damage: 5
    }))),
    ...equivalentArmorVariantGroups.flatMap(group => group.map(id => item(id, {
      defense: 2,
      headSlot: id.endsWith("Helmet") ? 20 : -1,
      bodySlot: id.endsWith("Chainmail") ? 20 : -1,
      legSlot: id.endsWith("Greaves") ? 20 : -1
    }))),
    item("Terraria/HeartLantern", {
      consumable: true,
      createTile: 42,
      placedTile: "Terraria/HangingLanterns",
      maxStack: 9999
    }),
    item("Terraria/DemonHeart", { consumable: true, maxStack: 9999 }),
    item("Terraria/AegisCrystal", { consumable: true, maxStack: 9999 }),
    item("Test/ShimmerBooster", { consumable: true, maxStack: 9999 }),
    item("Test/PowderInput"),
    item("Terraria/PurificationPowder", { consumable: true, maxStack: 9999, shoot: 10 }),
    item("Test/BagInput"),
    item("Test/ShimmerGrabBag", {
      consumable: true,
      maxStack: 9999,
      sourceNamespace: "Test.Items.TreasureBags"
    })
  ],
  startingItems: ["Test/StartingBlade"],
  npcs: [],
  recipes: [
    { result: "Test/Bar", ingredients: [{ item: "Test/Ore", stack: 1 }], stations: [], conditions: [] },
    { result: "Test/Sword", ingredients: [{ item: "Test/Bar", stack: 1 }], stations: [], conditions: [] },
    {
      result: "Test/WorldHerbPotion",
      ingredients: [{ item: "Test/WorldHerb", stack: 1 }],
      stations: [],
      conditions: []
    },
    {
      result: "Test/ObservedAmmoWeapon",
      ingredients: [{ item: "Test/ObservedAmmoMaterial", stack: 1 }],
      stations: [],
      conditions: []
    },
    {
      result: "Test/NeutralRecipeBlade",
      ingredients: [],
      stations: [],
      conditions: [{
        type: "Terraria.Condition",
        description: "Near water",
        key: "Conditions.NearWater"
      }]
    },
    { result: "Test/EarlyWikiSword", ingredients: [{ item: "Test/Ore", stack: 1 }], stations: [], conditions: [] },
    { result: "Test/EventGun", ingredients: [{ item: "Test/EventMaterial", stack: 1 }], stations: [], conditions: [] },
    { result: "Test/ForeignRecipeSword", ingredients: [{ item: "Other/Material", stack: 1 }], stations: [], conditions: [] },
    { result: "Test/CycleA", ingredients: [{ item: "Test/CycleB", stack: 1 }], stations: [], conditions: [] },
    { result: "Test/CycleB", ingredients: [{ item: "Test/CycleA", stack: 1 }], stations: [], conditions: [] },
    { result: "Test/Forge", ingredients: [{ item: "Test/Ore", stack: 1 }], stations: [], conditions: [] },
    {
      result: "Test/ForgeSword",
      ingredients: [{ item: "Test/Ore", stack: 1 }],
      stations: ["Test/ForgeTile"],
      conditions: []
    },
    { result: "Terraria/WhiteString", ingredients: [], stations: [], conditions: [] },
    {
      result: "Terraria/BrownString",
      ingredients: [{ item: "Terraria/WhiteString", stack: 1 }],
      stations: [],
      conditions: []
    },
    {
      result: "Terraria/BlackString",
      ingredients: [
        { item: "Terraria/WhiteString", stack: 1 },
        { item: "Test/LateDrop", stack: 1 }
      ],
      stations: [],
      conditions: []
    },
    ...equivalentVariantGroups.flatMap(group => group.map(result => ({
      result,
      ingredients: [],
      stations: [],
      conditions: []
    }))),
    {
      result: "Terraria/HeartLantern",
      ingredients: [{ item: "Test/CollisionSource", stack: 1 }],
      stations: [],
      conditions: []
    },
    {
      result: "Terraria/DemonHeart",
      ingredients: [{ item: "Test/CollisionSource", stack: 1 }],
      stations: [],
      conditions: [{
        type: "Terraria.GameContent.ItemDropRules.Conditions+NotUsedDemonHeart",
        description: null
      }]
    }
  ],
  shimmerTransforms: [
    { input: "Terraria/WorldGlobe", output: "Terraria/AegisCrystal" },
    { input: "Test/CollisionSource", output: "Test/ShimmerBooster" },
    { input: "Test/PowderInput", output: "Terraria/PurificationPowder" },
    { input: "Test/BagInput", output: "Test/ShimmerGrabBag" }
  ],
  drops: [
    {
      source: "Test/Boss",
      sourceType: "npc",
      item: "Test/Ore",
      conditions: [{
        type: "Terraria.GameContent.ItemDropRules.Conditions+NotExpert",
        description: ""
      }]
    },
    { source: "Test/Boss", sourceType: "npc", item: "Test/Potion", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Terraria/FilteredSword", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Terraria/ModifiedSword", conditions: [] },
    {
      source: "Test/Boss",
      sourceType: "npc",
      item: "Terraria/UnknownVanillaSword",
      conditions: [{ type: "Test.UnknownVanillaCondition", description: "Unknown vanilla gate" }]
    },
    {
      source: "Terraria/UnknownEnemy",
      sourceType: "npc",
      item: "Terraria/UnknownSourceSword",
      conditions: []
    },
    { source: "Test/Boss", sourceType: "npc", item: "Terraria/WikiSword", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/EarlyWikiSword", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/RenamedBlade", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/ExampleHelmet", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/ExampleBreastplate", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/ExampleGreaves", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/SupportTool", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/ClassTool", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/ZeroDamageSummonStaff", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/BossBag", conditions: [] },
    {
      source: "Test/BossBag",
      sourceType: "world-container",
      sourceDisplayName: "Generated Chest",
      item: "Test/BagBlade",
      conditions: []
    },
    {
      source: "Test/MagicPlant",
      sourceType: "tile",
      sourceDisplayName: "Magic Plant",
      item: "Test/Potion",
      rate: 1,
      stackMin: 1,
      stackMax: 1,
      hideDropRate: true,
      conditions: [{ description: "Mature plant" }]
    },
    {
      source: "Test/MagicPlant",
      sourceType: "world",
      sourceDisplayName: "Exact Magic Plant",
      item: "Test/Potion",
      rate: 1,
      stackMin: 1,
      stackMax: 1,
      hideDropRate: true,
      conditions: [
        {
          type: "Mods.ProgressionJournal.UI.FishingWorldHardmode",
          description: "Grows after entering Hardmode"
        },
        {
          type: "Mods.ProgressionJournal.UI.FishingWorldHardmode",
          description: "Вырастает после перехода в сложный режим"
        },
        {
          type: "Mods.ProgressionJournal.UI.SelectedItemBelowSurfaceCondition",
          description: "Below the surface"
        },
        {
          type: "Mods.ProgressionJournal.Tests.ParameterizedCondition",
          description: "Найдено под землёй",
          args: ["underground"]
        },
        {
          type: "Mods.ProgressionJournal.Tests.ParameterizedCondition",
          description: "Found underground",
          args: ["underground"]
        },
        {
          type: "Mods.ProgressionJournal.Tests.ParameterizedCondition",
          description: "Found on the surface",
          args: ["surface"]
        },
        {
          type: "Mods.ProgressionJournal.Tests.ParameterizedCondition",
          description: "Found in forest",
          args: [
            {
              key: "Mods.ProgressionJournal.Tests.ForestTreeType"
            }
          ]
        }
      ]
    },
    {
      source: "Test/WorldHerbTile",
      sourceType: "world",
      sourceDisplayName: "World Herb",
      item: "Test/WorldHerb",
      rate: 1,
      stackMin: 1,
      stackMax: 1,
      hideDropRate: true,
      conditions: [{
        type: "ProgressionJournal.AfterProgression",
        description: "Available after: Boss",
        key: "ProgressionJournal.Stage.boss"
      }]
    },
    {
      source: "Test/ToolRock",
      sourceType: "tile",
      sourceDisplayName: "Tool Rock",
      item: "Test/SupportTool",
      rate: 1,
      stackMin: 1,
      stackMax: 1,
      hideDropRate: true,
      conditions: []
    },
    {
      source: "Terraria/Present",
      sourceType: "container",
      item: "Terraria/CandyCaneSword",
      conditions: [{
        type: "Terraria.GameContent.ItemDropRules.Conditions+IsHardmode",
        description: ""
      }]
    },
    {
      source: "Test/BossBag",
      sourceType: "container",
      item: "Test/ConditionalBagBlade",
      conditions: [{ type: "Test.Lambda", description: null }]
    },
    {
      source: "Test/Boss",
      sourceType: "npc",
      item: "Test/ZeroRateBlade",
      rate: 0,
      conditions: []
    },
    { source: "Test/Boss", sourceType: "npc", item: "Test/FlooredBlade", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/WorldFlooredBlade", conditions: [] },
    { source: "Test/LateBoss", sourceType: "npc", item: "Test/LateDrop", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/ShopCurrency", conditions: [] },
    {
      source: "Terraria/GlobalNPCDrops",
      sourceType: "global",
      item: "Test/ShopCurrency",
      conditions: [{
        type: "ProgressionJournal.AfterProgression",
        description: "Available after: Late"
      }]
    },
    { source: "Test/ManualLateBoss", sourceType: "npc", item: "Test/ManualLateDrop", conditions: [] },
    { source: "Test/CollisionSource", sourceType: "npc", item: "Test/CollisionBlade", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/MeleeAccessory", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/UniversalAccessory", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/MixedAccessory", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/GenericMeleeAccessory", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/UtilityAccessory", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Terraria/VanillaSummonerAccessory", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Terraria/VanillaUtilityAccessory", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Terraria/VanillaMagicHelmet", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Terraria/VanillaMeleeHelmet", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Terraria/VanillaRuntimeMagicHelmet", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Terraria/OrichalcumMask", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Test/GenericMagicHelmet", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Other/Material", conditions: [] },
    { source: "Test/Boss", sourceType: "npc", item: "Other/Sword", conditions: [] },
    {
      source: "Test/Boss",
      sourceType: "npc",
      item: "Test/SeedSword",
      conditions: [{ type: "Test.SpecialSeed", description: "Special seed only" }]
    },
    {
      source: "Test/Boss",
      sourceType: "npc",
      item: "Test/CompositeAllBlade",
      conditions: [{
        type: "Test.CompositeCondition",
        description: "All conditions",
        combination: "all",
        conditions: [
          {
            type: "Terraria.GameContent.ItemDropRules.Conditions+NotExpert",
            description: ""
          },
          {
            type: "ProgressionJournal.AfterProgression",
            description: "Available after: Late"
          }
        ]
      }]
    },
    {
      source: "Test/Boss",
      sourceType: "npc",
      item: "Test/CompositeAnyBlade",
      conditions: [{
        type: "Test.CompositeCondition",
        description: "Any condition",
        combination: "any",
        conditions: [
          {
            type: "Terraria.GameContent.ItemDropRules.Conditions+NeverTrue",
            description: ""
          },
          {
            type: "Terraria.GameContent.ItemDropRules.Conditions+NotExpert",
            description: ""
          }
        ]
      }]
    },
    {
      source: "Test/Boss",
      sourceType: "npc",
      item: "Test/CompositeSingleBlade",
      conditions: [{
        type: "Test.CompositeCondition",
        description: "Unknown operator",
        combination: "",
        conditions: [{
          type: "Terraria.GameContent.ItemDropRules.Conditions+NotExpert",
          description: ""
        }]
      }]
    },
    {
      source: "Test/Boss",
      sourceType: "npc",
      item: "Test/EnvironmentalBlade",
      conditions: [{
        type: "Test.EnvironmentCondition",
        description: "",
        facts: [{ kind: "environment", item: "Desert" }]
      }]
    },
    {
      source: "Test/Boss",
      sourceType: "npc",
      item: "Test/FirstPlanteraBlade",
      conditions: [{
        type: "Terraria.GameContent.ItemDropRules.Conditions+FirstTimeKillingPlantera",
        description: null
      }]
    },
    {
      source: "Terraria/GlobalNPCDrops",
      sourceType: "global",
      item: "Test/GlobalBlade",
      conditions: [{ type: "Test.Condition", description: "After Boss" }]
    },
    {
      source: "Terraria/GlobalNPCDrops",
      sourceType: "global",
      item: "Test/StructuredProgressionBlade",
      conditions: [{
        type: "ProgressionJournal.AfterProgression",
        description: "Available after: Plantera"
      }]
    },
    {
      source: "Terraria/GlobalNPCDrops",
      sourceType: "global",
      item: "Test/BloodMoonBlade",
      conditions: [{
        type: "Terraria.GameContent.ItemDropRules.Conditions+IsBloodMoonAndNotFromStatue",
        description: "This text is not used for progression"
      }]
    },
    { source: "Test/EventEnemy", sourceType: "npc", item: "Test/EventMaterial", conditions: [] },
    {
      source: "Test/Boss",
      sourceType: "npc",
      item: "Test/ScriptedReward",
      conditions: [{
        type: "ProgressionJournal.ScriptedItemGrant",
        description: "Granted after consuming an item",
        facts: [{ kind: "item-owned", item: "Test/ObservedAmmoWeapon" }]
      }]
    },
    { source: "Test/Boss", sourceType: "npc", item: "Test/HybridDefaultWeapon", conditions: [] }
  ],
  shops: [
    {
      npc: "Test/Merchant",
      item: "Test/ShopBlade",
      observed: true,
      earliestStageIndex: 1,
      earliestStageName: "Boss",
      conditions: [{
        type: "ProgressionJournal.AfterProgression",
        description: "Available after: Plantera"
      }]
    },
    {
      npc: "Test/Merchant",
      item: "Test/CurrencyShopBlade",
      observed: false,
      earliestStageIndex: -1,
      earliestStageName: null,
      conditions: [{
        type: "ProgressionJournal.CustomCurrency",
        description: "Purchased with custom currency"
      }]
    },
    {
      npc: "Test/Merchant",
      item: "Test/CurrencyGatedShopBlade",
      observed: false,
      earliestStageIndex: -1,
      earliestStageName: null,
      conditions: [],
      currencyItems: ["Test/ShopCurrency"]
    },
    {
      npc: "Test/Merchant",
      item: "Test/ObservedTypedShopBlade",
      observed: true,
      earliestStageIndex: 1,
      earliestStageName: "Boss",
      conditions: [{
        type: "Test.Conditions+DownedPlantera",
        description: "This display text is not used for progression"
      }]
    },
    {
      npc: "Test/Merchant",
      item: "Test/ObservedManualShopBlade",
      observed: true,
      earliestStageIndex: 1,
      earliestStageName: "Boss",
      conditions: [{
        type: "Terraria.Condition",
        description: "After observed manual gate"
      }]
    },
    {
      npc: "Test/Merchant",
      item: "Test/ObservedAmmo",
      observed: true,
      earliestStageIndex: 1,
      earliestStageName: "Boss",
      conditions: [{
        type: "Terraria.Condition",
        description: "Opaque inventory condition",
        key: "Conditions.PlayerCarriesItem",
        facts: [{ kind: "item-owned", item: "Test/ObservedAmmoWeapon" }]
      }]
    },
    {
      npc: "Test/Merchant",
      item: "Test/KeyedEyeBlade",
      observed: false,
      earliestStageIndex: -1,
      earliestStageName: null,
      conditions: [{
        type: "Terraria.Condition",
        description: "This display text is not used for progression",
        key: "Conditions.DownedEyeOfCthulhu"
      }]
    },
    {
      npc: "Test/Merchant",
      item: "Test/UnknownShopBlade",
      observed: false,
      earliestStageIndex: -1,
      earliestStageName: null,
      conditions: [{ type: "Test.UnknownCondition", description: "After unknown event" }]
    },
    {
      npc: "Test/ManualMerchant",
      item: "Test/ManualShopBlade",
      observed: true,
      earliestStageIndex: 1,
      earliestStageName: "Boss",
      conditions: []
    }
  ],
  fishing: [{
    targetType: "item",
    target: "Test/Potion",
    earliestStageIndex: 1,
    earliestStageName: "Boss",
    conditions: ["Liquid: Honey"]
  }],
  vanillaItemClassifications: [
    ...equivalentArmorVariantGroups.flatMap(group => group.map(item => ({
      item,
      category: "Armor",
      classes: ["melee"]
    }))),
    {
      item: "Terraria/ZeroDamageGun",
      category: "Weapon",
      classes: ["melee"]
    },
    {
      item: "Terraria/VanillaSummonerAccessory",
      category: "Accessory",
      classes: ["magic"]
    },
    {
      item: "Terraria/VanillaMagicHelmet",
      category: "Armor",
      classes: ["magic"]
    },
    {
      item: "Terraria/VanillaMeleeHelmet",
      category: "Armor",
      classes: ["melee"]
    },
    {
      item: "Terraria/VanillaRuntimeMagicHelmet",
      category: "Armor",
      classes: ["melee"]
    },
    {
      item: "Terraria/OrichalcumMask",
      category: "Armor",
      classes: ["melee", "summoner"]
    },
    {
      item: "Terraria/WhiteString",
      category: "Accessory",
      classes: ["melee"]
    },
    {
      item: "Terraria/BrownString",
      category: "Accessory",
      classes: ["melee"]
    },
    {
      item: "Terraria/BlackString",
      category: "Accessory",
      classes: ["melee"]
    }
  ],
  vanillaBuffClassifications: [
    {
      item: "Terraria/HeartLantern",
      category: "Passive",
      classes: ["melee", "ranged", "magic", "summoner"],
      isClassSpecific: false
    },
    {
      item: "Terraria/DemonHeart",
      category: "Eternal",
      classes: ["melee", "ranged", "magic", "summoner"],
      isClassSpecific: false
    },
    {
      item: "Terraria/AegisCrystal",
      category: "Eternal",
      classes: ["melee", "ranged", "magic", "summoner"],
      isClassSpecific: false
    }
  ]
};
const manifest = {
  id: "test",
  name: { "en-US": "Test", "ru-RU": "Тест" },
  requiredMods: [{ name: "Test", version: "" }],
  modifiedVanillaItems: ["Terraria/ModifiedSword"],
  initialItems: [
    "Test/CollisionSource",
    "Test/PowderInput",
    "Test/BagInput",
    "Terraria/ZeroDamageGun",
    "Terraria/WorldGlobe",
    "Terraria/VanillaOverriddenHelmet"
  ],
  initialVisibleItems: [
    "Terraria/ZeroDamageGun",
    "Terraria/WorldGlobe",
    "Terraria/VanillaOverriddenHelmet"
  ],
  wikiSource: { name: "Test Wiki", url: "https://example.invalid" },
  wikiStageMap: {
    guide: { stageId: "boss", target: { "en-US": "Boss", "ru-RU": "Босс" } },
    earlyGuide: { stageId: "start", target: { "en-US": "Boss", "ru-RU": "Босс" } }
  },
  classes: [
    { id: "melee", name: { "en-US": "Melee", "ru-RU": "Воин" }, damageClassNames: ["Melee"] },
    { id: "magic", name: { "en-US": "Magic", "ru-RU": "Маг" }, damageClassNames: ["Magic"] },
    { id: "summoner", name: { "en-US": "Summoner", "ru-RU": "Призыватель" }, damageClassNames: ["Summon"] }
  ],
  events: [
    {
      id: "test-event",
      stageId: "boss",
      eventCategory: "GoblinArmy",
      customEventName: "Test Event",
      eventIcon: "Test/Bestiary/EventIcon",
      enemies: ["Test/EventEnemy"]
    },
    {
      id: "blood-moon",
      stageId: "boss",
      eventCategory: "BloodMoon"
    },
    {
      id: "late-event",
      stageId: "late",
      eventCategory: "SolarEclipse"
    }
  ],
  stages: [
    {
      id: "start",
      name: { "en-US": "Start", "ru-RU": "Начало" },
      iconMod: "Test",
      iconItem: "BossMask"
    },
    {
      id: "boss",
      name: { "en-US": "Boss", "ru-RU": "Босс" },
      dropSources: ["Test/Boss", "Test/CollisionSource"],
      shops: ["Test/Merchant"],
      unlock: { type: "vanilla-flag", key: "downedBoss1" }
    },
    { id: "empty", name: { "en-US": "Empty", "ru-RU": "Пусто" } },
    {
      id: "late",
      name: { "en-US": "Late", "ru-RU": "Поздно" },
      dropSources: ["Test/LateBoss"],
      materials: ["Test/ObservedAmmoMaterial"]
    },
    {
      id: "plantera",
      name: { "en-US": "Plantera", "ru-RU": "Плантера" },
      unlock: { type: "vanilla-flag", key: "downedPlantBoss" }
    }
  ],
  conditionUnlocks: [
    {
      stageId: "start",
      sources: ["drop"],
      sourceIds: ["Test/BossBag"],
      conditionTypes: ["Test.Lambda"]
    },
    {
      stageId: "boss",
      sources: ["shop", "drop"],
      conditionDescriptions: ["After Boss"]
    }
  ]
};

const wikiProfile = {
  requiredMods: [{ name: "Test", version: "1.2" }],
  entries: [
    {
      classes: ["melee"],
      itemGroups: [[{
        mod: "Terraria",
        item: "OutdatedWikiSword",
        displayName: "Localized Wiki Sword"
      }]],
      evaluations: [{ stageId: "guide" }]
    },
    {
      classes: ["melee"],
      itemGroups: [[{ mod: "Test", item: "EarlyWikiSword" }]],
      evaluations: [{ stageId: "earlyGuide" }]
    },
    {
      classes: ["melee"],
      itemGroups: [[{ mod: "Test", item: "EarlyWikiSword" }]],
      evaluations: [{ stageId: "earlyGuide" }]
    },
    {
      category: "Weapon",
      classes: ["melee"],
      itemGroups: [[{ mod: "Test", item: "OldBlade", displayName: "Renamed Blade" }]],
      evaluations: [{ stageId: "guide" }]
    },
    {
      category: "Armor",
      classes: ["melee"],
      itemGroups: [[{ mod: "Test", item: "Examplearmor", displayName: "Example armor" }]],
      evaluations: [{ stageId: "guide" }]
    },
    {
      category: "Support",
      classes: ["melee"],
      itemGroups: [[{ mod: "Test", item: "SupportTool", displayName: "Support Tool" }]],
      evaluations: [{ stageId: "guide" }]
    },
    {
      category: "Buff",
      classes: ["melee"],
      itemGroups: [[{ mod: "Test", item: "BuffStation" }]],
      evaluations: [{ stageId: "earlyGuide" }]
    },
    {
      category: "Buff",
      classes: ["melee"],
      itemGroups: [[{ mod: "Terraria", item: "HeartLantern" }]],
      evaluations: [{ stageId: "earlyGuide" }]
    },
    {
      category: "Weapon",
      classes: ["magic"],
      itemGroups: [[{ mod: "Test", item: "Chime", displayName: "Chime" }]],
      evaluations: [{ stageId: "earlyGuide" }]
    },
    {
      category: "Armor",
      classes: ["melee"],
      itemGroups: [[{ mod: "Test", item: "Twinarmor", displayName: "Twin armor" }]],
      evaluations: [{ stageId: "earlyGuide" }]
    },
    {
      category: "Weapon",
      classes: ["melee"],
      itemGroups: [[{ mod: "Test", item: "LateDrop", displayName: "Late Drop" }]],
      evaluations: [{ stageId: "earlyGuide" }]
    },
    {
      category: "Weapon",
      classes: ["melee"],
      itemGroups: [[{ mod: "Test", item: "WikiOnlyBlade", displayName: "Wiki Only Blade" }]],
      evaluations: [{ stageId: "earlyGuide" }]
    },
    {
      category: "Weapon",
      classes: ["melee"],
      itemGroups: [[{ mod: "Test", item: "RemovedBlade", displayName: "Removed Blade" }]],
      evaluations: [{ stageId: "earlyGuide" }]
    }
  ]
};
const { profile, report, review } = generateProfile(snapshot, manifest, wikiProfile);
assert.equal(profile.stages[0].iconMod, "Test");
assert.equal(profile.stages[0].iconItem, "BossMask");
assert.equal(profile.version, 1);
assert.deepEqual(
  profile.worldGenSources.find(source => source.item.item === "Potion"),
  {
    item: { mod: "Test", item: "Potion", displayName: "Test/Potion" },
    sourceName: "Exact Magic Plant",
    sourceReference: "Test/MagicPlant",
    sourceItem: null,
    dropRate: 1,
    stackMin: 1,
    stackMax: 1,
    showDropRate: false,
    conditions: [
      {
        key: "Mods.ProgressionJournal.UI.FishingWorldHardmode",
        fallback: "Вырастает после перехода в сложный режим"
      },
      {
        key: "Mods.ProgressionJournal.UI.SelectedItemBelowSurfaceCondition",
        fallback: "Below the surface"
      },
      {
        key: "Mods.ProgressionJournal.Tests.ParameterizedCondition",
        args: ["underground"],
        fallback: "Found underground"
      },
      {
        key: "Mods.ProgressionJournal.Tests.ParameterizedCondition",
        args: ["surface"],
        fallback: "Found on the surface"
      },
      {
        key: "Mods.ProgressionJournal.Tests.ParameterizedCondition",
        args: [
          {
            key: "Mods.ProgressionJournal.Tests.ForestTreeType"
          }
        ],
        fallback: "Found in forest"
      }
    ]
  });
const potionConditions = profile.worldGenSources.find(source =>
  source.item.item === "Potion").conditions;
assert.equal(
  potionConditions.filter(condition =>
    condition.key === "Mods.ProgressionJournal.UI.FishingWorldHardmode").length,
  1,
  "The same localized condition must remain unique when snapshot descriptions differ by language");
assert.equal(
  potionConditions.find(condition =>
    condition.key === "Mods.ProgressionJournal.Tests.ParameterizedCondition"
      && condition.args?.[0] === "underground")?.fallback,
  "Found underground",
  "Parameterized conditions must retain their description as a fallback");
const russianSnapshot = structuredClone(snapshot);
const russianPotionDrop = russianSnapshot.drops.find(drop =>
  drop.item === "Test/Potion" && drop.sourceType === "world");
russianPotionDrop.conditions = russianPotionDrop.conditions.map(condition => ({
  ...condition,
  description: condition.type === "Mods.ProgressionJournal.UI.FishingWorldHardmode"
    ? "Растёт после перехода в сложный режим"
    : condition.type === "Mods.ProgressionJournal.Tests.ParameterizedCondition"
      && condition.args?.[0] === "underground"
      ? "Найдено под землёй"
      : condition.description
}));
const russianGeneratedConditions = generateProfile(russianSnapshot, manifest, wikiProfile)
  .profile.worldGenSources.find(source => source.item.item === "Potion").conditions;
assert.deepEqual(
  russianGeneratedConditions.map(condition =>
    condition.key ? `${condition.key}:${JSON.stringify(condition.args ?? [])}` : condition),
  potionConditions.map(condition =>
    condition.key ? `${condition.key}:${JSON.stringify(condition.args ?? [])}` : condition),
  "Changing localized descriptions must not change condition identities or create duplicates");
assert.equal(
  russianGeneratedConditions.find(condition =>
    condition.key === "Mods.ProgressionJournal.UI.FishingWorldHardmode")?.fallback,
  "Растёт после перехода в сложный режим");
assert.equal(
  russianGeneratedConditions.find(condition =>
    condition.key === "Mods.ProgressionJournal.Tests.ParameterizedCondition"
      && condition.args?.[0] === "underground")?.fallback,
  "Найдено под землёй");
const crimsonRodSnapshot = structuredClone(snapshot);
crimsonRodSnapshot.items.push(item("Terraria/CrimsonRod", {
  damageClass: "Magic",
  damage: 12
}));
crimsonRodSnapshot.drops.push({
  source: "Terraria/CrimsonHeart",
  sourceType: "world",
  sourceDisplayName: "Crimson Heart",
  item: "Terraria/CrimsonRod",
  rate: 1,
  stackMin: 1,
  stackMax: 1,
  hideDropRate: true,
  conditions: [
    {
      type: "Mods.ProgressionJournal.UI.VanillaCrimsonHeartLocationCondition",
      description: "Generated in the underground chasms of the Crimson"
    },
    {
      type: "Mods.ProgressionJournal.UI.VanillaCrimsonHeartLocationCondition",
      description: "Генерируется в подземных провалах Багрянца"
    }
  ]
});
const crimsonRodSources = generateProfile(crimsonRodSnapshot, manifest, wikiProfile)
  .profile.worldGenSources.filter(source => source.item.item === "CrimsonRod");
assert.equal(crimsonRodSources.length, 1, "Crimson Rod must have one merged Crimson Heart source");
assert.equal(
  crimsonRodSources[0].sourceReference,
  "Terraria/CrimsonHeart",
  "Crimson Rod must be tested against the Crimson Heart source");
assert.deepEqual(
  crimsonRodSources[0].conditions,
  [{
    key: "Mods.ProgressionJournal.UI.VanillaCrimsonHeartLocationCondition",
    fallback: "Генерируется в подземных провалах Багрянца"
  }],
  "Crimson Rod must deduplicate the English and Russian descriptions by condition key");
const englishCrimsonRodSnapshot = structuredClone(crimsonRodSnapshot);
const englishCrimsonRodDrop = englishCrimsonRodSnapshot.drops.find(drop =>
  drop.item === "Terraria/CrimsonRod");
englishCrimsonRodDrop.conditions = englishCrimsonRodDrop.conditions.map(condition => ({
  ...condition,
  description: "Generated in the underground chasms of the Crimson"
}));
const englishCrimsonRodConditions = generateProfile(
  englishCrimsonRodSnapshot,
  manifest,
  wikiProfile).profile.worldGenSources
  .find(source => source.item.item === "CrimsonRod").conditions;
assert.deepEqual(
  englishCrimsonRodConditions,
  [{
    key: "Mods.ProgressionJournal.UI.VanillaCrimsonHeartLocationCondition",
    fallback: "Generated in the underground chasms of the Crimson"
  }],
  "Crimson Rod's deduplicated condition must retain the English fallback");
const russianCrimsonRodSnapshot = structuredClone(crimsonRodSnapshot);
const russianCrimsonRodDrop = russianCrimsonRodSnapshot.drops.find(drop =>
  drop.item === "Terraria/CrimsonRod");
russianCrimsonRodDrop.conditions = russianCrimsonRodDrop.conditions.map(condition => ({
  ...condition,
  description: "Генерируется в подземных провалах Багрянца"
}));
const russianCrimsonRodConditions = generateProfile(
  russianCrimsonRodSnapshot,
  manifest,
  wikiProfile).profile.worldGenSources
  .find(source => source.item.item === "CrimsonRod").conditions;
assert.deepEqual(
  russianCrimsonRodConditions,
  [{
    key: "Mods.ProgressionJournal.UI.VanillaCrimsonHeartLocationCondition",
    fallback: "Генерируется в подземных провалах Багрянца"
  }],
  "Crimson Rod's deduplicated condition must retain the Russian fallback");
assert.equal(
  profile.worldGenSources.find(source => source.item.item === "SupportTool")?.sourceName,
  "Tool Rock");
assert(!profile.worldGenSources.some(source => source.sourceName === "Magic Plant"));
assert.equal(
  profile.worldGenSources.find(source => source.item.item === "BagBlade")?.sourceName,
  "Generated Chest");
assert(profile.entries.some(entry => entry.itemGroups[0][0].item === "Sword"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ForgeSword"
  && entry.evaluations[0].stageId === "boss"));
assert(!profile.entries.some(entry => entry.itemGroups[0][0].item === "SeedSword"));
assert(!profile.entries.some(entry => entry.itemGroups[0][0].item === "VanityAccessory"));
assert(!profile.entries.some(entry => entry.itemGroups[0][0].item === "NamespaceVanity"));
assert(!profile.entries.some(entry => entry.itemGroups[0][0].item === "CycleA"));
assert(profile.combatBuffs.some(entry => entry.itemGroups[0][0].item === "Potion"));
for (const [itemName, category, via] of [
  ["HeartLantern", "Passive", "recipe:Test/CollisionSource"],
  ["DemonHeart", "Eternal", "recipe:Test/CollisionSource"],
  ["AegisCrystal", "Eternal", "shimmer:Terraria/WorldGlobe"],
  ["ShimmerBooster", "Eternal", "shimmer:Test/CollisionSource"]
]) {
  const buff = profile.combatBuffs.find(entry => entry.itemGroups[0][0].item === itemName);
  assert.equal(buff?.category, category, `${itemName} must be classified as ${category}`);
  const mod = itemName === "ShimmerBooster" ? "Test" : "Terraria";
  assert.equal(report.paths[`${mod}/${itemName}`]?.via, via);
}
assert.deepEqual(
  profile.combatBuffs.find(entry => entry.itemGroups[0][0].item === "HeartLantern")?.classes,
  ["melee", "magic", "summoner"],
  "Wiki recommendations must not narrow authoritative vanilla buff classes");
assert(!report.unresolvedConditions.some(entry => entry.item === "Terraria/DemonHeart"));
assert(!profile.combatBuffs.some(entry => ["PurificationPowder", "ShimmerGrabBag"]
  .includes(entry.itemGroups[0][0].item)));
assert.deepEqual(
  profile.combatBuffs.find(entry => entry.itemGroups[0][0].item === "Potion")?.fishingSources,
  [{ conditions: ["Liquid: Honey"] }]);
assert(!profile.combatBuffs.some(entry =>
  entry.itemGroups[0][0].item === "BuffStation"));
assert(report.wikiMissingItems.some(entry =>
  entry.id === "Test/BuffStation"
  && entry.reason === "recommendation has no proven availability"));
assert(!profile.combatBuffs.some(entry => entry.itemGroups[0][0].item === "Forge"));
assert.equal(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "EventGun")?.eventCategory,
  null);
assert.equal(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "EventGun")?.eventIcon,
  "");
assert.equal(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "EventGun")?.customEventName,
  "");
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "FilteredSword"
  && entry.evaluations[0].stageId === "boss"));
assert(profile.entries.some(entry => entry.itemGroups[0][0].item === "ModifiedSword"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "WikiSword"
  && entry.wiki.length === 1));
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "EarlyWikiSword")?.evaluations,
  [{ stageId: "boss", tier: "FromGuide", scope: "StageOnly" }]);
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "EarlyWikiSword")?.wiki
    .map(value => value.stageId),
  []);
assert.equal(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "EarlyWikiSword")?.wiki.length,
  0);
assert(!profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "WikiOnlyBlade"));
assert(report.wikiMissingItems.some(entry =>
  entry.id === "Test/WikiOnlyBlade"
  && entry.reason === "recommendation has no proven availability"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "RenamedBlade"
  && entry.wiki.length === 1));
for (const itemName of ["ExampleHelmet", "ExampleBreastplate", "ExampleGreaves"]) {
  assert(profile.entries.some(entry =>
    entry.itemGroups[0][0].item === itemName
    && entry.wiki.length === 1
    && entry.classes.length === 1
    && entry.classes[0] === "melee"));
}
assert(!profile.entries.some(entry => entry.itemGroups[0][0].item === "ExamplePartyHat"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "SupportTool"
  && entry.category === "Support"
  && entry.isSupportWeapon));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ShopBlade"
  && entry.evaluations[0].stageId === "plantera"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "GlobalBlade"
  && entry.evaluations[0].stageId === "boss"));
assert.equal(report.paths["Test/GlobalBlade"].via, "global:Terraria/GlobalNPCDrops");
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "StructuredProgressionBlade"
  && entry.evaluations[0].stageId === "plantera"));
assert.equal(report.paths["Test/StructuredProgressionBlade"].via,
  "global:Terraria/GlobalNPCDrops");
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "BloodMoonBlade"
  && entry.evaluations[0].stageId === "boss"));
assert.equal(report.paths["Test/ShopBlade"].via, "shop:Test/Merchant");
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ObservedTypedShopBlade"
  && entry.evaluations[0].stageId === "plantera"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ObservedManualShopBlade"
  && entry.evaluations[0].stageId === "boss"));
assert.equal(report.paths["Test/ObservedAmmoWeapon"]?.stage, "late");
assert.equal(report.paths["Test/ObservedAmmo"]?.stage, "late");
assert.equal(report.paths["Test/ScriptedReward"]?.stage, "late");
assert.equal(report.paths["Test/WorldHerb"]?.stage, "boss");
assert.equal(report.paths["Test/WorldHerbPotion"]?.stage, "boss");
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "HybridDefaultWeapon")?.classes,
  ["melee", "magic"]);
assert.equal(report.paths["Test/ObservedAmmo"]?.evidence?.kind, "observed-shop");
assert.deepEqual(
  report.paths["Test/ObservedAmmo"]?.evidence?.conditions[0]?.facts,
  [{ kind: "item-owned", item: "Test/ObservedAmmoWeapon" }]);
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ClassTool"
  && entry.category === "Support"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ZeroDamageSummonStaff"
  && entry.category === "Weapon"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ZeroDamageGun"
  && entry.category === "Weapon"));
assert(!profile.entries.some(entry => entry.itemGroups[0][0].item === "WorldGlobe"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "BagBlade"
  && entry.evaluations[0].stageId === "boss"));
assert.equal(report.paths["Test/BagBlade"].via, "container:Test/BossBag");
const gatedBag = structuredClone(snapshot);
gatedBag.drops.find(drop => drop.item === "Test/ConditionalBagBlade")
  .conditions[0].key = "ProgressionJournal.Stage.late";
const gatedPaths = generateProfile(gatedBag, manifest, wikiProfile).report.paths;
assert.equal(gatedPaths["Test/ConditionalBagBlade"].stage, "late",
  "A direct progression flag must override the broad rule for anonymous bag conditions");
assert.equal(gatedPaths["Test/BagBlade"].stage, "boss",
  "A conditional reward must not delay the rest of the bag");
const failedBranch = gatedBag.drops.find(drop => drop.item === "Test/ConditionalBagBlade");
failedBranch.conditions = [{
  type: "ProgressionJournal.BeforeStage",
  key: "ProgressionJournal.BeforeStage.late"
}];
const beforeGate = generateProfile(gatedBag, manifest, wikiProfile);
assert(!beforeGate.review.issues.some(issue =>
  issue.conditions?.some(condition => condition.type === "ProgressionJournal.BeforeStage")));
assert.equal(beforeGate.report.paths["Test/ConditionalBagBlade"].stage,
  "boss", "An earlier failed-condition reward must not require the later flag");
failedBranch.conditions[0].key = "ProgressionJournal.BeforeStage.boss";
assert(!generateProfile(gatedBag, manifest, wikiProfile).report.paths["Test/ConditionalBagBlade"],
  "The failure branch is unavailable if the source first opens at the cutoff");
failedBranch.conditions[0].key = "ProgressionJournal.BeforeStage.unknown";
assert(generateProfile(gatedBag, manifest, wikiProfile).review.issues.some(issue =>
  issue.conditions?.some(condition => condition.type === "ProgressionJournal.BeforeStage")),
"An unknown cutoff must remain unresolved");
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "CandyCaneSword"
  && entry.evaluations[0].stageId === "start"));
assert.equal(report.paths["Terraria/CandyCaneSword"].via, "container:Terraria/Present");
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ConditionalBagBlade"
  && entry.evaluations[0].stageId === "boss"));
assert(!profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ZeroRateBlade"));
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "LateDrop")?.evaluations,
  [{ stageId: "late", tier: "FromGuide", scope: "StageOnly" }]);
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "CompositeAllBlade")?.evaluations,
  [{ stageId: "late", tier: "FromGuide", scope: "StageOnly" }]);
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "CompositeAnyBlade")?.evaluations,
  [{ stageId: "boss", tier: "FromGuide", scope: "StageOnly" }]);
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "CompositeSingleBlade")?.evaluations,
  [{ stageId: "boss", tier: "FromGuide", scope: "StageOnly" }]);
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "EnvironmentalBlade")?.evaluations,
  [{ stageId: "boss", tier: "FromGuide", scope: "StageOnly" }]);
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "LateDrop")?.wiki
    .map(value => value.stageId),
  []);
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "MeleeAccessory")?.classes,
  ["melee"]);
assert.equal(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "MeleeAccessory")?.category,
  "Accessory");
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "UniversalAccessory")?.classes,
  ["melee", "magic", "summoner"]);
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "MixedAccessory")?.classes,
  ["melee", "magic"]);
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "GenericMeleeAccessory")?.classes,
  ["melee", "magic", "summoner"]);
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "UtilityAccessory")?.classes,
  ["melee", "magic", "summoner"]);
assert.deepEqual(
  profile.entries.find(entry => entry.itemGroups[0][0].item === "StartingBlade")?.evaluations,
  [{ stageId: "start", tier: "FromGuide", scope: "StageOnly" }]);
assert.equal(report.paths["Test/StartingBlade"].via, "starting-item");
assert(!report.profileItemSourceGaps.some(entry => entry.item === "Test/StartingBlade"));
const startingSource = profile.worldGenSources.find(source => source.item.item === "StartingBlade");
assert.equal(startingSource?.sourceName.key, "Mods.ProgressionJournal.UI.StartingInventorySource");
assert.equal(startingSource?.showDropRate, false);
assert.deepEqual(
  profile.entries.find(entry =>
    entry.itemGroups[0][0].item === "VanillaSummonerAccessory")?.classes,
  ["magic"]);
assert.deepEqual(
  profile.entries.find(entry =>
    entry.itemGroups[0][0].item === "VanillaMagicHelmet")?.classes,
  ["magic"]);
assert.deepEqual(
  profile.entries.find(entry =>
    entry.itemGroups[0][0].item === "VanillaMeleeHelmet")?.classes,
  ["melee"]);
assert.deepEqual(
  profile.entries.find(entry =>
    entry.itemGroups[0][0].item === "VanillaRuntimeMagicHelmet")?.classes,
  ["magic"]);
assert.deepEqual(
  profile.entries.find(entry =>
    entry.itemGroups[0][0].item === "OrichalcumMask")?.classes,
  ["melee", "summoner"]);
assert.deepEqual(
  profile.entries.find(entry =>
    entry.itemGroups[0][0].item === "GenericMagicHelmet")?.classes,
  ["magic"]);
assert(!profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "VanillaUtilityAccessory"));
const stringEntry = profile.entries.find(entry =>
  entry.itemGroups[0].some(reference => reference.item === "WhiteString"));
assert.deepEqual(stringEntry?.evaluations, [{ stageId: "start", tier: "FromGuide", scope: "StageOnly" }]);
assert.deepEqual(
  stringEntry?.itemGroups[0].map(reference => reference.item),
  ["WhiteString", "BrownString", "BlackString"]);
assert.equal(
  profile.entries.filter(entry =>
    entry.itemGroups[0].some(reference =>
      ["WhiteString", "BrownString", "BlackString"].includes(reference.item))).length,
  1);
for (const group of equivalentVariantGroups) {
  const entry = profile.entries.find(candidate =>
    candidate.itemGroups[0].some(reference =>
      `${reference.mod}/${reference.item}` === group[0]));
  assert.deepEqual(
    entry?.itemGroups[0].map(reference => `${reference.mod}/${reference.item}`),
    group);
  assert.equal(
    profile.entries.filter(candidate => candidate.itemGroups[0].some(reference =>
      group.includes(`${reference.mod}/${reference.item}`))).length,
    1);
}
const equivalentVariantIds = equivalentVariantGroups.flat();
assert.deepEqual(
  profile.entries
    .flatMap(entry => entry.itemGroups.flat())
    .map(reference => `${reference.mod}/${reference.item}`)
    .filter(id => equivalentVariantIds.includes(id))
    .sort(),
  [...equivalentVariantIds].sort());
assert(report.wikiResolvedItems.some(entry =>
  entry.from === "Test/OldBlade"
  && entry.to.includes("Test/RenamedBlade")));
assert(report.wikiResolvedItems.some(entry =>
  entry.from === "Test/Examplearmor"
  && entry.method === "armor-set"));
assert(report.wikiResolvedItems.some(entry =>
  entry.from === "Test/Chime"
  && entry.method === "variant-family"
  && entry.to.length === 2));
assert(report.wikiResolvedItems.some(entry =>
  entry.from === "Test/Twinarmor"
  && entry.method === "parallel-armor-sets"
  && entry.to.length === 6));
assert(!profile.entries.some(entry => entry.itemGroups[0][0].mod === "Other"));
assert(!profile.entries.some(entry => entry.itemGroups[0][0].item === "ForeignRecipeSword"));
assert(!report.excludedItems.some(entry =>
  entry.id === "Terraria/FilteredSword"));
assert(report.emptyStages.includes("empty"));
assert(!profile.entries.some(entry => entry.itemGroups[0][0].item === "UnknownShopBlade"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "KeyedEyeBlade"
  && entry.evaluations[0].stageId === "boss"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "CurrencyShopBlade"
  && entry.evaluations[0].stageId === "boss"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "CurrencyGatedShopBlade"
  && entry.evaluations[0].stageId === "late"));
assert.equal(report.paths["Test/ShopCurrency"]?.via, "global:Terraria/GlobalNPCDrops");
assert.deepEqual(
  report.paths["Test/CurrencyGatedShopBlade"]?.evidence?.currencyItems,
  ["Test/ShopCurrency"]);
assert(!review.issues.some(issue =>
  issue.kind === "unresolved-condition"
  && issue.affected.some(value => value.item === "Test/CurrencyShopBlade")));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "NeutralRecipeBlade"
  && entry.evaluations[0].stageId === "start"));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "FirstPlanteraBlade"
  && entry.evaluations[0].stageId === "plantera"));
assert(!review.issues.some(issue =>
  issue.kind === "unresolved-condition"
  && issue.affected.some(value => value.item === "Test/FirstPlanteraBlade")));
assert(review.issues.some(issue =>
  issue.kind === "unresolved-condition"
  && issue.affected.some(value => value.item === "Test/UnknownShopBlade")));
assert(review.issues.some(issue =>
  issue.kind === "unassigned-combat-item"
  && issue.item === "Test/UnknownShopBlade"));
assert(review.issues.some(issue =>
  issue.kind === "unassigned-combat-item"
  && issue.item === "Test/CycleA"));
assert(review.issues.some(issue =>
  issue.kind === "unassigned-combat-item"
  && issue.item === "Test/OrphanPotion"));
assert(review.issues.some(issue =>
  issue.kind === "unresolved-condition"
  && issue.affected.some(value => value.item === "Terraria/UnknownVanillaSword")));
assert(review.issues.some(issue =>
  issue.kind === "unassigned-combat-item"
  && issue.item === "Terraria/UnknownVanillaSword"));
assert(report.unassignedVanillaNpcSources.some(record =>
  record.source === "Terraria/UnknownEnemy"
  && record.items.includes("Terraria/UnknownSourceSword")));
assert(profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "CollisionBlade"
  && entry.evaluations[0].stageId === "boss"));

const neutralBossDropConditionSnapshot = structuredClone(snapshot);
neutralBossDropConditionSnapshot.items.push(
  item("Test/ModeBossBag"),
  item("Test/ModeBagBlade", { damageClass: "Melee", damage: 31 }),
  item("Test/RandomChanceBlade", { damageClass: "Melee", damage: 32 }),
  item("Test/EncounterPhaseBlade", { damageClass: "Magic", damage: 33 }),
  item("Test/NoStatueBlade", { damageClass: "Melee", damage: 34 }),
  item("Test/BiomeDropBlade", { damageClass: "Magic", damage: 35 }));
neutralBossDropConditionSnapshot.drops.push(
  {
    source: "Test/Boss",
    sourceType: "npc",
    item: "Test/ModeBossBag",
    conditions: [{ type: "Example.DropRules+DropExpert", description: null }]
  },
  {
    source: "Test/ModeBossBag",
    sourceType: "container",
    item: "Test/ModeBagBlade",
    conditions: []
  },
  {
    source: "Test/Boss",
    sourceType: "npc",
    item: "Test/RandomChanceBlade",
    conditions: [{ type: "Example.DropRules+RandomReward", description: "Drop chance 1/3" }]
  },
  {
    source: "Test/Boss",
    sourceType: "npc",
    item: "Test/EncounterPhaseBlade",
    conditions: [{ type: "Example.DropRules+DropTheEyeDeath", description: "if The Eye was defeated first" }]
  },
  {
    source: "Test/Boss",
    sourceType: "npc",
    item: "Test/NoStatueBlade",
    conditions: [{ type: "Example.DropRules+NPCSpawnedFromStatue", description: null }]
  },
  {
    source: "Test/Boss",
    sourceType: "npc",
    item: "Test/BiomeDropBlade",
    conditions: [{
      type: "Example.DropRules+MultipleConditions",
      description: "Mods.Example.BiomeName.InVoid"
    }]
  });
const neutralBossDropConditionResult = generateProfile(
  neutralBossDropConditionSnapshot,
  manifest);
for (const itemId of [
  "ModeBagBlade",
  "RandomChanceBlade",
  "EncounterPhaseBlade",
  "NoStatueBlade",
  "BiomeDropBlade"
]) {
  assert(neutralBossDropConditionResult.profile.entries.some(entry =>
    entry.itemGroups[0][0].item === itemId
    && entry.evaluations[0].stageId === "boss"),
  `${itemId} must inherit the boss stage through a progression-neutral drop condition`);
  assert(!neutralBossDropConditionResult.review.issues.some(issue =>
    issue.kind === "unresolved-condition"
    && issue.affected.some(value => value.item === `Test/${itemId}`)));
}

const placedTileSourceSnapshot = structuredClone(snapshot);
placedTileSourceSnapshot.items.push(
  item("Test/PlacedDropSource", { createTile: 8001, placedTile: "Test/PlacedDropTile" }),
  item("Test/OtherStyle", { createTile: 8001, placedTile: "Test/PlacedDropTile" }),
  item("Test/PlacedDropWeapon", { damageClass: "Ranged", damage: 12, shoot: 8002 }));
placedTileSourceSnapshot.recipes.push({
  result: "Test/PlacedDropSource",
  ingredients: [{ item: "Test/CollisionSource", stack: 1 }],
  stations: [],
  conditions: []
});
placedTileSourceSnapshot.drops.push({
  source: "Test/PlacedDropTile",
  sourceType: "tile",
  item: "Test/PlacedDropWeapon",
  conditions: []
});
placedTileSourceSnapshot.drops.push({
  source: "Test/PlacedDropTile",
  sourceType: "tile",
  item: "Test/OtherStyle",
  conditions: []
});
const placedTileSourceResult = generateProfile(
  placedTileSourceSnapshot,
  manifest,
  wikiProfile);
assert.equal(
  placedTileSourceResult.report.paths["Test/PlacedDropWeapon"]?.stage,
  "start",
  "A placed item must make its tile available as an automatic drop source");
assert.equal(
  placedTileSourceResult.report.paths["Test/PlacedDropWeapon"]?.via,
  "tile:Test/PlacedDropTile");
assert.equal(placedTileSourceResult.report.paths["Test/OtherStyle"], undefined,
  "Placing one tile style cannot unlock a different style");
const naturalTileManifest = structuredClone(manifest);
naturalTileManifest.stages.find(stage => stage.id === "boss").dropSources.push("Test/PlacedDropTile");
const naturalTileResult = generateProfile(placedTileSourceSnapshot, naturalTileManifest, wikiProfile);
assert.equal(naturalTileResult.report.paths["Test/OtherStyle"]?.stage, "boss",
  "An independent world source can supply the other style");

const manualAssignments = {
  format: "ProgressionJournalManualAssignments",
  version: 1,
  profileId: "test",
  itemStages: {
    "Test/CycleA": "boss",
    "Test/ManualOnlyBlade": "boss",
    "Test/FlooredBlade": "late",
    "Test/WorldFlooredBlade": "late"
  },
  itemStageFloors: {
    "Test/WorldFlooredBlade": "late"
  },
  sourceStages: {
    "Test/BossBag": "start",
    "Test/ManualLateBoss": "boss",
    "Test/ManualMerchant": "boss"
  },
  stationStages: {
    "Test/ForgeTile": "late"
  },
  conditionStages: [{
    stageId: "boss",
    sources: ["shop"],
    sourceIds: ["Test/Merchant"],
    conditionTypes: ["Test.UnknownCondition"],
    conditionDescriptions: []
  }, {
    stageId: "late",
    sources: ["shop"],
    sourceIds: ["Test/Merchant"],
    conditionTypes: [],
    conditionDescriptions: ["After observed manual gate"]
  }],
  itemOverrides: {
    "Test/MixedAccessory": { classes: ["melee"] },
    "Test/RemovedBlade": { classes: ["melee"] },
    "Terraria/VanillaOverriddenHelmet": {
      category: "Armor",
      classes: ["melee", "magic", "summoner"]
    }
  },
  fishingSources: {
    "Test/MixedAccessory": [{
      conditions: [{ "en-US": "In test water", "ru-RU": "В тестовой воде" }]
    }]
  },
  ignoredItems: [],
  ignoredIssues: []
};
const manualResult = generateProfile(snapshot, manifest, wikiProfile, manualAssignments);
assert(manualResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "CycleA"
  && entry.evaluations[0].stageId === "boss"));
assert(manualResult.report.profileItemSourceGaps.some(entry =>
  entry.item === "Test/ManualOnlyBlade"
  && entry.stageId === "boss"
  && entry.assignedVia === "manifest"));
assert.equal(
  manualResult.report.profileItemSourceGapCount,
  manualResult.report.profileItemSourceGaps.length);
assert(!manualResult.report.profileItemSourceGaps.some(entry =>
  entry.item === "Test/CycleA"),
  "A profile item with a recipe must not be reported as a source gap");
const manualWorldSourceAssignments = structuredClone(manualAssignments);
manualWorldSourceAssignments.worldGenSources = [{
  item: "Test/ManualOnlyBlade",
  sourceName: "Buried Test Chest",
  sourceReference: "Test/BuriedTestChest",
  sourceItem: "",
  dropRate: 1,
  stackMin: 1,
  stackMax: 1,
  showDropRate: false,
  conditions: []
}];
const manualWorldSourceResult = generateProfile(
  snapshot,
  manifest,
  wikiProfile,
  manualWorldSourceAssignments);
assert(!manualWorldSourceResult.report.profileItemSourceGaps.some(entry =>
  entry.item === "Test/ManualOnlyBlade"));
assert(manualWorldSourceResult.profile.worldGenSources.some(source =>
  source.item.mod === "Test"
  && source.item.item === "ManualOnlyBlade"
  && source.sourceReference === "Test/BuriedTestChest"));
const knownSourceSnapshot = structuredClone(snapshot);
knownSourceSnapshot.knownSourceItems = ["Test/ManualOnlyBlade"];
const knownSourceResult = generateProfile(
  knownSourceSnapshot,
  manifest,
  wikiProfile,
  manualAssignments);
assert(!knownSourceResult.report.profileItemSourceGaps.some(entry =>
  entry.item === "Test/ManualOnlyBlade"),
  "A profile item covered by the exported runtime catalog must not be reported as a source gap");
assert(manualResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "FlooredBlade"
  && entry.evaluations[0].stageId === "boss"));
assert.equal(manualResult.report.paths["Test/FlooredBlade"].via, "npc:Test/Boss");
assert(manualResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "WorldFlooredBlade"
  && entry.evaluations[0].stageId === "late"));
assert(manualResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ForgeSword"
  && entry.evaluations[0].stageId === "boss"));
assert(manualResult.report.manualAvailabilityPriority.suppressed.itemStages.some(entry =>
  entry.value === "Test/FlooredBlade"
  && entry.manualStageId === "late"
  && entry.automaticStageId === "boss"));
assert(manualResult.report.manualAvailabilityPriority.suppressed.sourceStages.some(entry =>
  entry.value === "Test/BossBag"
  && entry.manualStageId === "start"
  && entry.automaticStageId === "boss"));
assert(manualResult.report.manualAvailabilityPriority.suppressed.stationStages.some(entry =>
  entry.value === "Test/ForgeTile"
  && entry.manualStageId === "late"
  && entry.automaticStageId === "boss"));
assert(manualResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ManualLateDrop"
  && entry.evaluations[0].stageId === "boss"));
assert(manualResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ManualShopBlade"
  && entry.evaluations[0].stageId === "boss"));
assert(manualResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ObservedManualShopBlade"
  && entry.evaluations[0].stageId === "late"));
assert(manualResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "UnknownShopBlade"
  && entry.evaluations[0].stageId === "boss"));
assert.deepEqual(
  manualResult.profile.entries.find(entry =>
    entry.itemGroups[0][0].item === "MixedAccessory")?.classes,
  ["melee"]);
assert.deepEqual(
  manualResult.profile.entries.find(entry =>
    entry.itemGroups[0][0].item === "VanillaOverriddenHelmet")?.classes,
  ["melee", "magic", "summoner"]);
assert.equal(
  manualResult.profile.entries.find(entry =>
    entry.itemGroups[0][0].item === "VanillaOverriddenHelmet")?.evaluations?.[0]?.stageId,
  "start");
assert.deepEqual(
  manualResult.profile.entries.find(entry =>
    entry.itemGroups[0][0].item === "MixedAccessory")?.fishingSources,
  [{ conditions: [{ "en-US": "In test water", "ru-RU": "В тестовой воде" }] }]);
assert(!manualResult.review.issues.some(issue =>
  issue.kind === "unresolved-condition"
  && issue.affected.some(value => value.item === "Test/UnknownShopBlade")));
assert(!manualResult.review.issues.some(issue =>
  issue.kind === "unassigned-combat-item"
  && issue.item === "Test/CycleA"));
assert(!manualResult.profile.entries.some(entry =>
  entry.itemGroups.flat().some(reference => reference.item === "RemovedBlade")),
  "Items from a ZRemoved namespace must stay excluded even when a manual class override exists");
assert(manualResult.report.excludedItems.some(entry =>
  entry.id === "Test/RemovedBlade"
  && entry.reason === "source namespace marks the item as removed"),
  "Items from a ZRemoved namespace must be reported as explicit audited exclusions");
assert(!manualResult.report.wikiMissingItems.some(entry =>
  entry.id === "Test/RemovedBlade"),
  "Stale recommendations for ZRemoved items must not be reported as missing available equipment");

const ignoredIssueId = review.issues.find(issue =>
  issue.kind === "unresolved-condition"
  && issue.affected.some(value => value.item === "Test/UnknownShopBlade")).id;
const ignoredReviewResult = generateProfile(snapshot, manifest, wikiProfile, {
  format: "ProgressionJournalManualAssignments",
  version: 1,
  profileId: "test",
  itemStages: {},
  sourceStages: {},
  stationStages: {},
  conditionStages: [],
  itemOverrides: {},
  fishingSources: {},
  ignoredItems: [],
  ignoredIssues: [ignoredIssueId]
});
assert(!ignoredReviewResult.review.issues.some(issue => issue.id === ignoredIssueId));

const runtimeSnapshot = structuredClone(snapshot);
runtimeSnapshot.version = 6;
runtimeSnapshot.items.push(
  item("Test/RuntimeFishBlade", { damageClass: "Melee", damage: 31 }),
  item("Test/BiomeFlooredFishBlade", { damageClass: "Melee", damage: 32 }),
  item("Test/MultiBiomeFishBlade", { damageClass: "Melee", damage: 32 }),
  item("Test/PreHardmodeFishBlade", { damageClass: "Melee", damage: 29 }),
  item("Test/UnknownStageFishBlade", { damageClass: "Melee", damage: 30 }),
  item("Test/RuntimeSpawnBlade", { damageClass: "Melee", damage: 32 }),
  item("Test/RuntimeEventBlade", { damageClass: "Melee", damage: 33 }),
  item("Test/DeferredEventBlade", { damageClass: "Melee", damage: 33 }),
  item("Test/EventShopBlade", { damageClass: "Melee", damage: 33 }),
  item("Test/EventShopDropBlade", { damageClass: "Melee", damage: 33 }),
  item("Test/RuntimeShopBlade", { damageClass: "Melee", damage: 33 }),
  item("Test/EventFloorBlade", { damageClass: "Melee", damage: 34 }),
  item("Test/ManualFloorBlade", { damageClass: "Melee", damage: 35 }));
runtimeSnapshot.drops.push({
  source: "Test/RuntimeEnemy",
  sourceType: "npc",
  item: "Test/RuntimeSpawnBlade",
  conditions: [{
    type: "Terraria.GameContent.ItemDropRules.Conditions+NotRemixSeed",
    description: "This text is not used for progression"
  }]
}, {
  source: "Test/RuntimeEventEnemy",
  sourceType: "npc",
  item: "Test/RuntimeEventBlade",
  conditions: []
}, {
  source: "Test/DeferredEventEnemy",
  sourceType: "npc",
  item: "Test/DeferredEventBlade",
  conditions: []
}, {
  source: "Terraria/EventMerchant",
  sourceType: "npc",
  item: "Test/EventShopDropBlade",
  conditions: []
}, {
  source: "Test/EventEnemy",
  sourceType: "npc",
  item: "Test/EventFloorBlade",
  conditions: []
}, {
  source: "Test/ManualLateBoss",
  sourceType: "npc",
  item: "Test/ManualFloorBlade",
  conditions: []
});
runtimeSnapshot.shops.push({
  npc: "Test/RuntimeMerchant",
  shop: "Shop",
  item: "Test/RuntimeShopBlade",
  conditions: [],
  observed: true,
  earliestStageIndex: 3,
  earliestStageName: "Late"
}, {
  npc: "Terraria/EventMerchant",
  shop: "Shop",
  item: "Test/EventShopBlade",
  conditions: [],
  observed: false,
  earliestStageIndex: -1,
  earliestStageName: ""
});
const localizedBiomeCondition = {
  key: "Mods.ProgressionJournal.UI.FishingBiomeCondition",
  args: [{
    join: [{
      key: "Mods.Test.Biomes.SyntheticLateBiome.DisplayName"
    }]
  }]
};
runtimeSnapshot.fishing = [
  {
    targetType: "item",
    target: "Test/RuntimeFishBlade",
    earliestStageIndex: 1,
    earliestStageName: "Boss",
    conditions: ["In runtime fishing scenario"]
  },
  {
    targetType: "item",
    target: "Test/BiomeFlooredFishBlade",
    earliestStageIndex: 0,
    earliestStageName: "Start",
    conditions: [localizedBiomeCondition]
  },
  {
    targetType: "item",
    target: "Test/MultiBiomeFishBlade",
    earliestStageIndex: 0,
    earliestStageName: "Start",
    conditions: [{
      key: "Mods.ProgressionJournal.UI.FishingBiomeCondition",
      args: [{
        join: [
          { key: "Mods.ProgressionJournal.UI.FishingBiomeDefault" },
          { key: "Mods.Test.Biomes.SyntheticLateBiome.DisplayName" }
        ]
      }]
    }]
  },
  {
    targetType: "item",
    target: "Test/PreHardmodeFishBlade",
    earliestStageIndex: 0,
    earliestStageName: "Start",
    conditions: ["World: Pre-Hardmode"]
  },
  {
    targetType: "item",
    target: "Test/UnknownStageFishBlade",
    earliestStageIndex: -1,
    earliestStageName: "",
    conditions: ["Observed in a synthetic mod biome"]
  }
];
runtimeSnapshot.npcAvailability = [
  {
    npc: "Test/RuntimeEnemy",
    kind: "spawn",
    observed: true,
    earliestStageIndex: 1,
    earliestStageName: "Boss",
    conditions: []
  },
  {
    npc: "Test/RuntimeMerchant",
    kind: "town",
    observed: true,
    earliestStageIndex: 3,
    earliestStageName: "Late",
    conditions: []
  },
  {
    npc: "Test/RuntimeEventEnemy",
    kind: "spawn",
    observed: true,
    earliestStageIndex: 0,
    earliestStageName: "Start",
    conditions: [],
    eventCategories: ["GoblinArmy"]
  },
  {
    npc: "Test/EventEnemy",
    kind: "spawn",
    observed: true,
    earliestStageIndex: 0,
    earliestStageName: "Start",
    conditions: []
  },
  {
    npc: "Test/ManualLateBoss",
    kind: "spawn",
    observed: true,
    earliestStageIndex: 0,
    earliestStageName: "Start",
    conditions: [],
    eventCategories: ["SolarEclipse"]
  }
];
const runtimeManualAssignments = structuredClone(manualAssignments);
runtimeManualAssignments.itemStages["Test/UnknownStageFishBlade"] = "boss";
runtimeManualAssignments.sourceStages["Test/RuntimeEnemy"] = "late";
runtimeManualAssignments.conditionStages.push({
  stageId: "boss",
  sources: ["fishing"],
  sourceIds: [],
  conditionTypes: [],
  conditionKeys: ["Mods.Test.Biomes.SyntheticLateBiome.DisplayName"],
  conditionDescriptions: ["Biome: Synthetic Late Biome"]
});
const runtimeManifest = structuredClone(manifest);
runtimeManifest.events[0].enemies.push("Test/DeferredEventEnemy");
runtimeManifest.events[0].shops = ["Terraria/EventMerchant"];
const runtimeResult = generateProfile(
  runtimeSnapshot,
  runtimeManifest,
  wikiProfile,
  runtimeManualAssignments);
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "RuntimeFishBlade"
  && entry.evaluations[0].stageId === "boss"
  && entry.fishingSources[0]?.conditions[0] === "In runtime fishing scenario"));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "BiomeFlooredFishBlade"
  && entry.evaluations[0].stageId === "boss"
  && JSON.stringify(entry.fishingSources[0]?.conditions[0])
    === JSON.stringify(localizedBiomeCondition)));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "MultiBiomeFishBlade"
  && entry.evaluations[0].stageId === "start"));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "PreHardmodeFishBlade"
  && entry.evaluations[0].stageId === "start"
  && entry.fishingSources[0]?.conditions[0] === "World: Pre-Hardmode"));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "UnknownStageFishBlade"
  && entry.evaluations[0].stageId === "boss"
  && entry.fishingSources[0]?.conditions[0] === "Observed in a synthetic mod biome"));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "RuntimeSpawnBlade"
  && entry.evaluations[0].stageId === "boss"));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "RuntimeEventBlade"
  && entry.evaluations[0].stageId === "start"
  && entry.eventCategory === "GoblinArmy"
  && entry.customEventName === "Test Event"
  && entry.eventIcon === "Test/Bestiary/EventIcon"));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "DeferredEventBlade"
  && entry.evaluations[0].stageId === "boss"
  && entry.eventCategory === "GoblinArmy"));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "EventShopBlade"
  && entry.evaluations[0].stageId === "boss"
  && entry.eventCategory === "GoblinArmy"));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "EventShopDropBlade"
  && entry.evaluations[0].stageId === "boss"
  && entry.eventCategory === "GoblinArmy"));
assert(!runtimeResult.report.unassignedVanillaNpcSources?.some(entry =>
  entry.source === "Terraria/EventMerchant"));
assert.equal(VanillaSupportItemIds.size, 25);
assert(isVanillaSupportItem("Terraria/NimbusRod"));
assert(isVanillaSupportItem("Terraria/ClingerStaff"));
assert(!isVanillaSupportItem("Terraria/Zenith"));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "RuntimeShopBlade"
  && entry.evaluations[0].stageId === "late"));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "EventFloorBlade"
  && entry.evaluations[0].stageId === "start"));
assert(runtimeResult.profile.entries.some(entry =>
  entry.itemGroups[0][0].item === "ManualFloorBlade"
  && entry.evaluations[0].stageId === "late"));
assert(runtimeResult.report.automaticEventPriority.corrections.some(entry =>
  entry.eventId === "test-event"
  && entry.declaredStageId === "boss"
  && entry.automaticStageId === "start"
  && entry.deferredSources.some(source =>
    source.source === "Test/DeferredEventEnemy" && source.stageId === "boss")));
assert(runtimeResult.report.manualAvailabilityPriority.suppressed.sourceStages.some(entry =>
  entry.value === "Test/RuntimeEnemy"
  && entry.manualStageId === "late"
  && entry.automaticStageId === "boss"));

const verifiedSpawn = structuredClone(runtimeManualAssignments);
verifiedSpawn.sourceStages["Test/RuntimeEnemy"] = "start";
verifiedSpawn.verifiedSpawnStages = { "Test/RuntimeEnemy": "start" };
assert.deepEqual(
  generateProfile(runtimeSnapshot, runtimeManifest, wikiProfile, verifiedSpawn)
    .report.paths["Test/RuntimeSpawnBlade"],
  { stage: "start", via: "npc:Test/RuntimeEnemy" });

assert(report.wikiAvailabilityCorrections.some(entry =>
  entry.id === "Test/EarlyWikiSword"
  && entry.factualStage === "boss"
  && entry.recommendedStage === "start"));
assert(report.wikiAvailabilityCorrections.some(entry =>
  entry.id === "Test/LateDrop"
  && entry.factualStage === "late"
  && entry.recommendedStage === "start"));

const compoundBossConditionSnapshot = {
  format: "ProgressionJournalSnapshot",
  version: 5,
  mods: [{ name: "Test", version: "1.2.3" }],
  items: [
    item("Test/DisjunctiveBlade", { damageClass: "Melee", damage: 20 }),
    item("Test/ConjunctiveBlade", { damageClass: "Melee", damage: 20 })
  ],
  npcs: [],
  recipes: [],
  drops: [
    {
      source: "Terraria/GlobalNPCDrops",
      sourceType: "global",
      item: "Test/DisjunctiveBlade",
      conditions: [{
        type: "Test.CompositeBossCondition",
        description: "After defeating the Eye of Cthulhu or Skeletron"
      }]
    },
    {
      source: "Terraria/GlobalNPCDrops",
      sourceType: "global",
      item: "Test/ConjunctiveBlade",
      conditions: [{
        type: "Test.CompositeBossCondition",
        description: "After defeating the Eye of Cthulhu and Skeletron"
      }]
    }
  ],
  shops: []
};
const compoundBossConditionManifest = {
  id: "test.compound-conditions",
  name: { "en-US": "Test", "ru-RU": "Тест" },
  requiredMods: [{ name: "Test", version: "" }],
  classes: [
    { id: "melee", name: { "en-US": "Melee", "ru-RU": "Воин" }, damageClassNames: ["Melee"] }
  ],
  stages: [
    { id: "start", name: { "en-US": "Start", "ru-RU": "Начало" } },
    { id: "eye-of-cthulhu", name: { "en-US": "Eye of Cthulhu", "ru-RU": "Глаз Ктулху" } },
    { id: "skeletron", name: { "en-US": "Skeletron", "ru-RU": "Скелетрон" } }
  ]
};
const compoundBossConditionResult = generateProfile(
  compoundBossConditionSnapshot,
  compoundBossConditionManifest);
for (const itemId of ["Test/DisjunctiveBlade", "Test/ConjunctiveBlade"]) {
  assert.equal(compoundBossConditionResult.report.paths[itemId], undefined);
  assert(compoundBossConditionResult.review.issues.some(issue =>
    issue.kind === "unresolved-condition"
    && issue.affected.some(value => value.item === itemId)));
}

const englishConditionSnapshot = structuredClone(compoundBossConditionSnapshot);
englishConditionSnapshot.version = 7;
englishConditionSnapshot.items.push(
  {
    id: "Test/InventoryAmmo",
    name: "Inventory Ammo",
    damageClass: "Test/Melee",
    damage: 1,
    accessory: false
  },
  {
    id: "Test/InventoryWeapon",
    name: "Inventory Weapon",
    damageClass: "Test/Melee",
    damage: 10,
    accessory: false
  },
  {
    id: "Test/MoonItem",
    name: "Moon Item",
    damageClass: "Test/Melee",
    damage: 10,
    accessory: false
  },
  {
    id: "Test/OneTimeItem",
    name: "One Time Item",
    damageClass: "Test/Melee",
    damage: 10,
    accessory: false
  });
englishConditionSnapshot.shops = [
  {
    npc: "Terraria/TravellingMerchant",
    item: "Test/InventoryWeapon",
    conditions: [],
    observed: true,
    earliestStageIndex: 0
  },
  {
    npc: "Terraria/TravellingMerchant",
    item: "Test/InventoryAmmo",
    conditions: [{
      type: "Terraria.Condition",
      description: "When the player has an Inventory Weapon in their inventory",
      key: "Conditions.PlayerCarriesItem",
      facts: [{ kind: "item-owned", item: "Test/InventoryWeapon" }]
    }],
    observed: false,
    earliestStageIndex: -1
  },
  {
    npc: "Terraria/TravellingMerchant",
    item: "Test/MoonItem",
    conditions: [{
      type: "Terraria.Condition",
      description: "During a waning gibbous moon"
    }, {
      type: "Test.ActiveEncounterCondition",
      description: "If the boss is not currently alive"
    }],
    observed: false,
    earliestStageIndex: -1
  },
  {
    npc: "Terraria/TravellingMerchant",
    item: "Test/OneTimeItem",
    conditions: [{
      type: "Terraria.Condition",
      description: "When the player has not consumed a One Time Item before"
    }],
    observed: false,
    earliestStageIndex: -1
  }
];
const englishConditionResult = generateProfile(
  englishConditionSnapshot,
  compoundBossConditionManifest);
assert.equal(englishConditionResult.report.paths["Test/InventoryAmmo"]?.stage, "start");
assert(!englishConditionResult.review.issues.some(issue =>
  issue.kind === "unresolved-condition"
  && issue.affected.some(value => value.item === "Test/InventoryAmmo")));
for (const itemId of ["Test/MoonItem", "Test/OneTimeItem"]) {
  assert.equal(englishConditionResult.report.paths[itemId], undefined);
  assert(englishConditionResult.review.issues.some(issue =>
    issue.kind === "unresolved-condition"
    && issue.affected.some(value => value.item === itemId)));
}

const exactStaticEvidenceSnapshot = {
  format: "ProgressionJournalSnapshot",
  version: 7,
  mods: [{ name: "Test", version: "1.2.3" }],
  items: [
    item("Test/SpawnMerchantBlade", { damageClass: "Melee", damage: 20 }),
    item("Test/TownMerchantBlade", { damageClass: "Melee", damage: 21 }),
    item("Test/WorldEvilShopBlade", { damageClass: "Melee", damage: 22 }),
    item("Test/SolarEclipseShopBlade", { damageClass: "Melee", damage: 23 }),
    item("Test/HardmodeCrateBlade", { damageClass: "Melee", damage: 24 }),
    item("Test/UnknownStaticShopBlade", { damageClass: "Melee", damage: 22 }),
    item("Test/FargoHardmodeBlade", { damageClass: "Melee", damage: 23 }),
    item("Test/MartianShopBlade", { damageClass: "Melee", damage: 24 }),
    item("Test/OldOnesArmyT2ShopBlade", { damageClass: "Melee", damage: 25 }),
    item("Test/OldOnesArmyT3ShopBlade", { damageClass: "Melee", damage: 26 }),
    item("Test/PumpkingShopBlade", { damageClass: "Melee", damage: 27 }),
    item("Test/WorldHardmodeBlade", { damageClass: "Melee", damage: 25 }),
    item("Test/OpaqueWorldBlade", { damageClass: "Melee", damage: 26 })
  ],
  npcs: [],
  recipes: [],
  drops: [
    {
      source: "Test/HardmodeEnemy",
      sourceType: "npc",
      item: "Test/FargoHardmodeBlade",
      conditions: [{
        type:
          "FargowiltasSouls.Core.ItemDropRules.Conditions.EModeEarlyBirdLockDropCondition",
        description: "Display text must not be used"
      }]
    },
    {
      source: "Test/HardmodePlant",
      sourceType: "world",
      item: "Test/WorldHardmodeBlade",
      conditions: [{
        type: "ProgressionJournal.Hardmode",
        description: "Display text must not be used"
      }, {
        type: "Mods.ProgressionJournal.UI.TestWorldInteractionCondition",
        description: "Describes the interaction but does not set its stage"
      }]
    },
    {
      source: "Test/OpaqueWorldInteraction",
      sourceType: "world",
      item: "Test/OpaqueWorldBlade",
      conditions: [{
        type: "Mods.ProgressionJournal.UI.OpaqueWorldInteractionCondition",
        description: "This description is not stage evidence"
      }]
    }
  ],
  shops: [
    {
      npc: "Test/SpawnMerchant",
      shop: "Shop",
      item: "Test/SpawnMerchantBlade",
      observed: false,
      earliestStageIndex: -1,
      conditions: [
        {
          type: "Terraria.Condition",
          description: "Display text must not be used",
          key: "Conditions.MoonPhases04"
        },
        {
          type: "Terraria.Condition",
          description: "Display text must not be used",
          key: "Conditions.MoonPhasesQuarter0"
        },
        {
          type: "Terraria.Condition",
          description: "Display text must not be used",
          key: "Conditions.NightOrEclipse"
        },
        {
          type: "Terraria.Condition",
          description: "Display text must not be used",
          key: "Conditions.NoAteLoaf"
        }
      ]
    },
    {
      npc: "Test/SpawnMerchant",
      shop: "Shop",
      item: "Test/WorldEvilShopBlade",
      observed: false,
      earliestStageIndex: -1,
      conditions: [{
        type: "Terraria.Condition",
        description: "Display text must not be used",
        key: "Conditions.NightAfterEvilOrHardmode"
      }]
    },
    {
      npc: "Test/SpawnMerchant",
      shop: "Shop",
      item: "Test/SolarEclipseShopBlade",
      observed: false,
      earliestStageIndex: -1,
      conditions: [{
        type: "Terraria.Condition",
        description: "Display text must not be used",
        key: "Conditions.SolarEclipse"
      }]
    },
    {
      npc: "Test/TownMerchant",
      shop: "Shop",
      item: "Test/TownMerchantBlade",
      observed: false,
      earliestStageIndex: -1,
      conditions: [{
        type: "Terraria.Condition",
        description: "Display text must not be used",
        key: "Conditions.DownedEyeOfCthulhu"
      }]
    },
    {
      npc: "Test/TownMerchant",
      shop: "Shop",
      item: "Test/UnknownStaticShopBlade",
      observed: false,
      earliestStageIndex: -1,
      conditions: [{
        type: "Test.UnknownCondition",
        description: "After defeating every boss"
      }]
    },
    {
      npc: "Test/TownMerchant",
      shop: "Shop",
      item: "Test/MartianShopBlade",
      observed: false,
      earliestStageIndex: -1,
      conditions: [
        {
          type: "Terraria.Condition",
          description: "Display text must not be used",
          key: "Conditions.DownedMartians"
        },
        {
          type: "Terraria.Condition",
          description: "Display text must not be used",
          key: "Conditions.BloodOrSun"
        }
      ]
    },
    {
      npc: "Test/TownMerchant",
      shop: "Shop",
      item: "Test/OldOnesArmyT2ShopBlade",
      observed: false,
      earliestStageIndex: -1,
      conditions: [{
        type: "Terraria.Condition",
        description: "Display text must not be used",
        key: "Conditions.DownedOldOnesArmyT2"
      }]
    },
    {
      npc: "Test/TownMerchant",
      shop: "Shop",
      item: "Test/OldOnesArmyT3ShopBlade",
      observed: false,
      earliestStageIndex: -1,
      conditions: [{
        type: "Terraria.Condition",
        description: "Display text must not be used",
        key: "Conditions.DownedOldOnesArmyT3"
      }]
    },
    {
      npc: "Test/TownMerchant",
      shop: "Shop",
      item: "Test/PumpkingShopBlade",
      observed: false,
      earliestStageIndex: -1,
      conditions: [{
        type: "Terraria.Condition",
        description: "Display text must not be used",
        key: "Conditions.DownedPumpking"
      }]
    }
  ],
  fishing: [{
    targetType: "item",
    target: "Test/HardmodeCrateBlade",
    earliestStageIndex: -1,
    earliestStageId: "",
    earliestStageName: "",
    conditions: [{
      key: "Mods.ProgressionJournal.UI.FishingWorldCondition",
      args: [{
        join: [{
          key: "Mods.ProgressionJournal.UI.FishingWorldHardmode"
        }]
      }]
    }]
  }],
  npcAvailability: [
    {
      npc: "Test/SpawnMerchant",
      kind: "spawn",
      observed: true,
      earliestStageIndex: 0,
      earliestStageId: "start",
      earliestStageName: "Start",
      conditions: []
    },
    {
      npc: "Test/TownMerchant",
      kind: "town",
      observed: true,
      earliestStageIndex: 0,
      earliestStageId: "start",
      earliestStageName: "Start",
      conditions: []
    }
  ]
};
const exactStaticEvidenceManifest = {
  id: "test.exact-static-evidence",
  name: { "en-US": "Test", "ru-RU": "Тест" },
  requiredMods: [{ name: "Test", version: "" }],
  classes: [{
    id: "melee",
    name: { "en-US": "Melee", "ru-RU": "Воин" },
    damageClassNames: ["Melee"]
  }],
  stages: [
    { id: "start", name: { "en-US": "Start", "ru-RU": "Начало" } },
    {
      id: "eye-of-cthulhu",
      name: { "en-US": "Eye of Cthulhu", "ru-RU": "Глаз Ктулху" },
      unlock: { type: "vanilla-flag", key: "downedBoss1" }
    },
    {
      id: "world-evil",
      name: { "en-US": "World Evil", "ru-RU": "Зло мира" },
      unlock: { type: "vanilla-flag", key: "downedBoss2" }
    },
    {
      id: "wall-of-flesh",
      name: { "en-US": "Wall of Flesh", "ru-RU": "Стена плоти" },
      dropSources: ["Test/HardmodeEnemy"],
      unlock: { type: "vanilla-flag", key: "hardMode" }
    },
    {
      id: "destroyer",
      name: { "en-US": "The Destroyer", "ru-RU": "Уничтожитель" },
      unlock: { type: "vanilla-flag", key: "downedMechBoss1" }
    },
    {
      id: "plantera",
      name: { "en-US": "Plantera", "ru-RU": "Плантера" },
      unlock: { type: "vanilla-flag", key: "downedPlantBoss" }
    },
    {
      id: "golem",
      name: { "en-US": "Golem", "ru-RU": "Голем" },
      unlock: { type: "vanilla-flag", key: "downedGolemBoss" }
    }
  ],
  events: [{
    id: "solar-eclipse",
    stageId: "destroyer",
    eventCategory: "SolarEclipse"
  }],
  sourceStageFloors: {
    "Test/OpaqueWorldInteraction": "eye-of-cthulhu"
  }
};
const hallowSnapshot = structuredClone(exactStaticEvidenceSnapshot);
hallowSnapshot.items.push(
  item("Terraria/CrystalShard"),
  item("Terraria/PearlstoneBlock", { placedTile: "Terraria/Pearlstone" }),
  item("Test/HallowMaterial"));
hallowSnapshot.recipes.push({
  result: "Test/HallowMaterial",
  ingredients: [{ item: "Terraria/CrystalShard", stack: 2 }, { item: "Terraria/PearlstoneBlock", stack: 8 }],
  stations: ["Terraria/Anvils"],
  conditions: []
});
const hallowResult = generateProfile(hallowSnapshot, applyVanillaSourceCatalog(exactStaticEvidenceManifest, hallowSnapshot));
assert.equal(hallowResult.report.paths["Test/HallowMaterial"]?.stage, "wall-of-flesh",
  "A recipe using natural Hallow materials must work at Hardmode without crate loot");

const naturalSnapshot = structuredClone(exactStaticEvidenceSnapshot);
const naturalIngredients = ["Buggy", "DartTrap", "Goldfish", "Squirrel", "PinkPricklyPear"];
naturalSnapshot.items.push(...naturalIngredients.map(name => item(`Terraria/${name}`)),
  item("Terraria/LihzahrdFurnace"), item("Test/NaturalRecipe"), item("Test/TempleRecipe"));
naturalSnapshot.recipes.push({
  result: "Test/NaturalRecipe",
  ingredients: naturalIngredients.map(name => ({ item: `Terraria/${name}`, stack: 1 })),
  stations: [],
  conditions: []
}, {
  result: "Test/TempleRecipe",
  ingredients: [{ item: "Terraria/LihzahrdFurnace", stack: 1 }],
  stations: [],
  conditions: []
});
const naturalResult = generateProfile(naturalSnapshot, exactStaticEvidenceManifest);
assert.equal(naturalResult.report.paths["Test/NaturalRecipe"]?.stage, "start");
assert.equal(naturalResult.report.paths["Test/TempleRecipe"]?.stage, "plantera");

const twinsFirst = structuredClone(exactStaticEvidenceManifest);
twinsFirst.stages.splice(twinsFirst.stages.findIndex(stage => stage.id === "destroyer"), 0, {
  id: "twins",
  unlock: { type: "vanilla-flag", key: "downedMechBoss2" }
});
const twinsCatalog = applyVanillaSourceCatalog(twinsFirst, naturalSnapshot);
assert.equal(twinsCatalog.itemStageFloors["Terraria/HallowedBar"], "twins");
assert.equal(twinsCatalog.itemStageFloors["Terraria/SoulofMight"], "destroyer");

const probeSnapshot = structuredClone(exactStaticEvidenceSnapshot);
const probeCatch = probeSnapshot.fishing[0];
const surface = { key: "Mods.ProgressionJournal.UI.FishingDepthCondition",
  args: [{ join: [{ key: "Bestiary_Biomes.Surface" }] }] };
const baselineWorld = { key: "Mods.ProgressionJournal.UI.FishingWorldCondition",
  args: [{ join: [
    { key: "Mods.ProgressionJournal.UI.FishingWorldPreHardmode" },
    { key: "Mods.ProgressionJournal.UI.FishingWorldDay" }
  ] }] };
probeCatch.conditions = [localizedBiomeCondition, surface, baselineWorld];
function probeConditions(stageId) {
  probeCatch.earliestStageId = stageId;
  probeCatch.earliestStageIndex = exactStaticEvidenceManifest.stages.findIndex(stage => stage.id === stageId);
  const result = generateProfile(probeSnapshot, exactStaticEvidenceManifest);
  return result.profile.entries.find(entry =>
    entry.itemGroups[0][0].item === "HardmodeCrateBlade").fishingSources[0].conditions;
}
assert.deepEqual(probeConditions("wall-of-flesh"), [localizedBiomeCondition]);
assert.deepEqual(probeConditions("start"), [localizedBiomeCondition, surface, baselineWorld]);
probeCatch.conditions = [surface, baselineWorld];
assert.deepEqual(probeConditions("wall-of-flesh"), [surface]);

const exactStaticEvidenceResult = generateProfile(
  exactStaticEvidenceSnapshot,
  exactStaticEvidenceManifest);
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/SpawnMerchantBlade"]?.stage,
  "start");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/TownMerchantBlade"]?.stage,
  "eye-of-cthulhu");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/WorldEvilShopBlade"]?.stage,
  "world-evil");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/SolarEclipseShopBlade"]?.stage,
  "destroyer");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/HardmodeCrateBlade"]?.stage,
  "wall-of-flesh");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/FargoHardmodeBlade"]?.stage,
  "wall-of-flesh");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/WorldHardmodeBlade"]?.stage,
  "wall-of-flesh");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/WorldHardmodeBlade"]?.via,
  "world:Test/HardmodePlant");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/OpaqueWorldBlade"]?.stage,
  "eye-of-cthulhu");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/OpaqueWorldBlade"]?.via,
  "world:Test/OpaqueWorldInteraction");
assert(!exactStaticEvidenceResult.review.issues.some(issue =>
  issue.kind === "unresolved-condition"
  && issue.affected.some(value => value.item === "Test/OpaqueWorldBlade")));
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/MartianShopBlade"]?.stage,
  "golem");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/OldOnesArmyT2ShopBlade"]?.stage,
  "destroyer");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/OldOnesArmyT3ShopBlade"]?.stage,
  "golem");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/PumpkingShopBlade"]?.stage,
  "plantera");
assert.equal(
  exactStaticEvidenceResult.report.paths["Test/UnknownStaticShopBlade"],
  undefined);

const mechanicalBossConditionCases = [
  {
    itemId: "Test/AnyMechKeyBlade",
    expectedStageId: "twins",
    condition: {
      type: "Terraria.Condition",
      description: "Display text must not be used",
      key: "Conditions.DownedMechBossAny"
    }
  },
  {
    itemId: "Test/AnyMechTypeBlade",
    expectedStageId: "twins",
    condition: {
      type: "Terraria.GameContent.ItemDropRules.Conditions+BeatAnyMechBoss",
      description: "Display text must not be used"
    }
  },
  {
    itemId: "Test/StructuredAfterProgressionArgumentBlade",
    expectedStageId: "twins",
    condition: {
      type: "ProgressionJournal.AfterProgression",
      description: "Доступно после этапа: The Twins",
      args: [{ literal: "The Twins" }]
    }
  },
  {
    itemId: "Test/OldOnesArmyT2KeyBlade",
    expectedStageId: "twins",
    condition: {
      type: "Terraria.Condition",
      description: "Display text must not be used",
      key: "Conditions.DownedOldOnesArmyT2"
    }
  },
  {
    itemId: "Test/DestroyerKeyBlade",
    expectedStageId: "destroyer",
    condition: {
      type: "Terraria.Condition",
      description: "Display text must not be used",
      key: "Conditions.DownedDestroyer"
    }
  },
  {
    itemId: "Test/TwinsKeyBlade",
    expectedStageId: "twins",
    condition: {
      type: "Terraria.Condition",
      description: "Display text must not be used",
      key: "Conditions.DownedTwins"
    }
  },
  {
    itemId: "Test/SkeletronPrimeKeyBlade",
    expectedStageId: "skeletron-prime",
    condition: {
      type: "Terraria.Condition",
      description: "Display text must not be used",
      key: "Conditions.DownedSkeletronPrime"
    }
  }
];
const mechanicalBossConditionSnapshot = {
  format: "ProgressionJournalSnapshot",
  version: 7,
  mods: [{ name: "Test", version: "1.2.3" }],
  items: mechanicalBossConditionCases.map(({ itemId }) =>
    item(itemId, { damageClass: "Melee", damage: 20 })),
  npcs: [],
  recipes: [],
  drops: mechanicalBossConditionCases.map(({ itemId, condition }) => ({
    source: "Terraria/GlobalNPCDrops",
    sourceType: "global",
    item: itemId,
    conditions: [condition]
  })),
  shops: []
};
const mechanicalBossConditionManifest = {
  id: "test.mechanical-boss-conditions",
  name: { "en-US": "Test", "ru-RU": "Тест" },
  requiredMods: [{ name: "Test", version: "" }],
  classes: [{
    id: "melee",
    name: { "en-US": "Melee", "ru-RU": "Воин" },
    damageClassNames: ["Melee"]
  }],
  stages: [
    { id: "start", name: { "en-US": "Start", "ru-RU": "Начало" } },
    {
      id: "twins",
      name: { "en-US": "The Twins", "ru-RU": "Близнецы" },
      unlock: { type: "vanilla-flag", key: "downedMechBoss2" }
    },
    {
      id: "destroyer",
      name: { "en-US": "The Destroyer", "ru-RU": "Уничтожитель" },
      unlock: { type: "vanilla-flag", key: "downedMechBoss1" }
    },
    {
      id: "skeletron-prime",
      name: { "en-US": "Skeletron Prime", "ru-RU": "Скелетрон Прайм" },
      unlock: { type: "vanilla-flag", key: "downedMechBoss3" }
    }
  ]
};
const mechanicalBossConditionResult = generateProfile(
  mechanicalBossConditionSnapshot,
  mechanicalBossConditionManifest);
for (const { itemId, expectedStageId } of mechanicalBossConditionCases) {
  assert.equal(
    mechanicalBossConditionResult.report.paths[itemId]?.stage,
    expectedStageId);

  const entry = mechanicalBossConditionResult.profile.entries.find(candidate =>
    candidate.itemGroups.flat().some(reference =>
      `${reference.mod}/${reference.item}` === itemId));
  assert(entry, `${itemId} must be generated`);
  const isAnyMechanicalBossUnlock = [
    "Test/AnyMechKeyBlade",
    "Test/AnyMechTypeBlade",
    "Test/OldOnesArmyT2KeyBlade"
  ].includes(itemId);
  assert.equal(entry.isAnyMechanicalBossUnlock === true, isAnyMechanicalBossUnlock);
  assert.deepEqual(
    entry.evaluations.map(evaluation => evaluation.stageId),
    isAnyMechanicalBossUnlock
      ? ["twins", "destroyer", "skeletron-prime"]
      : [expectedStageId]);
}

console.log("Profile generator tests: OK");
