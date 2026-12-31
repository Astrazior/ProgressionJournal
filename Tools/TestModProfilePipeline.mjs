import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  applyConfirmedAvailabilityChecks,
  auditRuntimeSourceCoverage,
  normalizeAgentRules
} from "./BuildModProfiles.mjs";
import { generateProfile, readJson } from "./ProfileGeneratorCore.mjs";
import { resolveSnapshotStageIndex } from "./SnapshotStageResolver.mjs";
import { applyVanillaSourceCatalog } from "./VanillaSourceCatalog.mjs";

const root = path.resolve(import.meta.dirname, "..");
const modsRoot = path.join(root, "Profiles", "Mods");
const buildPlannerSource = fs.readFileSync(
  path.join(root, "Data", "Repositories", "JournalRepository.BuildPlanner.cs"),
  "utf8");
const combatBuffRepositorySource = fs.readFileSync(
  path.join(root, "Data", "Repositories", "JournalRepository.CombatBuffs.cs"),
  "utf8");
const journalContentBuilderSource = fs.readFileSync(
  path.join(root, "UI", "Composition", "JournalContentBuilder.cs"),
  "utf8");
const mechanicalBossHelpMarkerSource = fs.readFileSync(
  path.join(root, "UI", "Visuals", "Elements", "JournalMechanicalBossHelpMarker.cs"),
  "utf8");
const localizedTextSource = fs.readFileSync(
  path.join(root, "Data", "Profiles", "JournalLocalizedText.cs"),
  "utf8");
assert(buildPlannerSource.includes(".Take(profile.GetStageIndex(stageId) + 1)")
  && buildPlannerSource.includes(
    ".SelectMany(stage => GetCombatBuffEntries(profile.Id, stage.Id, classId))"),
"Build picker must include potion and food entries from every previous profile stage");
assert(buildPlannerSource.includes(
  ".Where(itemId => MatchesArmorPiece(itemId, slotKind))")
  && !buildPlannerSource.includes("var fallbackIndex = slotKind switch"),
"Armor build slots must include only items that equip in the requested slot");
assert(combatBuffRepositorySource.includes(
  'Buff("warTable", JournalBuffCategory.Station, CombatClass.All, ItemID.WarTable, ProgressionStageId.PostWorldEvil)'),
"The built-in War Table fallback must start after the world evil boss");
assert(journalContentBuilderSource.includes(
  "tier == RecommendationTier.FromGuide")
  && journalContentBuilderSource.includes(
    ".ThenByDescending(value => tier == RecommendationTier.FromGuide")
  && journalContentBuilderSource.includes(
    "JournalItemCategory.Armor or JournalItemCategory.Weapon")
  && journalContentBuilderSource.includes(
    "armorSet.Variants.Max(static variant => variant.TotalDefense)")
  && journalContentBuilderSource.includes("_ => 0"),
"Only New equipment must sort armor and weapons by descending strength");
assert(journalContentBuilderSource.includes("CreateMechanicalBossPanel")
  && journalContentBuilderSource.includes("AnyMechanicalBossEntryGap")
  && journalContentBuilderSource.includes("new JournalConditionPanel()")
  && journalContentBuilderSource.includes("panel.Append(row)")
  && !journalContentBuilderSource.includes("JournalMechanicalBossDivider")
  && journalContentBuilderSource.includes("rowIndex == rows.Length - 1")
  && journalContentBuilderSource.includes("JournalMechanicalBossHelpMarker")
  && journalContentBuilderSource.includes("GetRowWidth(rowEntries)")
  && journalContentBuilderSource.includes("AnyMechanicalBossEquipmentTooltip")
  && journalContentBuilderSource.includes("entry.Entry.IsAnyMechanicalBossUnlock")
  && journalContentBuilderSource.includes("palette.Border"),
"Shared mechanical-boss equipment must render in the condition panel with a help marker after its final slot");
assert(mechanicalBossHelpMarkerSource.includes("JournalTooltip.Request(hoverText)")
  && !mechanicalBossHelpMarkerSource.includes("JournalTooltipRenderer.DrawRule")
  && !mechanicalBossHelpMarkerSource.includes("JournalItemSlotRenderer.DrawBackground"),
"The mechanical-boss help marker must keep its tooltip without a divider or an item-slot frame");
assert(localizedTextSource.includes("Language.Exists(Key)")
  && localizedTextSource.includes("ReadLocaleValues(root, result)")
  && localizedTextSource.includes("WriteLocaleValues(writer, value)"),
"External localization keys must retain built-in locale fallbacks");
function getGeneratedStage(profile, itemId) {
  const [mod, item] = itemId.split("/");
  const entry = [...profile.entries, ...(profile.combatBuffs ?? [])].find(entry =>
    (entry.itemGroups ?? []).flat().some(reference =>
      reference.mod === mod && reference.item === item));
  return entry?.evaluations?.[0]?.stageId ?? entry?.stageId;
}

const expected = ["CalamityMod", "FargowiltasSouls", "ThoriumMod"];
const requiredFiles = [
  "support.json",
  "snapshot.json",
  "knowledge.json",
  "agent-rules.json",
  "recommendations.json",
  "review.json",
  "report.json",
  "profile.json"
];
const vanillaClassIds = new Set(["melee", "ranged", "magic", "summoner"]);
for (const modDirectory of fs.readdirSync(modsRoot, { withFileTypes: true })) {
  if (!modDirectory.isDirectory()) continue;
  const directory = path.join(modsRoot, modDirectory.name);
  if (!fs.existsSync(path.join(directory, "support.json"))
      || !fs.existsSync(path.join(directory, "snapshot.json"))) continue;
  const support = readJson(path.join(directory, "support.json"));
  const snapshot = readJson(path.join(directory, "snapshot.json"));
  const profile = readJson(path.join(directory, "profile.json"));
  if (modDirectory.name === "Redemption") {
    for (const stage of profile.stages.filter(stage => stage.iconMod === "Redemption")) {
      const npc = snapshot.npcs.find(value => value.id === "Redemption/" + stage.iconNpc);
      if (npc?.bossHeadSlot >= 0) continue;
      assert(stage.iconItem && snapshot.items.some(item => item.id === "Redemption/" + stage.iconItem),
        "Redemption stage missing a boss head or item icon: " + stage.id);
    }
    const report = readJson(path.join(directory, "report.json"));
    assert.equal(profile.profileVersion, snapshot.mods.find(mod => mod.name === modDirectory.name)?.version);
    for (const [itemId, stageId] of Object.entries({
      "Redemption/ElderWoodCrossbow": "start",
      "Redemption/PocketOpus": "start",
      "Redemption/CruxCardSkeleton": "keeper",
      "Redemption/HolyBible_Spirit": "keeper",
      "Redemption/ForgottenSword": "obsidian-watcher",
      "Redemption/CantripStaff_Cold": "wall-of-flesh",
      "Redemption/WaterRelicWeapon": "spirit-zealot",
      "Redemption/AndroidHologram": "king-slayer-iii",
      "Redemption/Godslayer": "plantera",
      "Redemption/Spellsong_Spirit": "plantera",
      "Redemption/CorruptedSentryBase": "omega-gigapora",
      "Redemption/ShadeHead": "warden",
      "Redemption/CruxCardBalvath": "golden-gateway",
      "Redemption/ChipLauncher": "golden-gateway",
      "Redemption/BlindJustice": "eymen",
      "Redemption/ClockworkShotgun": "nebuleus",
      "Redemption/RikisTome": "fool",
      "Terraria/Zenith": "golden-gateway",
      "Terraria/TitanPotion": "skeletron"
    })) {
      assert.equal(getGeneratedStage(profile, itemId), stageId, `Redemption: unexpected stage for ${itemId}`);
    }
    assert.equal(report.generation.paths["Redemption/Boulderslate"].stage, "nebuleus");
    assert.equal(report.generation.paths["Redemption/ShadestoneCrate"].stage, "moon-lord");
    assert.equal(report.generation.paths["Redemption/PocketOpus"].via, "tile:Redemption/PocketOpusTile");
    assert.equal(report.generation.paths["Redemption/CreationWings"].via, "shimmer:Redemption/BlackholeWings");
    assert.equal(report.generation.paths["Redemption/EvergoldBar"].via, "recipe:Redemption/EvergoldOre");
    assert.deepEqual(report.audit.sourceCoverage.uncovered, []);
    for (const item of ["HikariteHolySword", "XeniumGrenadeCannon"]) {
      assert.equal(getGeneratedStage(profile, `Redemption/${item}`), undefined, `${item} is a temporary armor ability`);
    }
    assert.equal(getGeneratedStage(profile, "Redemption/ObliterationDrive"), undefined,
      "Obliteration Drive is now a mount");
  }
  const crimsonRodSource = profile.worldGenSources.find(source =>
    source.item.mod === "Terraria" && source.item.item === "CrimsonRod");
  if (crimsonRodSource) {
    const crimsonHeartConditions = crimsonRodSource.conditions.filter(condition =>
      condition?.key === "Mods.ProgressionJournal.UI.VanillaCrimsonHeartLocationCondition");
    assert.equal(crimsonHeartConditions.length, crimsonRodSource.conditions.length,
      `${support.targetMod}: Crimson Rod profile conditions must use stable localization keys`);
    assert(crimsonRodSource.conditions.length === 0 || crimsonHeartConditions.length === 1,
      `${support.targetMod}: Crimson Rod must contain at most one Crimson Heart condition`);
  }
  for (const profileClass of support.classes.filter(entry => !vanillaClassIds.has(entry.id))) {
    assert.equal(profileClass.previewArmor?.length, 3,
      `${support.targetMod}: custom class '${profileClass.id}' must have three cover armor pieces`);
    for (const [slot, armorReference] of profileClass.previewArmor.entries()) {
      const item = snapshot.items.find(entry =>
        entry.id === `${armorReference.mod}/${armorReference.item}`);
      const slotProperty = ["headSlot", "bodySlot", "legSlot"][slot];
      assert(item?.[slotProperty] >= 0,
        `${support.targetMod}: '${armorReference.item}' is not valid ${slotProperty} cover armor`);
    }
    const mountReference = profileClass.previewMount;
    const mount = snapshot.items.find(entry =>
      entry.id === `${mountReference?.mod}/${mountReference?.item}`);
    assert(mount?.mountType >= 0,
      `${support.targetMod}: custom class '${profileClass.id}' must have a valid mount cover`);
  }
}
const shiftedStages = [
  { id: "start", name: { "en-US": "Start", "ru-RU": "Начало" } },
  { id: "deerclops", name: { "en-US": "Deerclops", "ru-RU": "Циклоп-олень" } },
  { id: "wall-of-flesh", name: { "en-US": "Wall of Flesh", "ru-RU": "Стена плоти" } }
];
assert.equal(resolveSnapshotStageIndex({
  earliestStageIndex: 1,
  earliestStageName: "Стена плоти"
}, shiftedStages), 2);
assert.equal(resolveSnapshotStageIndex({
  earliestStageIndex: 1,
  earliestStageId: "wall-of-flesh",
  earliestStageName: "Old localized name"
}, shiftedStages), 2);
assert.equal(resolveSnapshotStageIndex({
  earliestStageIndex: 0,
  earliestStageId: "PreBoss",
  earliestStageName: "Mods.ProgressionJournal.Stages.PreBoss"
}, shiftedStages), 0);
assert.equal(resolveSnapshotStageIndex({
  earliestStageIndex: 1,
  earliestStageId: "PostDeerclops",
  earliestStageName: "Mods.ProgressionJournal.Stages.PostDeerclops"
}, shiftedStages), 1);
assert.throws(() => resolveSnapshotStageIndex({
  earliestStageIndex: 1,
  earliestStageName: "Missing stage"
}, shiftedStages), /Re-export the snapshot/u);
const fishingResolverSource = fs.readFileSync(
  path.join(root, "Data", "Resolvers", "JournalFishingSourceResolver.cs"),
  "utf8");
const fishingAttemptMethod = fishingResolverSource.slice(
  fishingResolverSource.indexOf("private static void ProbeContextDrops"),
  fishingResolverSource.indexOf("private static FishingAttempt CreateAttempt"));
const fishingHookOrder = [
  "PlayerLoader.ModifyFishingAttempt",
  "InvokeFishingAttempt(pipeline.RollEnemySpawns",
  "InvokeFishingAttempt(pipeline.RollItemDrop",
  "PlayerLoader.CatchFish",
  "AddCaughtItem"
].map(token => fishingAttemptMethod.indexOf(token));
assert(fishingHookOrder.every(index => index >= 0)
  && fishingHookOrder.every((index, position) =>
    position === 0 || index > fishingHookOrder[position - 1]),
"Fishing hooks are not executed in tModLoader order");
assert(fishingResolverSource.includes("PlayerLoader.ModifyCaughtFish"),
  "The final caught item is not passed through ModifyCaughtFish");
assert(fishingResolverSource.includes("attempt.legendary = rarity == 4")
  && fishingResolverSource.includes("attempt.crate = rarity == 5"),
  "Fishing pipeline must deterministically probe every catch rarity");
assert(fishingResolverSource.includes("progressionIndexes.Count == 0"),
  "Fishing conditions must tolerate observations with no trustworthy progression evidence");
assert(fishingResolverSource.includes(".Select(context => GetEffectiveProgressionIndex(catalog, context))")
  && !fishingResolverSource.includes("hasSyntheticModEnvironment"),
"Synthetic ModBiome fishing must preserve progression gates executed by CatchFish");
assert(fishingResolverSource.includes("ModContent.GetContent<ModBiome>()"),
  "ModBiome scenarios are missing from the fishing pipeline");
assert(fishingResolverSource.includes("ModContent.GetContent<ModWaterStyle>()"),
  "ModWaterStyle scenarios are missing from the fishing pipeline");
assert(!fishingResolverSource.includes("FishingWaterStyleCondition")
  && fishingResolverSource.includes("IsPlayerFacingBiome")
  && fishingResolverSource.includes("hasWaterStyleOnlyObservation"),
  "Internal ModWaterStyle identifiers must not be rendered as player-facing conditions");
assert(fishingResolverSource.includes("CreateLegacyBiomeFlags")
  && fishingResolverSource.includes("JournalLegacyDirectDropAnalyzer.GetReferencedMembers(isBiomeActive)")
  && fishingResolverSource.includes("MakeGenericMethod(field.DeclaringType!)"),
"Fishing probes must activate legacy ModPlayer biome flags used by ModBiome.IsBiomeActive");
assert(!fishingResolverSource.includes("FishingPoleCondition")
  && !fishingResolverSource.includes("FishingBaitCondition"),
"Observed random catches must not be presented as mandatory pole or bait requirements");
assert(fishingResolverSource.includes("JournalLocalizedText.FromKey(")
  && fishingResolverSource.includes("biome.DisplayName.Key")
  && fishingResolverSource.includes("JournalLocalizedText.Join("),
"Fishing conditions must retain localization keys and structured arguments");
const townNpcResolverSource = fs.readFileSync(
  path.join(root, "Data", "Resolvers", "JournalTownNpcAvailabilityResolver.cs"),
  "utf8");
assert(townNpcResolverSource.includes("\"UpdateTime_SpawnTownNPCs\""),
  "Town NPC availability does not invoke Terraria's runtime calculation");
assert(townNpcResolverSource.includes("Main.townNPCCanSpawn"),
  "Town NPC availability does not read Terraria's calculated result");
assert(townNpcResolverSource.includes("WorldGen.prioritizedTownNPCType"),
  "Town NPC priority state is not isolated and restored");
assert(townNpcResolverSource.includes("NPCShopDatabase.AllShops"),
  "Town NPC availability is not linked to NPCShopDatabase");
assert(townNpcResolverSource.includes("activeShop.SetupShop("),
  "Dynamic shop hooks are not executed through Chest.SetupShop");
assert(townNpcResolverSource.includes("CreateCompletedBestiaryTracker"),
  "Bestiary-gated town NPC scenarios are missing");
assert(townNpcResolverSource.indexOf("Main.BestiaryTracker = useMaxBestiary")
  < townNpcResolverSource.indexOf("progression.Apply(scenario.StageIndex, variantIndex);"),
"Town NPC scenarios must install their Bestiary before applying NPC defeat progression");
assert(townNpcResolverSource.includes("BirthdayParty.GenuineParty"),
  "Event-gated town NPC scenarios are missing");
assert(townNpcResolverSource.includes("GameModeID.Normal")
  && townNpcResolverSource.includes("GameModeID.Expert")
  && townNpcResolverSource.includes("GameModeID.Master")
  && townNpcResolverSource.includes("Main.GameMode = previousGameMode;"),
"Town NPC availability must probe and restore world difficulty instead of inheriting the export world");
assert(townNpcResolverSource.includes("ModContent.GetContent<ModSystem>()")
  && townNpcResolverSource.includes("system.PreUpdateWorld()")
  && townNpcResolverSource.includes("CaptureStaticFieldState"),
"Custom travelling town NPC systems are not runtime-probed or isolated");
const snapshotExporterClassificationSource = fs.readFileSync(
  path.join(root, "Commands", "ExportProgressionSnapshotCommand.cs"),
  "utf8");
const vanillaClassificationMethod = snapshotExporterClassificationSource.slice(
  snapshotExporterClassificationSource.indexOf("CreateVanillaItemClassifications"),
  snapshotExporterClassificationSource.indexOf("private static bool StatModifierEquals"));
assert(!vanillaClassificationMethod.includes("entry.Evaluations"),
  "Vanilla classifications must not depend on the previously generated profile");
const itemSourceResolverSource = fs.readFileSync(
  path.join(root, "Data", "Resolvers", "JournalItemSourceResolver.cs"),
  "utf8");
const containerLootCatalogSource = fs.readFileSync(
  path.join(root, "Data", "Resolvers", "JournalContainerLootCatalog.cs"),
  "utf8");
const worldContainerCollectorSource = fs.readFileSync(
  path.join(root, "Data", "Snapshots", "Collectors", "JournalSnapshotWorldContainerCollector.cs"),
  "utf8");
const tileDropCollectorSource = fs.readFileSync(
  path.join(root, "Data", "Snapshots", "Collectors", "JournalSnapshotTileDropCollector.cs"),
  "utf8");
const tileDropCaptureHooksSource = fs.readFileSync(
  path.join(root, "Data", "Snapshots", "Collectors", "JournalTileDropCaptureHooks.cs"),
  "utf8");
const legacyDirectDropAnalyzerSource = fs.readFileSync(
  path.join(root, "Data", "Resolvers", "JournalLegacyDirectDropAnalyzer.cs"),
  "utf8");
const exactDropCatalogSource = fs.readFileSync(
  path.join(root, "Data", "Resolvers", "JournalExactDropCatalog.cs"),
  "utf8");
const npcDropCollectorSource = fs.readFileSync(
  path.join(root, "Data", "Snapshots", "Collectors", "JournalSnapshotNpcDropCollector.cs"),
  "utf8");
const exactShopCatalogSource = fs.readFileSync(
  path.join(root, "Data", "Resolvers", "JournalExactShopCatalog.cs"),
  "utf8");
const worldStateIsolationSource = fs.readFileSync(
  path.join(root, "Data", "Resolvers", "JournalWorldStateIsolation.cs"),
  "utf8");
const dropRuleReporterSource = fs.readFileSync(
  path.join(root, "Data", "Snapshots", "Collectors", "JournalSnapshotDropRuleReporter.cs"),
  "utf8");
const shopSourceModelSource = fs.readFileSync(
  path.join(root, "Data", "Models", "JournalShopSource.cs"),
  "utf8");
const profileStorageSource = fs.readFileSync(
  path.join(root, "Data", "Profiles", "JournalProfileStorage.cs"),
  "utf8");
const journalUiStateSource = fs.readFileSync(
  path.join(root, "UI", "States", "JournalUIState.cs"),
  "utf8");
const panelThemeSource = fs.readFileSync(
  path.join(root, "UI", "Visuals", "Styles", "JournalUiTheme.Panels.cs"),
  "utf8");
const journalRepositorySource = fs.readFileSync(
  path.join(root, "Data", "Repositories", "JournalRepository.cs"),
  "utf8");
const armorSetOverviewResolverSource = fs.readFileSync(
  path.join(root, "Data", "Repositories", "JournalArmorSetOverviewResolver.cs"),
  "utf8");
const journalProfileSystemSource = fs.readFileSync(
  path.join(root, "Systems", "JournalProfileSystem.cs"),
  "utf8");
const journalWindowSource = fs.readFileSync(path.join(root, "Systems", "JournalSystem.cs"), "utf8");
assert(!journalWindowSource.includes("JournalBuildStorage.Reload(")
  && journalProfileSystemSource.includes("JournalBuildStorage.Reload();")
  && journalProfileSystemSource.includes("JournalProfileIconResolver.Prepare(profiles);"),
"Opening the journal must reuse saved builds and profile icons loaded at setup");
assert(journalProfileSystemSource.includes("override void PostSetupRecipes()")
  && journalProfileSystemSource.includes("JournalItemSourceResolver.Prepare();"),
"Runtime source indexes must be prepared once recipes exist");
const itemSelectionSource = itemSourceResolverSource.slice(
  itemSourceResolverSource.indexOf("public static JournalItemAcquisitionInfo GetInfo("),
  itemSourceResolverSource.indexOf("private static void IndexDropRules("));
assert(itemSelectionSource.includes("ReportedDrops.TryGetValue")
  && !/Main\.ItemDropsDB|NPCShopDatabase\.AllShops|Recipe\.numRecipes|ItemLoader\.ItemCount/.test(itemSelectionSource),
"Selecting an item must not scan the game's drop, shop, recipe or shimmer tables");
const vanillaArmorRepositorySource = fs.readFileSync(
  path.join(root, "Data", "Repositories", "JournalRepository.Armor.cs"),
  "utf8");
const acquisitionVisualsSource = fs.readFileSync(
  path.join(root, "UI", "Utilities", "JournalAcquisitionVisuals.cs"),
  "utf8");
const englishLocalizationSource = fs.readFileSync(
  path.join(root, "Localization", "en-US_Mods.ProgressionJournal.hjson"),
  "utf8");
const russianLocalizationSource = fs.readFileSync(
  path.join(root, "Localization", "ru-RU_Mods.ProgressionJournal.hjson"),
  "utf8");
assert(containerLootCatalogSource.includes("JournalContainerLootCatalog")
  && containerLootCatalogSource.includes("AddVanilla")
  && containerLootCatalogSource.includes("AddCalamity")
  && containerLootCatalogSource.includes("AddThorium")
  && containerLootCatalogSource.includes("AddFargo")
  && containerLootCatalogSource.includes("Provenance")
  && containerLootCatalogSource.includes("\"Terraria/ShadowChest\"")
  && containerLootCatalogSource.includes("\"Terraria/DarkLance\"")
  && containerLootCatalogSource.includes("\"CalamityMod/AbyssTreasureChest\"")
  && containerLootCatalogSource.includes("\"CalamityMod/RustyChest\"")
  && containerLootCatalogSource.includes("\"CalamityMod/SecurityChest\"")
  && containerLootCatalogSource.includes("\"CalamityMod/Murasama\"")
  && containerLootCatalogSource.includes("MurasamaSecurityChestCondition")
  && containerLootCatalogSource.includes("\"CalamityMod/EffigyOfDecay\"")
  && containerLootCatalogSource.includes("\"CalamityMod/RustyBeaconPrototype\""),
  "Container loot must come from a strict multi-mod catalog instead of a generated-world sample");
assert(itemSourceResolverSource.includes("source.ConditionLocalizationKeys")
  && worldContainerCollectorSource.includes("new SnapshotCondition(key, Language.GetTextValue(key))")
  && russianLocalizationSource.includes("Мурасама находится только в сундуке безопасности лаборатории Биоцентра в Преисподней."),
  "Murasama's 100% Security Chest source must remain scoped to the Underworld Bio-center Arsenal Lab");
assert(exactDropCatalogSource.includes("\"CalamityMod/DivineSwine\"")
  && exactDropCatalogSource.includes("\"CalamityMod/DeliciousMeat\"")
  && exactDropCatalogSource.includes("DeliciousMeatDivineSwineOfferingCondition")
  && exactDropCatalogSource.includes("DeliciousMeatDivineSwineAvailabilityCondition")
  && englishLocalizationSource.includes("The coin is consumed, and the creature transforms into this item.")
  && russianLocalizationSource.includes("Монета будет потрачена, а существо превратится в этот предмет."),
  "Delicious Meat must retain its localized Divine Swine interaction source");
assert(exactDropCatalogSource.includes("\"CalamityMod/LoreCorruption\"")
  && exactDropCatalogSource.includes("\"CalamityMod/LoreEaterofWorlds\"")
  && exactDropCatalogSource.includes("\"CalamityMod/LoreCrimson\"")
  && exactDropCatalogSource.includes("\"CalamityMod/LoreBrainofCthulhu\"")
  && exactDropCatalogSource.includes("ConditionKind.CalamityFirstKill"),
  "Calamity world-evil lore drops hidden from ReportDroprates must retain exact IL-backed sources");
assert(exactShopCatalogSource.includes("\"ThoriumMod/GrimPedestal\"")
  && exactShopCatalogSource.includes("\"ThoriumMod/GrimPedestalCrimson\"")
  && exactShopCatalogSource.includes("ConditionKind.ThoriumTrackerContract"),
  "Thorium's world-evil-selected Grim Pedestal shop variants must retain exact sources");
assert(exactDropCatalogSource.includes("\"CalamityMod/Jackfruit\"")
  && exactDropCatalogSource.includes("\"CalamityMod/Salak\"")
  && exactDropCatalogSource.includes("\"CalamityMod/AcidwoodTreeShaking\"")
  && exactDropCatalogSource.includes("dropRate: 1f / 31f")
  && exactDropCatalogSource.includes("\"CalamityMod/GluttonyBlender\"")
  && exactDropCatalogSource.includes("\"CalamityMod/QualitySlop\"")
  && exactDropCatalogSource.includes("showDropRate: false")
  && npcDropCollectorSource.includes("JournalExactDropCatalog.GetAllWorldDrops()")
  && npcDropCollectorSource.includes("\"world\"")
  && englishLocalizationSource.includes("Can drop while cutting down Acidwood Trees in the Sulphurous Sea.")
  && russianLocalizationSource.includes("Может выпасть при рубке кислотных деревьев в Сернистом море.")
  && englishLocalizationSource.includes("food buff duration in minutes × 0.5%")
  && russianLocalizationSource.includes("длительность пищевого бафа в минутах × 0,5%"),
  "Start-stage Calamity foods must retain their localized non-standard acquisition sources");
assert(exactDropCatalogSource.includes("private static Entry[] GetEntries()")
  && exactDropCatalogSource.includes("Language.ActiveCulture.Name")
  && exactDropCatalogSource.includes("_entriesCultureName")
  && !exactDropCatalogSource.includes("Lazy<Entry[]> Entries"),
  "Localized exact-source names must be rebuilt after the active language changes");
assert(itemSourceResolverSource.includes("NormalizeProfileWorldGenSource")
  && itemSourceResolverSource.includes("NormalizeWorldGenSourceReference(source.SourceReference)")
  && itemSourceResolverSource.includes("reference.SourceName"),
  "Profile world-source names must yield to the current localized exact source for the same reference");
assert(itemSourceResolverSource.includes("string CultureName, int ItemId")
  && itemSourceResolverSource.includes("(profileId, Language.ActiveCulture.Name, itemId)"),
  "Acquisition cards must not reuse localized source data cached under another language");
assert(exactDropCatalogSource.includes("AddVanillaTreeFruits(builders)")
  && exactDropCatalogSource.includes("\"Terraria/Apricot\"")
  && exactDropCatalogSource.includes("\"Terraria/Dragonfruit\"")
  && exactDropCatalogSource.includes("\"Terraria/ForestTreeCutting\"")
  && exactDropCatalogSource.includes("sourceReference: sourceReference")
  && exactDropCatalogSource.includes("includeInSnapshot: true")
  && exactDropCatalogSource.includes("VanillaFruitTreeCuttingCondition")
  && englishLocalizationSource.includes("Can drop while cutting down trees of this type")
  && russianLocalizationSource.includes("Может выпасть при рубке деревьев этого типа"),
  "Vanilla tree fruits must retain localized world-generation cutting sources");
assert(exactDropCatalogSource.includes("ThoriumMod/YewTreeShaking")
  && exactDropCatalogSource.includes("ThoriumMod/SnowyTreeShaking")
  && exactDropCatalogSource.includes("ThoriumMod/DeadTreeShaking")
  && exactDropCatalogSource.includes("ThoriumMod/SpookyTreeShaking")
  && exactDropCatalogSource.includes("ThoriumMod/SakuraTreeShaking")
  && exactDropCatalogSource.includes("CalamityMod/AstralTreeShaking")
  && exactDropCatalogSource.includes("CalamityMod/AstralSnowTreeShaking")
  && exactDropCatalogSource.includes("Mods.ProgressionJournal.UI.CalamitasExhumingCondition")
  && exactDropCatalogSource.includes("ThoriumMod/MeleeThorHammer")
  && exactDropCatalogSource.includes("ThoriumMod/RangedThorHammer")
  && exactDropCatalogSource.includes("ThoriumMod/MagicThorHammer")
  && exactShopCatalogSource.includes("ThoriumMod/ConfusedZombie")
  && exactShopCatalogSource.includes("Terraria/TravellingMerchant")
  && containerLootCatalogSource.includes("ThoriumMod/ScarletChest")
  && containerLootCatalogSource.includes("ThoriumMod/RingofUnity")
  && englishLocalizationSource.includes("one random repellent out of five")
  && russianLocalizationSource.includes("один из пяти случайных репеллентов"),
  "Thorium and Calamity custom tree, conversion, service, and chest sources must remain exported");
assert(exactDropCatalogSource.includes("AddVanillaSpecialDrops(builders)")
  && exactDropCatalogSource.includes("NPCID.WindyBalloon")
  && exactDropCatalogSource.includes("\"Terraria/PaperAirplaneA\"")
  && exactDropCatalogSource.includes("\"Terraria/PaperAirplaneB\"")
  && exactDropCatalogSource.includes("ItemID.Sets.BossBag[item.type]")
  && exactDropCatalogSource.includes("\"Terraria/Arkhalis\"")
  && exactDropCatalogSource.includes("\"Terraria/RedsYoyo\"")
  && exactDropCatalogSource.includes("\"Terraria/ValkyrieYoyo\"")
  && exactDropCatalogSource.includes("ConditionKind.Hardmode"),
  "Vanilla special drops must retain their real Windy Balloon and Hardmode Boss Bag sources");
assert(!itemSourceResolverSource.includes("JournalGeneratedContainerSourceSystem")
  && !itemSourceResolverSource.includes("Main.chest"),
  "Journal UI item sources must not fall back to scanning the current world's chests");
assert(legacyDirectDropAnalyzerSource.includes('"OnKill"')
  && legacyDirectDropAnalyzerSource.includes('"NPCLoot"')
  && legacyDirectDropAnalyzerSource.includes('"OnChatButtonClicked"')
  && legacyDirectDropAnalyzerSource.includes('"RightClick"')
  && legacyDirectDropAnalyzerSource.includes('"OpenBossBag"')
  && legacyDirectDropAnalyzerSource.includes('"PostUpdate"')
  && legacyDirectDropAnalyzerSource.includes('string.Equals(method.Name, "DropLoot"')
  && legacyDirectDropAnalyzerSource.includes("PositiveProbability")
  && legacyDirectDropAnalyzerSource.includes(
    'parameter.ParameterType.FullName != "Terraria.Utilities.UnifiedRandom"')
  && legacyDirectDropAnalyzerSource.includes("nameof(ModTile.RandomUpdate)")
  && legacyDirectDropAnalyzerSource.includes("FindRequiredItemIds")
  && legacyDirectDropAnalyzerSource.includes("AnalyzeInteractionCallbacks")
  && legacyDirectDropAnalyzerSource.includes('string.Equals(method.Name, "OnClick"')
  && legacyDirectDropAnalyzerSource.includes("parameter.ParameterType == typeof(NPC)")
  && legacyDirectDropAnalyzerSource.includes("PassedViaLocal"),
"Legacy direct drops must recover exact NPC, bag, scripted-interaction, chat-reward, and zero-stack probabilities");
assert(journalProfileSystemSource.includes("JournalLegacyDirectDropAnalyzer.PrepareRuntimeCatalog()")
  && legacyDirectDropAnalyzerSource.includes("private static Catalog _runtimeEntries = Catalog.Empty")
  && legacyDirectDropAnalyzerSource.includes("return _runtimeEntries.NpcDrops")
  && legacyDirectDropAnalyzerSource.includes("return _runtimeEntries.ItemDrops")
  && legacyDirectDropAnalyzerSource.includes("ExportEntries.Value.TileDrops")
  && !legacyDirectDropAnalyzerSource.includes("Entries.Value.NpcDrops")
  && !legacyDirectDropAnalyzerSource.includes("Entries.Value.ItemDrops"),
"Journal UI must read a legacy source catalog prepared during mod loading instead of starting discovery on click");
assert(legacyDirectDropAnalyzerSource.includes("GetLoadableMethods(")
  && legacyDirectDropAnalyzerSource.includes("TryGetParameters(")
  && legacyDirectDropAnalyzerSource.includes(
    'Failed to load parameters from'),
"Legacy source discovery must skip methods whose optional assembly signatures cannot be loaded");
assert(itemSourceResolverSource.includes("AppendLegacyDirectNpcSources")
  && itemSourceResolverSource.includes("AppendLegacyDirectItemSources")
  && itemSourceResolverSource.includes("AppendExactDropSources")
  && itemSourceResolverSource.includes("BuildWorldGenSources"),
"Journal UI must combine registered, legacy-direct, and audited exact sources");
assert(itemSourceResolverSource.includes("JournalProfileRegistry.Active.WorldGenSources")
  && itemSourceResolverSource.includes("source.SourceReference is not null")
  && worldContainerCollectorSource.includes('"world-container"'),
"Tile, tree, world interaction, and audited chest sources must share the world-generation presentation path");
assert(itemSourceResolverSource.includes("descriptionValue is LocalizedText localizedText")
  && itemSourceResolverSource.includes("ResolveConditionDescription(localizedText)")
  && itemSourceResolverSource.includes("Mods.ProgressionJournal.ExternalConditions.")
  && itemSourceResolverSource.includes("description.Key[modKeyPrefix.Length..]")
  && russianLocalizationSource.includes(
    "Tier1ArsenalRecipeCondition: Изучите незашифрованную схему"),
"External recipe conditions must retain their source localization key and use available journal translations");
assert(itemSourceResolverSource.includes("ConditionTypeLocalizationKeys")
  && itemSourceResolverSource.includes("KeylessConditionLocalizationKeys")
  && itemSourceResolverSource.includes(
    "FargowiltasSouls.Core.ItemDropRules.Conditions.EModeDropCondition")
  && itemSourceResolverSource.includes(
    "ThoriumMod.Core.ItemDropRules.DropConditions.DownedSkeletronCondition")
  && itemSourceResolverSource.includes(
    "AAModClassic.Utilities.AbstractsLikeDigitalCircus.Items.AAConditions+GoblinsDefated")
  && itemSourceResolverSource.includes(
    '("CalamityMod.DropHelper+LambdaDropRuleCondition", "Drops only on the first kill")')
  && itemSourceResolverSource.includes(
    '"FargowiltasSouls.Core.ItemDropRules.Conditions.RuntimeDropCondition"')
  && russianLocalizationSource.includes("CrescentMoons: Во время серповидной луны")
  && russianLocalizationSource.includes("Revengeance: Режим возмездия")
  && russianLocalizationSource.includes("EMode: Шанс выпадения в режиме Вечности")
  && russianLocalizationSource.includes("DownedSkeletron: Выпадает после победы над Скелетроном"),
"Known keyless condition types from every bundled profile must use journal localization keys");
assert(itemSourceResolverSource.includes("GetRulesForNPCID(npcType, includeGlobalDrops: false)")
  && itemSourceResolverSource.includes("GlobalNpcDropRulesField")
  && itemSourceResolverSource.includes("SelectedItemFromAnyEnemy"),
"Global drops must render once as 'from any enemy' instead of one card per NPC");
assert(exactDropCatalogSource.includes('"AAModClassic/BugSwatter", 0.01f')
  && exactDropCatalogSource.includes('NPCID.Drippler, "AAModClassic/BloodyMary", 0.005f')
  && exactDropCatalogSource.includes('NPCID.EyeofCthulhu, "AAModClassic/CthulhusBlade", 0.25f')
  && exactDropCatalogSource.includes('"AAModClassic/EnergyConduit", 0.03f')
  && exactDropCatalogSource.includes('"AAModClassic/PirateBooty",\n            15f / 64f')
  && exactDropCatalogSource.includes('"AAModClassic/SoulOfSpite",\n            1f / 5f')
  && exactDropCatalogSource.includes('"AAModClassic/EquinoxWorm"')
  && exactDropCatalogSource.includes('"AAModClassic/TerraPrism"'),
"Audited AAMod fallback sources lost an exact chance or tile condition");
assert(exactDropCatalogSource.includes('"HallamBag", "BigEBag", "BegBag"')
  && exactDropCatalogSource.includes("1f / 250f")
  && exactDropCatalogSource.includes("1f / 260f")
  && exactDropCatalogSource.includes("1f / 290f")
  && exactDropCatalogSource.includes("1f / 330f")
  && exactDropCatalogSource.includes("1f / 660f")
  && exactDropCatalogSource.includes("1f / 3300f")
  && exactDropCatalogSource.includes('"AAModClassic/MonochromeApple"')
  && exactDropCatalogSource.includes('"AAModClassic/ExtravagantTerratool"')
  && exactDropCatalogSource.includes('const string furyForger = "AAModClassic/FuryForger"')
  && exactDropCatalogSource.includes('postPlanteraSources, furyForger, 1f / 290f'),
"Developer bag and nested reward probabilities must remain exact across all boss-bag tiers");
const developerWingCatalogSource = exactDropCatalogSource.slice(
  exactDropCatalogSource.indexOf("ConditionBuilder[] developerBagCondition"),
  exactDropCatalogSource.indexOf("ConditionBuilder[] developerPageCondition"));
assert(developerWingCatalogSource.includes("ConditionKind.Hardmode")
  && developerWingCatalogSource.includes('"AAModClassic/BigEWings"')
  && developerWingCatalogSource.includes('"AAModClassic/BigEWingsS"')
  && englishLocalizationSource.includes("AAModClassicBigEWingsSCondition")
  && russianLocalizationSource.includes("AAModClassicBigEWingsSCondition"),
"Developer wing sources must expose their Hardmode and localized Shiny Check conditions");
assert(exactShopCatalogSource.includes('"FazerBag", "ShoxBag", "BegBag"')
  && exactShopCatalogSource.includes('goblinSlayer, "GoblinSlayersHelmet"')
  && exactShopCatalogSource.includes('"OldOneCharm"')
  && exactShopCatalogSource.includes('"EnergyConduit"')
  && exactShopCatalogSource.includes('"AAModClassic/Samurai"')
  && exactShopCatalogSource.includes('"RoninPotion"')
  && exactShopCatalogSource.includes('"LuckyCracker"')
  && exactShopCatalogSource.includes('"AAModClassic/Mushman"')
  && exactShopCatalogSource.includes('"GrandHealingPotion", "GrandManaPotion"')
  && exactShopCatalogSource.includes('"TheBigOne"')
  && exactShopCatalogSource.includes("ConditionKind.CustomCurrency")
  && exactShopCatalogSource.includes("AAModClassicDefenderMedalShopCondition")
  && exactShopCatalogSource.includes("AAModClassicMartianCreditShopCondition")
  && englishLocalizationSource.includes("Old One's Army item purchased with Defender Medals")
  && englishLocalizationSource.includes("Martian Madness item purchased with Martian Credits")
  && exactShopCatalogSource.includes("GetAllSources()")
  && exactShopCatalogSource.includes('"wall-of-flesh"')
  && exactShopCatalogSource.includes('"plantera"')
  && exactShopCatalogSource.includes('"moon-lord"')
  && !exactShopCatalogSource.includes("Price")
  && !exactShopCatalogSource.includes("ShopName")
  && !shopSourceModelSource.includes("Price")
  && !shopSourceModelSource.includes("ShopName")
  && !journalUiStateSource.includes("shop.Price")
  && !journalUiStateSource.includes("shop.ShopName")
  && itemSourceResolverSource.includes("JournalExactShopCatalog.GetSources(itemId)"),
"Dynamic ModifyActiveShop items must keep their exact seller and gate without inventing a price or shop label");
assert(exactDropCatalogSource.includes('"AAModClassic/LuckyCalmingPotion"')
  && exactDropCatalogSource.includes('"AAModClassic/LuckyWrathPotion"')
  && exactDropCatalogSource.includes('sourceReference: "Terraria/Pots"')
  && exactDropCatalogSource.includes("AAModClassicLuckyPotionPotCondition")
  && englishLocalizationSource.includes("while Stripeman's Lucky Shirt is equipped")
  && russianLocalizationSource.includes("пока надета Счастливая рубашка Страйпмена"),
"AAModClassic Lucky Potions must expose their conditional pot-drop source");
assert(exactDropCatalogSource.includes('"AAModClassic/Carrot"')
  && exactDropCatalogSource.includes('sourceReference: "AAModClassic/Carrot_Tile"')
  && exactDropCatalogSource.includes('"AAModClassic/TheLifeAndEpicAdventuresOfAnubisTheWonderDogSpecialEdition"')
  && exactDropCatalogSource.includes('sourceReference: "AAModClassic/AnubisBookExchange"')
  && englishLocalizationSource.includes("Grows naturally on surface grass in Hardmode")
  && russianLocalizationSource.includes("Отдайте ему книгу"),
"Remaining AAModClassic source gaps must expose their code-driven world interactions");
assert(exactDropCatalogSource.includes('"Terraria/WaterBolt"')
  && exactDropCatalogSource.includes('sourceReference: "Terraria/Books"')
  && exactDropCatalogSource.includes("VanillaDungeonBooksCondition")
  && exactDropCatalogSource.includes('"ThoriumMod/ManaBerry"')
  && exactDropCatalogSource.includes("ThoriumManaBerryPlantCondition")
  && exactDropCatalogSource.includes('"ThoriumMod/WaterChestnut"')
  && exactDropCatalogSource.includes("ThoriumWaterChestnutPlantCondition")
  && englishLocalizationSource.includes("Generated as a special blue book")
  && russianLocalizationSource.includes("особая синяя книга"),
"World-generation tile sources must retain their exact biome, growth, and progression conditions");
assert(itemSourceResolverSource.includes("MergeWorldGenSourceGroup")
  && itemSourceResolverSource.includes("source.SourceItemId.HasValue")
  && itemSourceResolverSource.includes("source.ConditionIdentities[index]")
  && itemSourceResolverSource.includes("DistinctBy(static condition => condition.Identity")
  && itemSourceResolverSource.includes("NormalizeProfileWorldGenSource(source, referenceCandidates, exactSourceModels)")
  && itemSourceResolverSource.includes("candidate.Conditions.Count == source.Conditions.Count")
  && itemSourceResolverSource.includes("exactSource.Conditions")
  && itemSourceResolverSource.includes("GetExactConditionIdentity")
  && itemSourceResolverSource.includes("conditionIdentities: source.Conditions.Select")
  && itemSourceResolverSource.includes("JournalLocalizedText.CreateKeyIdentity")
  && localizedTextSource.includes("CreateKeyIdentity(Key, Arguments.Select")
  && localizedTextSource.includes('? $"key:{key}"')
  && itemSourceResolverSource.includes("NormalizeProfileWorldGenSource")
  && itemSourceResolverSource.includes("source.SourceReference")
  && itemSourceResolverSource.includes("NormalizeWorldGenSourceReference")
  && exactDropCatalogSource.includes("JournalLocalizedText.FromKey(sourceLocalizationKey)")
  && exactDropCatalogSource.includes("ResolveConditionArguments(condition)")
  && exactDropCatalogSource.includes('"Terraria/CrimsonRod"')
  && exactDropCatalogSource.includes("VanillaCrimsonHeartLocationCondition")
  && npcDropCollectorSource.includes("Args: [.. condition.Arguments,]")
  && !itemSourceResolverSource.includes("exactSourceReferences.Contains")
  && localizedTextSource.includes("TryResolveFallback"),
"Profile and runtime world-container records must merge into one condition-rich source card");
assert(journalUiStateSource.includes("if (conditionIndex > 0)")
  && journalUiStateSource.includes("top += 4f;")
  && !journalUiStateSource.includes("JournalConditionDivider")
  && !journalUiStateSource.includes('string.Join(" • ", conditions)'),
"Independent source conditions must use separate lines with a small gap and no decorative divider");
assert(!acquisitionVisualsSource.includes("HardmodeTexturePath")
  && !acquisitionVisualsSource.includes("AddHardmodeToken")
  && acquisitionVisualsSource.includes("IsHardmodeOnlyCondition")
  && journalUiStateSource.includes("JournalUiTheme.GetConditionTextColor(JournalAcquisitionVisuals.IsHardmodeCondition(condition))")
  && panelThemeSource.includes("hardmode ? new Color(235, 91, 91) : new Color(238, 204, 94)"),
"Hardmode conditions must use canonical red text instead of an achievement icon");
assert(acquisitionVisualsSource.includes("return new JournalConditionVisuals([], normalizedConditions)")
  && !acquisitionVisualsSource.includes("TryCreateConditionTokens")
  && !journalUiStateSource.includes("visuals.Tokens"),
"All framed acquisition conditions must remain text instead of being replaced by token subcards");
assert(journalUiStateSource.includes("JournalArmorSetOverviewResolver.GetPrepared(profile.Id, stageId, classId)")
  && !journalUiStateSource.includes("GetEntriesForArmorSetOverview(")
  && !journalUiStateSource.includes("JournalArmorSetOverviewResolver.Resolve(")
  && journalProfileSystemSource.includes("JournalArmorSetOverviewResolver.Prepare()")
  && journalRepositorySource.includes("CreateAllClassStageEntries")
  && armorSetOverviewResolverSource.includes("ResolveArmorSetClassIds")
  && armorSetOverviewResolverSource.includes("variantClassIds.IntersectWith(itemClassIds)")
  && armorSetOverviewResolverSource.includes(".Where(match => match.ClassIds.Contains(classId))")
  && armorSetOverviewResolverSource.includes("if (!AppliesToClass(indexedEntry.Entry, classId))"),
"Armor sets must be prepared before gameplay, then read by the UI after class intersection");
assert(armorSetOverviewResolverSource.includes(".DistinctBy(static variant => variant.Key)")
  && armorSetOverviewResolverSource.includes("match.Anchor.Index < currentEntryCount")
  && armorSetOverviewResolverSource.includes("DuplicatesKnownVanillaSet")
  && armorSetOverviewResolverSource.includes("itemId >= ItemID.Count"),
"Identical armor definitions from known and runtime detectors must collapse to one displayed variant");
assert(journalRepositorySource.includes("earlierArmorEntries")
  && journalRepositorySource.includes("profile.GetStageIndex(evaluation.StageId) < currentStageIndex")
  && armorSetOverviewResolverSource.includes("entries.Take(currentEntryCount)")
  && armorSetOverviewResolverSource.includes("currentItemIds")
  && armorSetOverviewResolverSource.includes("!currentItemIds.Contains(head.type)"),
"Armor sets may use earlier factual pieces for grouping without leaking old equipment into the current stage");
assert(armorSetOverviewResolverSource.includes("RemoveShimmerCompatibilityPermutations(modMatches)")
  && armorSetOverviewResolverSource.includes("TryResolveCartesianShimmerVariants")
  && armorSetOverviewResolverSource.includes("AreShimmerVariants")
  && armorSetOverviewResolverSource.includes("ItemID.Sets.ShimmerTransformToItem"),
"Cartesian armor compatibility permutations must collapse through machine-readable shimmer variants");
const baseArmorSet = [100, 200, 300];
const shimmerArmorSet = [101, 201, 301];
const compatibleArmorSets = [0, 1].flatMap(headIndex =>
  [0, 1].flatMap(bodyIndex =>
    [0, 1].map(legIndex => [
      [baseArmorSet[0], shimmerArmorSet[0]][headIndex],
      [baseArmorSet[1], shimmerArmorSet[1]][bodyIndex],
      [baseArmorSet[2], shimmerArmorSet[2]][legIndex]
    ])));
const displayedArmorSets = [0, 1].map(variantIndex => [
  [baseArmorSet[0], shimmerArmorSet[0]].sort((left, right) => left - right)[variantIndex],
  [baseArmorSet[1], shimmerArmorSet[1]].sort((left, right) => left - right)[variantIndex],
  [baseArmorSet[2], shimmerArmorSet[2]].sort((left, right) => left - right)[variantIndex]
]);
assert.equal(compatibleArmorSets.length, 8,
  "The fixture must represent every combination accepted by a compatibility hook");
assert.deepEqual(displayedArmorSets, [baseArmorSet, shimmerArmorSet],
  "Two complete shimmer-linked armor sets must render as two cards, not eight mixed permutations");
assert(armorSetOverviewResolverSource.includes("GroupModArmorSetFamilies(canonicalModMatches)")
  && armorSetOverviewResolverSource.includes("ResolveModArmorSetClaims")
  && armorSetOverviewResolverSource.includes("left.ClaimKeys.Overlaps(right.ClaimKeys)")
  && armorSetOverviewResolverSource.includes("left.Family.ItemIds.Any(right.Family.ItemIds.Contains)")
  && armorSetOverviewResolverSource.includes("HaveMatchingArmorSetBonus"),
"Alternatives accepted by the same armor hook must form one family only when they share a piece");
const groupClaimedArmorSets = matches => {
  const remaining = [...matches];
  const families = [];
  while (remaining.length > 0) {
    const family = [remaining.pop()];
    for (let index = remaining.length - 1; index >= 0; index--) {
      const candidate = remaining[index];
      if (!family.some(match =>
        match.claims.some(claim => candidate.claims.includes(claim))
        && match.items.some(item => candidate.items.includes(item))
        && match.bonus === candidate.bonus)) {
        continue;
      }

      family.push(candidate);
      remaining.splice(index, 1);
      index = remaining.length;
    }
    families.push(family);
  }
  return families;
};
const iceHat = 400;
const wizardRobes = [500, 501, 502, 503, 504, 505, 506, 507];
const blizzardArmorSets = wizardRobes.map(robe => ({
  items: [iceHat, robe],
  claims: ["item:CalamityFables.IceHat"],
  bonus: "IceHat"
}));
const blizzardFamilies = groupClaimedArmorSets(blizzardArmorSets);
assert.equal(blizzardFamilies.length, 1,
  "One mod hat accepting eight robes must render as one armor family");
assert.equal(blizzardFamilies[0].length, 8,
  "The Blizzard armor family must retain every accepted robe variant");
assert.equal(groupClaimedArmorSets([
  { items: baseArmorSet, claims: ["global:compatibility"], bonus: "compatibility" },
  { items: shimmerArmorSet, claims: ["global:compatibility"], bonus: "compatibility" }
]).length, 2,
"Separate complete sets must not merge merely because one global hook accepts both");
assert.equal(groupClaimedArmorSets([
  { items: [iceHat, 600], claims: ["item:shared"], bonus: "first" },
  { items: [iceHat, 601], claims: ["item:shared"], bonus: "second" }
]).length, 2,
"One hook must keep shared-piece configurations separate when their set bonuses differ");
assert(vanillaArmorRepositorySource.includes(
    'Set("frostArmorRangedHardmodeEntry", JournalItemCategory.Armor, CombatClass.Ranged')
  && vanillaArmorRepositorySource.includes(
    'Set("frostArmorHardmodeEntry", JournalItemCategory.Armor, CombatClass.Melee'),
"Frost armor must remain a melee/ranged hybrid set");
assert(vanillaArmorRepositorySource.includes(
    'EventSet("dd2ArmorPostOneMechBoss", JournalItemCategory.Armor, CombatClass.Summoner')
  && vanillaArmorRepositorySource.includes(
    'EventSet("dd2ArmorPostGolem", JournalItemCategory.Armor, CombatClass.Summoner'),
"Grouped Old One's Army armor variants must remain detectable as complete armor sets");
assert(profileStorageSource.includes(
    "source.Conditions.Select(static condition => condition.Resolve())")
  && journalUiStateSource.includes("fishingSource.Conditions")
  && !journalUiStateSource.includes(
    "fishingSource.Conditions.Select(static condition => condition.Resolve())"),
"Fishing localization expressions must be resolved while profiles are assembled, not while a card is rendered");
assert(containerLootCatalogSource.includes('"AAModClassic/RomulusTazesaber"')
  && containerLootCatalogSource.includes('"AAModClassic/CharmOfDesire"')
  && containerLootCatalogSource.includes('"AAModClassic/DragonsPike"')
  && containerLootCatalogSource.includes('"AAModClassic/BogBomb"')
  && containerLootCatalogSource.includes('"AAModClassic/SingularityCannon"'),
"AAMod world-generation chests must keep their exact audited loot entries");
for (const heavyResolver of [
  "JournalFishingSourceResolver.",
  "JournalTownNpcAvailabilityResolver.",
  "JournalNpcSpawnAvailabilityResolver."
]) {
  assert(!itemSourceResolverSource.includes(heavyResolver),
    `Journal UI must not lazily execute ${heavyResolver}`);
}
assert(fishingResolverSource.includes("JournalRuntimeProgressionScenarios")
  && townNpcResolverSource.includes("JournalRuntimeProgressionScenarios"),
"Fishing and town NPC probes must share the progression scenario model");
assert(worldStateIsolationSource.includes("ComprehensiveScenarios")
  && worldStateIsolationSource.includes("\"drunkWorld\"")
  && worldStateIsolationSource.includes("\"getGoodWorld\"")
  && worldStateIsolationSource.includes("\"remixWorld\"")
  && worldStateIsolationSource.includes("\"zenithWorld\"")
  && worldStateIsolationSource.includes("new(\"Afternoon\", GameModeID.Normal, Time: 36000d)")
  && worldStateIsolationSource.includes("Main.time = _time;")
  && worldStateIsolationSource.includes("WorldGen.crimson = _crimson;"),
"World-state isolation must cover and restore difficulty, time, world evil, and special seeds");
assert(dropRuleReporterSource.includes(
  "JournalWorldStateIsolation.ComprehensiveScenarios")
  && dropRuleReporterSource.includes(".DistinctBy(BuildIdentity)"),
"Drop reporting must union machine data across isolated world variants");
assert(dropRuleReporterSource.includes("collect(Main.ItemDropsDB, scenarios[0], completed);")
  && dropRuleReporterSource.includes("!registered.Contains((drop.SourceType, drop.Source, drop.Item))"),
"Late registrations must only supplement missing drops, never override scenario-specific evidence");
const registrationStart = dropRuleReporterSource.indexOf("List<SnapshotDrop> CollectScenario(");
const registration = dropRuleReporterSource.slice(registrationStart);
const registrationSteps = [
  "progression.Reset();",
  "JournalWorldStateIsolation.ApplyScenario(scenario);",
  "new ItemDropDatabase()",
  "Main.ItemDropsDB = database;",
  "database.Populate();",
  "collect(database, scenario, result);",
  "finally",
  "Main.ItemDropsDB = original;"
].map(step => registration.indexOf(step));
assert(registrationStart >= 0 && registrationSteps.every((index, i) =>
  index >= 0 && (i === 0 || index > registrationSteps[i - 1])),
"Every scenario must register its own loot before reporting any source");
assert(fishingResolverSource.includes("JournalWorldStateIsolation.ApplyNeutralBaseline()")
  && fishingResolverSource.includes("WorldGen.crimson = world.Crimson;")
  && fishingResolverSource.includes("WorldGen.crimson = true;"),
"Fishing probes must set their own world identity instead of inheriting the export world");
assert(fishingResolverSource.includes("contexts[variantContext with { RightShore = true }] = randomSeedCount;")
  && fishingResolverSource.includes("context.RightShore ? Main.maxTilesX - distance : distance")
  && fishingResolverSource.includes("Mods.ProgressionJournal.UI.FishingBiomeOneShore"),
"Fishing probes must cover both coasts and distinguish catches observed on only one shore");
assert(townNpcResolverSource.includes("JournalWorldStateIsolation.ApplyNeutralWorldIdentity()")
  && townNpcResolverSource.includes("static _ => WorldGen.crimson = true")
  && townNpcResolverSource.includes("static _ => Main.time = 36000d")
  && townNpcResolverSource.includes("Main.time = 0d;")
  && townNpcResolverSource.includes("SetIdentityFlag(\"noTrapsWorld\", true)"),
"Town NPC and shop probes must cover isolated world identities and time windows");
assert(worldStateIsolationSource.includes("SetOreTiers(alternate: false)")
  && worldStateIsolationSource.includes("WorldGen.SavedOreTiers.Gold) = _ores;")
  && townNpcResolverSource.includes("JournalWorldStateIsolation.SetOreTiers(alternate: true)"),
"Shop probes must test both ore sets and restore the actual world tiers");
const npcSpawnResolverSource = fs.readFileSync(
  path.join(root, "Data", "Resolvers", "JournalNpcSpawnAvailabilityResolver.cs"),
  "utf8").replaceAll("\r\n", "\n");
const staticNpcSpawnConditionResolverSource = fs.readFileSync(
  path.join(root, "Data", "Resolvers", "JournalStaticNpcSpawnConditionResolver.cs"),
  "utf8");
assert(!fishingResolverSource.includes("Main.worldID")
  && !townNpcResolverSource.includes("Main.worldID")
  && !npcSpawnResolverSource.includes("Main.worldID"),
"Runtime probe caches must be keyed by profile and mod versions, not by the active world");
assert(npcSpawnResolverSource.includes("modNpc.SpawnChance(spawnInfo)"),
  "Enemy availability does not execute ModNPC.SpawnChance");
assert(npcSpawnResolverSource.includes("ModContent.GetContent<ModNPC>()"),
  "Enemy availability must enumerate ModNPC through the public content API");
assert(npcSpawnResolverSource.includes("globalNpc.EditSpawnPool(pool, spawnInfo)"),
  "Enemy availability does not execute GlobalNPC.EditSpawnPool");
assert(npcSpawnResolverSource.includes("ModContent.GetContent<GlobalNPC>()")
  && npcSpawnResolverSource.includes("OverridesGlobalNpcMethod")
  && !npcSpawnResolverSource.includes("EditSpawnPoolHookField"),
"Enemy availability must enumerate EditSpawnPool globals through the public content API");
assert(npcSpawnResolverSource.includes("globalNpc.EditSpawnRate(player, ref spawnRate, ref maxSpawns)"),
  "Enemy availability diagnostics do not inspect GlobalNPC.EditSpawnRate");
assert(npcSpawnResolverSource.includes("NPCLoader.ChooseSpawn(spawnInfo)"),
  "Enemy availability does not execute the final modded spawn selector");
assert(npcSpawnResolverSource.includes("ProbeGameModes")
  && npcSpawnResolverSource.includes("GameModeID.Normal")
  && npcSpawnResolverSource.includes("GameModeID.Expert")
  && npcSpawnResolverSource.includes("GameModeID.Master")
  && npcSpawnResolverSource.includes("gameMode != GameModeID.Normal")
  && npcSpawnResolverSource.includes("Main.GameMode = state.GameMode;"),
"Enemy availability must probe every difficulty while limiting expensive full spawns to Normal");
assert(npcSpawnResolverSource.includes("JournalWorldStateIsolation.IdentityScenarios")
  && npcSpawnResolverSource.includes("ApplyWorldIdentityScenario(worldScenario)")
  && npcSpawnResolverSource.includes("worldScenarioIndex != 0"),
"Enemy availability must union special-world spawn rules without repeating full vanilla spawns");
assert(npcSpawnResolverSource.includes(
  "JournalWorldStateIsolation.ApplyNeutralWorldIdentity();")
  && npcSpawnResolverSource.includes("Main.time = 0d;")
  && !npcSpawnResolverSource.includes(
    "private static void ResetWorldScenario(Catalog catalog)\n    {\n        JournalWorldStateIsolation.ApplyNeutralBaseline();"),
"Spawn context reset must neutralize world identity without erasing the applied progression stage");
assert(snapshotExporterClassificationSource.includes("npcSpawnProbe.GameModes.ToList()")
  && snapshotExporterClassificationSource.includes("npcSpawnProbe.WorldScenarios.ToList()")
  && snapshotExporterClassificationSource.includes("World isolation:"),
"Fresh snapshots must expose the executed difficulty and world-state matrices for verification");
assert(npcSpawnResolverSource.includes("Main.moonPhase = 0;")
  && npcSpawnResolverSource.includes("Main.moonPhase = state.MoonPhase;")
  && englishLocalizationSource.includes("NpcSpawnFullMoon: Full moon"),
"Full-moon enemies must be probed explicitly without inheriting or leaking the export world's moon phase");
assert(npcSpawnResolverSource.includes("EquivalentWorldVariantGroups")
  && npcSpawnResolverSource.includes("NPCID.GiantShelly")
  && npcSpawnResolverSource.includes("NPCID.Salamander9"),
"World-selected cavern NPC variants must share exact vanilla spawn-stage evidence");
assert(npcSpawnResolverSource.includes("ObserveVanillaInvasionMembers(catalog, context)")
  && npcSpawnResolverSource.includes("NPCID.Sets.BelongsToInvasionGoblinArmy")
  && npcSpawnResolverSource.includes("NPCID.Sets.BelongsToInvasionFrostLegion")
  && npcSpawnResolverSource.includes("NPCID.Sets.BelongsToInvasionPirate")
  && npcSpawnResolverSource.includes("NPCID.Sets.BelongsToInvasionMartianMadness")
  && npcSpawnResolverSource.includes(
    "npcType is not (NPCID.GoblinSummoner or NPCID.ShadowFlameApparition)")
  && npcSpawnResolverSource.match(/!context\.Invasion && IsOrdinaryNpc/g)?.length >= 2
  && npcSpawnResolverSource.includes("Main.invasionX = x;")
  && !npcSpawnResolverSource.includes("Main.invasionX = Main.spawnTileX;"),
"Vanilla invasion membership and stages must not depend on the export world's spawn point or random spawn selection");
assert(snapshotExporterClassificationSource.includes("\"AAModClassic/ZeroAwakenedBox\"")
  && snapshotExporterClassificationSource.includes("\"AAModClassic/ZeroBox\"")
  && snapshotExporterClassificationSource.includes("\"AAModClassic/BrokenCode\"")
  && snapshotExporterClassificationSource.includes("ingredients.TrueForAll(recipe.Ingredients.Contains)")
  && snapshotExporterClassificationSource.includes("recipe.Conditions.Add(expertMode)")
  && snapshotExporterClassificationSource.includes(
    "\"Terraria.GameContent.ItemDropRules.Conditions+IsExpert\""),
"AA's load-time Expert-only Zero Awakened Box recipe must remain in snapshots with exact difficulty evidence");
assert(npcSpawnResolverSource.includes("NPC.SpawnNPC()"),
  "Enemy availability does not observe the full vanilla spawn pipeline");
assert(npcSpawnResolverSource.includes("TryInferSimpleHardmodeSkyAvailability")
  && staticNpcSpawnConditionResolverSource.includes("JournalLegacyDirectDropAnalyzer.GetReferencedMembers")
  && staticNpcSpawnConditionResolverSource.includes("SpawnConditionSkyField"),
"Simple Hardmode sky enemies must retain source-backed availability when runtime spawning cannot observe them");
assert(npcSpawnResolverSource.includes("DefaultSpawnRateField?.SetValue(null, 1)")
  && npcSpawnResolverSource.includes("FocusedFullSpawnSeedCount"),
"Vanilla spawn probing must bypass the spawn-timer roll and sample the real selector");
assert(npcSpawnResolverSource.includes("Array.Empty<GlobalNPC>()")
  && npcSpawnResolverSource.includes("previousEditSpawnRateHooks"),
"Full vanilla spawn probing must suppress and restore frequency-only GlobalNPC hooks");
assert(npcSpawnResolverSource.includes("class SpawnArena")
  && npcSpawnResolverSource.includes("spawnArena.Restore()"),
"Vanilla spawn probing must provide and restore valid temporary tile geometry");
assert(npcSpawnResolverSource.includes("tile.LiquidAmount = byte.MaxValue")
  && npcSpawnResolverSource.includes("tile.LiquidType = LiquidID.Water")
  && npcSpawnResolverSource.includes("context.Water"),
"Aquatic vanilla NPC probing must provide real temporary water tiles");
assert(npcSpawnResolverSource.includes("ObserveFullSpawnInTemporaryArena")
  && npcSpawnResolverSource.includes("finally\n        {\n            spawnArena.Restore();")
  && npcSpawnResolverSource.includes("_originalTiles.Clear();"),
"Every temporary full-spawn arena must restore terrain and liquid immediately");
assert(npcSpawnResolverSource.includes("GetEnvironmentDepths")
  && npcSpawnResolverSource.includes("VanillaProgressionStages"),
"Vanilla spawn probing must combine biome depths and progression changes");
assert(!npcSpawnResolverSource.includes("NpcSpawnAvailabilityUnknown"),
  "Technical unknown diagnostics must not be shown in the player UI");
assert(npcSpawnResolverSource.includes("ModContent.GetContent<ModBiome>()"),
  "ModBiome scenarios are missing from enemy availability");
assert(npcSpawnResolverSource.includes("environment.IsAvailable?.Invoke()")
  && npcSpawnResolverSource.includes("static () => NPC.downedBoss2"),
"Synthetic Meteorite scenarios must not exist before the world-evil boss creates the biome");
assert(npcSpawnResolverSource.includes("DD2Event.Ongoing")
  && npcSpawnResolverSource.includes("Main.invasionType")
  && npcSpawnResolverSource.includes("Main.pumpkinMoon"),
"Event scenarios are incomplete in enemy availability");
assert(npcSpawnResolverSource.includes("CreateCustomEventFlags")
  && npcSpawnResolverSource.includes("field.Name.Contains(\"Ongoing\""),
"Mod event flags are not included in enemy availability scenarios");
assert(npcSpawnResolverSource.includes("static () => false"),
  "Unstructured mod event flags must remain unknown instead of inventing an early stage");
assert(npcSpawnResolverSource.includes("JournalRuntimeProgressionScenarios"),
  "Enemy availability does not use the shared progression scenarios");
assert(npcSpawnResolverSource.includes("var player = CreateProbePlayer()")
  && npcSpawnResolverSource.includes("PlayerLoaderSetupPlayerMethod?.Invoke")
  && npcSpawnResolverSource.includes("player.ResetEffects()")
  && npcSpawnResolverSource.includes("player.statLifeMax2 = 500;"),
"Enemy availability must isolate spawn-rate hooks from the live player's ModPlayer effects");
assert(npcSpawnResolverSource.includes("CreateLegacyBiomeFlags")
  && npcSpawnResolverSource.includes("LegacyBiomeFlags.ByEnvironment.TryGetValue")
  && npcSpawnResolverSource.includes("JournalLegacyDirectDropAnalyzer.GetReferencedMembers(isBiomeActive)")
  && npcSpawnResolverSource.includes("var stageEvidence = contexts.ToArray()"),
"NPC spawn probes must activate legacy ModPlayer biome flags and retain progression gates observed inside ModBiome contexts");
assert(npcSpawnResolverSource.includes("RecordFailure(catalog")
  && npcSpawnResolverSource.includes("JournalNpcSpawnProbeDiagnostics"),
"NPC probe failures must remain visible in snapshot diagnostics");
assert(npcSpawnResolverSource.includes("PositiveSpawnChanceTypes")
  && npcSpawnResolverSource.includes("ChosenSpawnTypes")
  && npcSpawnResolverSource.includes("FullSpawnTypes")
  && npcSpawnResolverSource.includes("FullSpawnAttemptCount")
  && npcSpawnResolverSource.includes("FullSpawnSuccessfulAttemptCount")
  && npcSpawnResolverSource.includes("FullSpawnContextDetails")
  && npcSpawnResolverSource.includes("SpawnRateBlockedContextCount"),
"NPC probe stages must expose measurable runtime diagnostics");
assert(!npcSpawnResolverSource.includes("NPCLoader.EditSpawnRate(player, ref spawnRate, ref maxSpawns);"),
  "A frequency-only GlobalNPC.EditSpawnRate hook must not gate availability probes");
const exactPoolIndex = npcSpawnResolverSource.indexOf("ObserveExactSpawnPool(catalog, spawnInfo, context);");
assert(exactPoolIndex >= 0 && exactPoolIndex < npcSpawnResolverSource.indexOf(
  "ObserveChosenSpawn(catalog, spawnInfo, context, pool);")
  && exactPoolIndex < npcSpawnResolverSource.indexOf("ObserveFullSpawnInTemporaryArena(catalog, spawnArena, player, context);"),
"Per-NPC spawn APIs must run before the isolated full-spawn probe");
assert(npcSpawnResolverSource.includes("!first.OnlyFinalDraw")
  && npcSpawnResolverSource.includes("pool.GetValueOrDefault(selected)")
  && npcSpawnResolverSource.includes("const int seedCount = 8;"),
"Random or unconfirmed spawn pools must keep the supplemental selection probes");
const progressionScenarioSource = fs.readFileSync(
  path.join(root, "Data", "Resolvers", "JournalRuntimeProgressionScenarios.cs"),
  "utf8");
assert(npcSpawnResolverSource.includes(".Select(progression.GetSpawnVariantIndices)")
  && progressionScenarioSource.includes('is "mod-flag" or "vanilla-flag" or "npc"'),
"NPC spawn probes must preserve every distinct applied progression variant");
assert(progressionScenarioSource.includes("\"vanilla:downedMechBossAny\"")
  && progressionScenarioSource.includes("ApplyDerivedVanillaFlags"),
"Derived Terraria progression flags are not reproduced by runtime scenarios");
assert(progressionScenarioSource.includes("AddIsolationAccessors")
  && progressionScenarioSource.includes("IsProgressionFlagName"),
"Runtime scenarios do not isolate progression flags from the current world");
assert(progressionScenarioSource.includes("BuildNpcKillCountAccessors")
  && progressionScenarioSource.includes("Main.BestiaryTracker.Kills.SetKillCountDirectly")
  && progressionScenarioSource.includes('case "npc"'),
"Runtime scenarios must apply NPC defeat progression to the currently active Bestiary");
assert(progressionScenarioSource.includes("BuildModNpcKillCountIsolation")
  && progressionScenarioSource.includes("ModContent.GetContent<ModNPC>()")
  && progressionScenarioSource.includes("ResetModNpcKillCountIsolation")
  && townNpcResolverSource.includes("progression.ResetModNpcKillCountIsolation();"),
"Shop probes must clear every relevant mod NPC kill count before testing dynamic shop gates");
const snapshotExporterSource = fs.readFileSync(
  path.join(root, "Commands", "ExportProgressionSnapshotCommand.cs"),
  "utf8");
const snapshotCollectorDirectory = path.join(root, "Data", "Snapshots", "Collectors");
const snapshotNpcDropCollectorSource = fs.readFileSync(
  path.join(snapshotCollectorDirectory, "JournalSnapshotNpcDropCollector.cs"),
  "utf8");
const snapshotShopCollectorSource = fs.readFileSync(
  path.join(snapshotCollectorDirectory, "JournalSnapshotShopCollector.cs"),
  "utf8");
const snapshotFishingCollectorSource = fs.readFileSync(
  path.join(snapshotCollectorDirectory, "JournalSnapshotFishingCollector.cs"),
  "utf8");
const snapshotNpcAvailabilityCollectorSource = fs.readFileSync(
  path.join(snapshotCollectorDirectory, "JournalSnapshotNpcAvailabilityCollector.cs"),
  "utf8");
assert(snapshotExporterSource.includes("Fishing = JournalSnapshotFishingCollector.Collect("),
  "Runtime fishing observations are not exported to snapshot.json");
assert(snapshotExporterSource.includes("JournalSnapshotNpcAvailabilityCollector.Collect(")
  && snapshotExporterSource.includes("NpcAvailability = npcAvailability")
  && snapshotExporterSource.includes("NpcSpawnProbe = new SnapshotNpcSpawnProbe")
  && snapshotExporterSource.includes("string GetStageId(int stageIndex)"),
  "Runtime NPC availability is not exported to snapshot.json");
assert(snapshotNpcDropCollectorSource.includes("includeGlobalDrops: false")
  && snapshotNpcDropCollectorSource.includes("\"Terraria/GlobalNPCDrops\""),
"Global NPC drops must be exported once instead of being duplicated for every NPC");
assert(snapshotNpcDropCollectorSource.includes("ContainsEquivalentDrop"),
"Exact IL-derived NPC drops must not duplicate equivalent runtime drops");
const itemCollectionIndex = snapshotExporterSource.indexOf(
  "var items = itemIds.Select(CreateItem).ToList()");
const npcDropCollectionIndex = snapshotExporterSource.indexOf(
  "JournalSnapshotNpcDropCollector.Collect(");
assert(itemCollectionIndex >= 0
    && npcDropCollectionIndex >= 0
    && itemCollectionIndex < npcDropCollectionIndex,
"Item classification probes must run before drop reporting because mod drop rules can observe probe state");
assert(snapshotExporterSource.includes("public int Version { get; set; } = 12")
  && snapshotExporterSource.includes("List<JournalLocalizedText> Conditions")
  && snapshotExporterSource.includes("List<string>? CurrencyItems = null")
  && snapshotShopCollectorSource.includes("CustomCurrencyManager.TryGetCurrencySystem")
  && snapshotShopCollectorSource.includes("currencySystem.Accepts("),
"The snapshot schema must preserve fishing conditions and custom shop currencies");
assert(snapshotExporterSource.includes("KnownSourceItems = CreateKnownSourceItems(itemIds)")
  && snapshotExporterSource.includes("JournalExactDropCatalog.GetAllSources()")
  && snapshotExporterSource.includes("JournalContainerLootCatalog.GetAllDrops()"),
  "Snapshot source-gap coverage must include the runtime acquisition catalogs");
assert(snapshotExporterSource.includes("StartingItems = startingItems")
  && snapshotExporterSource.includes("PlayerLoader.GetStartingItems(player, [])"),
"Snapshot export and profile generation must preserve mod-provided starting items");
assert(snapshotExporterSource.includes("GetNestedDropConditions(condition)")
  && snapshotExporterSource.includes("GetConditionCombination(condition, nestedConditions.Count)")
  && snapshotExporterSource.includes("List<SnapshotCondition>? Conditions = null"),
"Snapshot export must preserve nested all/any drop conditions");
assert(snapshotExporterSource.includes("ProgressionNeutralEnvironmentValues")
  && snapshotExporterSource.includes("IsEnvironmentMember(value.Field)")
  && snapshotExporterSource.includes('new SnapshotConditionFact("environment", value)'),
"Snapshot conditions must preserve direct enum evidence for standard environment selectors");
assert(snapshotExporterSource.includes("JournalSnapshotTileDropCollector.Collect(")
  && tileDropCollectorSource.includes('"KillTile_GetItemDrops"')
  && tileDropCollectorSource.includes("modTile.GetItemDrops")
  && tileDropCollectorSource.includes("GetRegisteredFrames(type, registered)")
  && tileDropCollectorSource.includes("frames.Concat(GetVanillaFrames(type))")
  && tileDropCollectorSource.includes("JournalWorldStateIsolation.SetOreTiers(")
  && tileDropCollectorSource.includes("original.Restore(tile)")
  && tileDropCollectorSource.includes("Main.player[index] = player;")
  && tileDropCollectorSource.includes("TileObjectData.GetTileData(tileType, style)")
  && !tileDropCollectorSource.includes("CollectWorldSamples()")
  && !tileDropCollectorSource.includes("HashCode.Combine(")
  && tileDropCollectorSource.includes("RestoreTiles(originals)")
  && tileDropCollectorSource.includes("tile.Restore(Main.tile[x, y])")
  && npcSpawnResolverSource.includes("JournalTileSnapshot.Capture(Main.tile[x, y])")
  && npcSpawnResolverSource.includes("tile.Restore(Main.tile[x, y])")
  && ![tileDropCollectorSource, npcSpawnResolverSource].some(source =>
    /Main\.tile\[[^\]]+\]\.Clone\(\)/u.test(source)),
"Explicit snapshot export must discover native vanilla and modded tile drops without leaving probe tiles behind");
assert(tileDropCollectorSource.includes("GetAllTileDrops()")
  && tileDropCollectorSource.includes("AppendLegacyRandomUpdateDrops")
  && tileDropCollectorSource.includes("Lang.GetItemNameValue(placedItemType)"),
"Snapshot export must retain scripted ModTile.RandomUpdate item spawns");
assert(tileDropCollectorSource.includes("GetAllTilePlacements()")
  && tileDropCollectorSource.includes("CreateLegacyWorldTilePlacementDrops")
  && tileDropCollectorSource.includes("ProgressionJournal.Stage.")
  && legacyDirectDropAnalyzerSource.includes("ModContent.GetContent<GlobalTile>()")
  && legacyDirectDropAnalyzerSource.includes("IsTilePlacementCall")
  && legacyDirectDropAnalyzerSource.includes("FindRequiredProgressionFlags"),
"Snapshot export must retain progression-gated GlobalTile.RandomUpdate placements as world sources");
assert(legacyDirectDropAnalyzerSource.includes("AnalyzeDeferredWorldGeneration(")
  && legacyDirectDropAnalyzerSource.includes("IsWorldGenerationCall(")
  && legacyDirectDropAnalyzerSource.includes("FindProgressionFlagsSetAlongside(")
  && legacyDirectDropAnalyzerSource.includes("nameof(WorldGen.OreRunner)"),
"Snapshot export must retain progression-gated deferred ore generation as world sources");
assert(tileDropCollectorSource.includes("WorldGen.CheckOrb")
  && tileDropCollectorSource.includes('"SpawnThingsFromPot"')
  && tileDropCollectorSource.includes("TileID.Heart")
  && tileDropCollectorSource.includes("TileID.ShadowOrbs")
  && tileDropCollectorSource.includes("TileID.Pots")
  && !tileDropCollectorSource.includes("Main.netMode = NetmodeID.Server")
  && tileDropCaptureHooksSource.includes("item.active = false")
  && tileDropCaptureHooksSource.includes("npc.active = false")
  && tileDropCaptureHooksSource.includes("projectile.active = false"),
"Special vanilla world objects must be probed without leaving spawned entities in the export world");
assert(snapshotExporterSource.includes("localizedDescription?.Key")
  && snapshotExporterSource.includes("Conditions.PlayerCarriesItem")
  && snapshotExporterSource.includes('new SnapshotConditionFact("item-owned", itemReference)'),
"Snapshot conditions must retain exact localization keys and item-owned facts");
assert(snapshotShopCollectorSource.includes("TryGetShopStage")
  && snapshotShopCollectorSource.includes("conditionStageIndex")
  && snapshotShopCollectorSource.includes("Math.Max(")
  && snapshotShopCollectorSource.includes("ProgressionJournal.Stage."),
"Observed and exact item-specific shop stages are not exported to snapshot.json");
assert(snapshotFishingCollectorSource.includes("JournalFishingSourceResolver.GetItemAvailability")
  && snapshotNpcAvailabilityCollectorSource.includes("JournalTownNpcAvailabilityResolver.GetAvailability")
  && snapshotNpcAvailabilityCollectorSource.includes("JournalNpcSpawnAvailabilityResolver.GetAvailability"),
"Heavy availability probes must remain confined to snapshot export");
assert(snapshotExporterSource.includes("PlayerLoaderSetupPlayerMethod?.Invoke")
  && snapshotExporterSource.includes("PlayerLoader.PostUpdateMiscEffects(player)"),
"Item class-effect probing must initialize ModPlayers and execute delayed equipment effects");
assert(snapshotExporterSource.includes("player.armor[GetProbeEquipmentSlot(item)] = item")
  && snapshotExporterSource.includes("player.UpdateEquips(playerIndex)"),
"Item class-effect probing must execute the real equipment update path");
assert(snapshotExporterSource.includes("DamageClassLoader.DamageClassCount"),
  "Modded damage classes are not fully enumerated for combat classification");
assert(snapshotExporterSource.includes("GetDefaultDamageWeaponClassEffects")
  && snapshotExporterSource.includes("nameof(ModItem.ModifyWeaponDamage)")
  && snapshotExporterSource.includes("TryResolveReferencedDamageClassReference")
  && snapshotExporterSource.includes("IsDefaultDamageClass")
  && snapshotExporterSource.includes("EnumerateDamageClasses()"),
"Default-damage hybrid weapons must retain class evidence from standard ModItem hooks");
assert(snapshotExporterSource.includes("VanillaItemClassifications = CreateVanillaItemClassifications()"),
  "Vanilla combat item classifications are not exported for profile filtering");
assert(snapshotExporterSource.includes("ShimmerTransforms = CreateShimmerTransforms(itemIds)")
  && snapshotExporterSource.includes("VanillaBuffClassifications = CreateVanillaBuffClassifications()"),
"Shimmer sources and vanilla buff classifications are not exported to snapshot.json");
assert(!vanillaClassificationMethod.includes("entry.Evaluations"),
  "Vanilla combat classification must remain independent from recommendation tiers");
const profileGeneratorSource = fs.readFileSync(
  path.join(root, "Tools", "ProfileGeneratorCore.mjs"),
  "utf8");
assert(profileGeneratorSource.includes("snapshot.startingItems ?? []")
  && profileGeneratorSource.includes('via: startingItems.has(id) ? "starting-item" : "initial"')
  && profileGeneratorSource.includes("for (const id of startingItems) before.delete(id)"),
"Profile generation must expose mod-provided starting items at the first stage");
assert(profileGeneratorSource.includes("expandCompositeConditions(rawSnapshot)")
  && profileGeneratorSource.includes("if (nestedConditions.length === 1)")
  && profileGeneratorSource.includes('if (combination === "all")')
  && profileGeneratorSource.includes('if (combination === "any")'),
"Profile generation must evaluate nested all/any conditions without mod-specific rules");
assert(profileGeneratorSource.includes('fact.kind === "environment"'),
"Profile generation must treat exported environment facts as progression-neutral evidence");
assert(profileGeneratorSource.includes("snapshot.npcAvailability")
  && profileGeneratorSource.includes("snapshot.fishing"),
"ProfileGeneratorCore does not consume runtime availability observations");
assert(profileGeneratorSource.includes("drop.sourceType === \"global\"")
  && profileGeneratorSource.includes("globalDrops"),
"ProfileGeneratorCore does not process global NPC drops independently");
assert(profileGeneratorSource.includes("createWorldGenSources(")
  && profileGeneratorSource.includes('["tile", "world", "world-container"]')
  && profileGeneratorSource.includes("sourceReference: normalizeWorldGenSourceReference(drop.source)")
  && journalUiStateSource.indexOf("info.WorldGenSources.Count")
    < journalUiStateSource.indexOf("info.Recipes.Count")
  && journalUiStateSource.includes("(ItemID.WorldGlobe, JournalUiTheme.WorldGenerationAccent)")
  && journalUiStateSource.includes("CreateDropSourceCard(source, JournalUiTheme.WorldGenerationAccent)")
  && panelThemeSource.includes("WorldGenerationAccent => SageAccent")
  && englishLocalizationSource.includes("SelectedItemWorldGeneration: World Generation")
  && russianLocalizationSource.includes("SelectedItemWorldGeneration: Генерация мира"),
"World-generation sources must be embedded in profiles and rendered before fallback acquisition methods");
assert(profileGeneratorSource.includes("snapshot.vanillaItemClassifications")
  && profileGeneratorSource.includes("context.vanillaItems?.get(item.id)"),
"ProfileGeneratorCore does not reuse the curated vanilla combat classification");
assert(profileGeneratorSource.includes("snapshot.shimmerTransforms")
  && profileGeneratorSource.includes("snapshot.vanillaBuffClassifications")
  && profileGeneratorSource.includes("isPermanentShimmerUpgrade"),
"ProfileGeneratorCore does not consume Shimmer sources and vanilla buff classifications");
assert(profileGeneratorSource.includes("summonmeleespeeddamageclass"),
  "Whips must resolve exclusively to summoner instead of substring-matching melee");
assert(profileGeneratorSource.includes("createWikiClassificationMap"),
  "Available mod accessories need recommendation metadata as a classification fallback");
assert(!profileGeneratorSource.includes("function inferredConditionStageIndex")
  && !profileGeneratorSource.includes("conditionDependencyIds")
  && profileGeneratorSource.includes("observedShopConditionsAllowed")
  && profileGeneratorSource.includes("collectShopPrerequisites")
  && profileGeneratorSource.includes("conditionItemPrerequisites")
  && profileGeneratorSource.includes("conditionKeyStageIndex")
  && profileGeneratorSource.includes('"Conditions.DownedEyeOfCthulhu"')
  && profileGeneratorSource.includes("item.damageClass !== \"Terraria/DefaultDamageClass\"")
  && profileGeneratorSource.includes("candidate.shoot ?? 0) === item.shoot")
  && profileGeneratorSource.includes("const unlockAvailableShopItems = () =>")
  && profileGeneratorSource.includes("if (unlockAvailableShopItems())")
  && profileGeneratorSource.includes("return resolveSnapshotStageIndex(record, manifest.stages, label)")
  && profileGeneratorSource.includes("DownedAllMechBosses")
  && profileGeneratorSource.includes("isDefaultExcludedVariantCondition")
  && profileGeneratorSource.includes("isSafeOpaqueDropCondition")
  && profileGeneratorSource.includes("EmpressOfLightIsGenuinelyEnraged"),
"ProfileGeneratorCore must use observed stages, exact typed/keyed/configured gates and machine item prerequisites without display-text stage heuristics");
const vanillaSourceCatalogSource = fs.readFileSync(
  path.join(root, "Tools", "VanillaSourceCatalog.mjs"),
  "utf8");
assert(!vanillaSourceCatalogSource.includes('"Terraria/Uzi",')
  && !vanillaSourceCatalogSource.includes('"Terraria/PulseBow",')
  && !vanillaSourceCatalogSource.includes('"Terraria/DeathSickle",'),
"Vanilla source catalog must not force audited weapons through stale item-stage floors");
assert(vanillaSourceCatalogSource.includes('"Terraria/AngryTrapper"')
  && vanillaSourceCatalogSource.includes('"Terraria/Mothron"')
  && vanillaSourceCatalogSource.includes('"Terraria/HallowBoss"'),
"Vanilla source catalog must expose source-level progression for audited vanilla drops");

for (const modName of expected) {
  const directory = path.join(modsRoot, modName);
  for (const name of requiredFiles) {
    assert(fs.existsSync(path.join(directory, name)), `${modName}/${name} is missing`);
  }
  const support = readJson(path.join(directory, "support.json"));
  const snapshot = readJson(path.join(directory, "snapshot.json"));
  const knowledge = readJson(path.join(directory, "knowledge.json"));
  const profile = readJson(path.join(directory, "profile.json"));
  const review = readJson(path.join(directory, "review.json"));
  const report = readJson(path.join(directory, "report.json"));
  const supportWithVanillaSources = applyVanillaSourceCatalog(support, snapshot);
  assert.equal(support.targetMod, modName);
  assert.equal(snapshot.targetMod, modName);
  assert.equal(knowledge.format, "ProgressionJournalKnowledge");
  assert.equal(knowledge.version, 1);
  assert.equal(knowledge.source.snapshotSha256.length, 64);
  assert.equal(knowledge.summary.items, snapshot.items.length);
  assert.equal(knowledge.summary.recipes, snapshot.recipes.length);
  assert.equal(knowledge.summary.drops, snapshot.drops.length);
  assert.equal(profile.format, "ProgressionJournalProfile");
  const profileBuff = itemName => profile.combatBuffs.find(entry =>
    entry.itemGroups.some(group => group.some(item => item.item === itemName)));
  const allProfileClasses = profile.classes.map(profileClass => profileClass.id);
  for (const itemName of ["WarTable", "BewitchingTable"]) {
    assert.deepEqual(profileBuff(itemName)?.classes, allProfileClasses,
      `${modName}: ${itemName} must benefit every profile class`);
  }
  assert.deepEqual(profileBuff("SharpeningStation")?.classes, ["melee", "summoner"],
    `${modName}: Sharpening Station must benefit melee and summoner`);
  const stageForFlag = key => supportWithVanillaSources.stages.find(stage =>
    stage.unlock?.type === "vanilla-flag" && stage.unlock.key === key);
  assert(
    stageForFlag("downedBoss2")?.include?.includes("Terraria/MeteoriteBar"),
    `${modName}: natural Meteorite Bar availability must not disappear when a mod adds a recipe`);
  const expectsLegacySource = (source, expectedStageIndex, kind) => {
    const observed = snapshot.npcAvailability?.find(record => record.npc === source);
    if (!observed?.observed
        || observed.kind !== kind
        || observed.earliestStageIndex !== expectedStageIndex) {
      return true;
    }
    return kind === "town"
      && snapshot.shops?.some(shop => shop.npc === source && !shop.observed);
  };
  assert.equal(
    stageForFlag("hardMode")?.enemies?.includes("Terraria/VampireBat") ?? false,
    expectsLegacySource(
      "Terraria/VampireBat",
      supportWithVanillaSources.stages.indexOf(stageForFlag("hardMode")),
      "spawn"),
    `${modName}: Vampire Bat fallback does not match runtime coverage`);
  assert.equal(
    stageForFlag("downedPlantBoss")?.shops?.includes("Terraria/Cyborg") ?? false,
    expectsLegacySource(
      "Terraria/Cyborg",
      supportWithVanillaSources.stages.indexOf(stageForFlag("downedPlantBoss")),
      "town"),
    `${modName}: Cyborg fallback does not match runtime coverage`);
  assert.equal(
    supportWithVanillaSources.stages[0]?.shops?.includes("Terraria/ArmsDealer") ?? false,
    expectsLegacySource("Terraria/ArmsDealer", 0, "town"),
    `${modName}: Arms Dealer fallback does not match runtime coverage`);
  assert.equal(
    supportWithVanillaSources.sourceStageFloors?.["Terraria/BloodNautilus"],
    stageForFlag("hardMode")?.id,
    `${modName}: Dreadnautilus must retain its shared Hardmode fishing-source floor`);
  assert(stageForFlag("hardMode")?.enemies?.includes("Terraria/BloodNautilus"),
    `${modName}: the shared Dreadnautilus source must activate in Hardmode`);
  for (const event of support.events ?? []) {
    if (event.customEventName) {
      assert(event.eventIcon,
        `${modName}: custom event '${event.customEventName}' has no event icon`);
    }
  }
  for (const entry of profile.entries) {
    if (entry.customEventName) {
      assert(entry.eventIcon,
        `${modName}: generated custom event '${entry.customEventName}' has no event icon`);
    }
  }
  const generatedStageOf = itemId => getGeneratedStage(profile, itemId);
  for (const fruit of [
    "Apple",
    "Apricot",
    "Grapefruit",
    "Lemon",
    "Peach",
    "Cherry",
    "Plum",
    "BlackCurrant",
    "Elderberry",
    "BloodOrange",
    "Rambutan",
    "Mango",
    "Pineapple",
    "Banana",
    "Coconut",
    "Pomegranate",
    "SpicyPepper"
  ]) {
    assert.equal(generatedStageOf(`Terraria/${fruit}`), "start",
      `${modName}: ${fruit} must be visible before Hardmode`);
  }
  for (const fruit of ["Dragonfruit", "Starfruit"]) {
    assert.equal(generatedStageOf(`Terraria/${fruit}`), stageForFlag("hardMode")?.id,
      `${modName}: ${fruit} must become visible in Hardmode`);
  }
  for (const itemId of ["Terraria/PaperAirplaneA", "Terraria/PaperAirplaneB"]) {
    assert.equal(generatedStageOf(itemId), "start",
      `${modName}: ${itemId} must follow its Windy Balloon source`);
    assert.equal(report.generation?.paths?.[itemId]?.via, "npc:Terraria/WindyBalloon",
      `${modName}: ${itemId} must retain the Windy Balloon drop path`);
  }
  for (const itemId of [
    "Terraria/Arkhalis",
    "Terraria/RedsYoyo",
    "Terraria/ValkyrieYoyo"
  ]) {
    assert.equal(generatedStageOf(itemId), stageForFlag("hardMode")?.id,
      `${modName}: ${itemId} must follow the Hardmode Boss Bag gate`);
  }
  assert.equal(generatedStageOf("Terraria/FirstFractal"), undefined,
    `${modName}: First Fractal is unobtainable and must stay out of the profile`);
  assert.equal(generatedStageOf("Terraria/SkeletonBow"), undefined,
    `${modName}: Skeleton Bow is unobtainable and must stay out of the profile`);
  for (const itemId of ["Terraria/FirstFractal", "Terraria/SkeletonBow"]) {
    assert(report.generation?.excludedItems?.some(entry =>
      entry.id === itemId && entry.reason === "Unobtainable internal vanilla item."),
    `${modName}: ${itemId} must be explicitly reported as unobtainable`);
  }
  for (const itemId of [
    "Terraria/Arkhalis",
    "Terraria/RedsYoyo",
    "Terraria/ValkyrieYoyo",
    "Terraria/FirstFractal",
    "Terraria/SkeletonBow"
  ]) {
    assert(!report.generation?.unresolvedAvailabilityItems?.some(entry =>
      entry.item === itemId),
    `${modName}: ${itemId} must not remain unresolved`);
  }
  for (const itemId of ["Terraria/PaperAirplaneA", "Terraria/PaperAirplaneB"]) {
    assert(!report.generation?.unavailableCombatItems?.some(entry =>
      entry.item === itemId),
    `${modName}: ${itemId} must not remain unavailable`);
  }
  assert.equal(
    generatedStageOf("Terraria/TaxCollectorsStickOfDoom"),
    stageForFlag("hardMode")?.id,
    `${modName}: Classy Cane must follow the Tax Collector's Hardmode unlock`);
  assert.equal(
    report.generation?.paths?.["Terraria/TaxCollectorsStickOfDoom"]?.via,
    "npc:Terraria/TaxCollector",
    `${modName}: Classy Cane must retain its Tax Collector drop source`);
  const firstMech = support.stages.find(stage =>
    ["downedMechBoss1", "downedMechBoss2", "downedMechBoss3"].includes(stage.unlock?.key));
  assert(firstMech, `${modName}: missing mechanical boss stages`);
  for (const [itemId, stageId] of Object.entries({
    "Terraria/DD2BallistraTowerT1Popper": "world-evil",
    "Terraria/DD2BallistraTowerT2Popper": firstMech.id,
    "Terraria/DD2BallistraTowerT3Popper": "golem",
    "Terraria/HallowedMask": firstMech.id,
    "Terraria/LuckPotion": "start",
    "Terraria/Megaphone": "wall-of-flesh"
  })) {
    assert.equal(generatedStageOf(itemId), stageId,
      `${modName}: ${itemId} must follow its progression requirements`);
  }
  assert.equal(
    generatedStageOf("Terraria/FireGauntlet"),
    modName === "CalamityMod" ? "golem" : "skeletron-prime",
    `${modName}: Fire Gauntlet must follow its actual recipe dependencies`);
  assert.equal(generatedStageOf("Terraria/BloodRainBow"), "start",
    `${modName}: pre-Hardmode Blood Moon fishing drops must follow observed event availability`);
  for (const itemId of ["Terraria/PygmyNecklace", "Terraria/HerculesBeetle"]) {
    assert.equal(generatedStageOf(itemId), "plantera",
      `${modName}: ${itemId} must follow its item-specific Witch Doctor shop gate`);
  }
  assert.equal(generatedStageOf("Terraria/SanguineStaff"), "wall-of-flesh",
    `${modName}: Dreadnautilus drops must not move with the pre-Hardmode Blood Moon event`);
  assert.equal(
    support.events?.find(event => event.eventCategory === "BloodMoon")?.stageId,
    "start",
    `${modName}: Blood Moon must not carry a stale Eye of Cthulhu floor`);
  assert.equal(generatedStageOf("Terraria/Harpoon"), "start",
    `${modName}: pre-boss Goblin Army drops must not remain tied to Eye of Cthulhu`);
  assert.equal(
    support.events?.find(event => event.eventCategory === "GoblinArmy")?.stageId,
    "start",
    `${modName}: Goblin Army must not carry a stale Eye of Cthulhu floor`);
  if (modName === "CalamityMod") {
    for (const [itemId, stageId] of Object.entries({
      "Terraria/Uzi": "wall-of-flesh",
      "Terraria/DeathSickle": "skeletron-prime",
      "Terraria/PulseBow": "skeletron-prime",
      "Terraria/Katana": "start",
      "CalamityMod/SkyGlaze": "start",
      "CalamityMod/ThePact": "wall-of-flesh",
      "CalamityMod/BloodflareCore": "providence",
      "CalamityMod/BloodBoiler": "providence",
      "CalamityMod/WyvernsCall": "destroyer",
      "CalamityMod/AlphaDraconis": "polterghast",
      "CalamityMod/Omniblade": "golem",
      "CalamityMod/BaconOil": "start",
      "CalamityMod/TheSandwich": "start"
    })) {
      assert.equal(generatedStageOf(itemId), stageId,
        `${modName}: ${itemId} must follow the earliest proven availability path`);
    }
    const unresolvedSignatures = (report.generation?.unresolvedConditions ?? [])
      .map(record => `${record.condition?.type ?? ""} ${record.condition?.description ?? ""}`);
    for (const token of [
      "IsHardmode",
      "DownedPlantera",
      "DownedAllMechBosses",
      "MechdusaKill"
    ]) {
      assert(!unresolvedSignatures.some(signature => signature.includes(token)),
        `${modName}: ${token} must be normalized automatically`);
    }
    assert.equal(
      report.generation?.paths?.["CalamityMod/MeldBlob"]?.stage,
      "lunatic-cultist",
      "CalamityMod: exclusive Celestial Pillar biome evidence must floor NPC drops");
  }
  if (modName === "ThoriumMod") {
    const modStages = support.stages.filter(stage => stage.iconMod === modName);
    assert(modStages.every(stage =>
      !stage.name.key
      && typeof stage.name["en-US"] === "string"
      && typeof stage.name["ru-RU"] === "string"),
    "Thorium stages without built-in Russian localization must retain manual Project tRU fallbacks");
    assert.equal(modStages.find(stage => stage.id === "borean-strider")?.name["ru-RU"],
      "Борейский шагатель");
    assert.equal(modStages.find(stage => stage.id === "coznix")?.name["ru-RU"],
      "Падший Созерцатель");
    const ufoAvailability = snapshot.npcAvailability.find(record =>
      record.npc === "ThoriumMod/UFO");
    assert.equal(ufoAvailability?.earliestStageId, "world-evil",
      "ThoriumMod: the corrected NPC probe snapshot must retain the Meteorite unlock stage");
    assert.equal(generatedStageOf("ThoriumMod/DetachedBlaster"), "world-evil",
      "ThoriumMod: the U.F.O. drop must follow automatic Meteorite biome availability");
    for (const [itemId, stageId] of Object.entries({
      "Terraria/PulseBow": "skeletron-prime",
      "ThoriumMod/ShadowFlareBow": "plantera",
      "Terraria/Umbrella": "start",
      "ThoriumMod/Bellerose": "start",
      "ThoriumMod/ChromaticFury": "empress-of-light",
      "ThoriumMod/ObjectionableStock": "king-slime",
      "ThoriumMod/QuestionableStew": "king-slime",
      "ThoriumMod/SnarkyGun": "wall-of-flesh",
      "ThoriumMod/StackofPancakes": "king-slime"
    })) {
      assert.equal(generatedStageOf(itemId), stageId,
        `ThoriumMod: ${itemId} must follow its exact source conditions`);
    }
    assert.equal(generatedStageOf("Terraria/TrifoldMap"), "wall-of-flesh",
      "ThoriumMod: Giant Bat drops must follow observed Hardmode availability");
    const thoriumRules = readJson(path.join(directory, "agent-rules.json")).rules;
    assert(!thoriumRules.some(rule =>
      Object.keys(rule.sourceStages ?? {}).includes("Terraria/GiantBat")),
    "ThoriumMod: observed Giant Bat availability must not retain a manual source rule");
    assert(!thoriumRules.some(rule => rule.id === "pre-hardmode-meteor-ufo-source"),
    "ThoriumMod: the U.F.O. stage must not be forced by a manual source rule");
  }
  assert(!review.issues.some(issue =>
    issue.kind === "ambiguous-classes"
    && ["Terraria/BlandWhip", "Terraria/MaceWhip", "Terraria/ScytheWhip"]
      .includes(issue.item)),
  `${modName}: whips must not be classified as melee/summoner hybrids`);
  assert(!(report.wikiMissingItems ?? []).some(item =>
    item.reason === "recommendation has no proven availability"
    && report.paths?.[item.id]),
  `${modName}: an acquired recommendation was lost from the generated profile`);
  for (const [itemId, expectedClasses] of Object.entries({
    "Terraria/AdamantiteHelmet": ["melee", "summoner"],
    "Terraria/ApprenticeHat": ["magic", "summoner"],
    "Terraria/ChlorophyteHeadgear": ["magic"],
    "Terraria/ChlorophyteHelmet": ["ranged"],
    "Terraria/CobaltHelmet": ["melee", "summoner"],
    "Terraria/HuntressWig": ["ranged", "summoner"],
    "Terraria/MythrilHelmet": ["melee", "summoner"],
    "Terraria/OrichalcumHelmet": ["ranged"],
    "Terraria/OrichalcumMask": ["melee", "summoner"],
    "Terraria/PalladiumHelmet": ["ranged"],
    "Terraria/PalladiumMask": ["melee", "summoner"],
    "Terraria/PalladiumHeadgear": ["magic"],
    "Terraria/TitaniumHelmet": ["ranged"],
    "Terraria/TitaniumMask": ["melee", "summoner"],
    "Terraria/TitaniumHeadgear": ["magic"]
  })) {
    const [mod, item] = itemId.split("/");
    const entry = profile.entries.find(value =>
      (value.itemGroups ?? []).flat().some(reference =>
        reference.mod === mod && reference.item === item));
    if (!entry) continue;
    assert.deepEqual(entry?.classes, expectedClasses,
      `${modName}: ${itemId} has an incorrect class assignment`);
  }
  if (modName === "CalamityMod") {
    const modStages = support.stages.filter(stage => stage.iconMod === modName);
    assert(modStages.every(stage =>
      !stage.name.key
      && typeof stage.name["en-US"] === "string"
      && typeof stage.name["ru-RU"] === "string"),
    "Calamity stages without built-in Russian localization must retain manual Project tRU fallbacks");
    assert.equal(modStages.find(stage => stage.id === "aquatic-scourge")?.name["ru-RU"],
      "Акватический бич");
    assert.equal(modStages.find(stage => stage.id === "plaguebringer-goliath")?.name["ru-RU"],
      "Предвестница чумы, Голиаф");
    assert.equal(modStages.find(stage => stage.id === "dragonfolly")?.name["ru-RU"],
      "Псевдодракон");
    assert.equal(modStages.find(stage => stage.id === "supreme-calamitas")?.name["ru-RU"],
      "Высшая ведьма, Каламитас");
    const agentRules = readJson(path.join(directory, "agent-rules.json"));
    const report = readJson(path.join(directory, "report.json"));
    const migration = report.agentRules?.availabilityMigration;
    const seaSpiritObserved = snapshot.fishing?.some(record =>
      record.targetType === "item"
      && record.target === "CalamityMod/SeaSpiritAmulet");
    if (seaSpiritObserved) {
      assert(!agentRules.rules.some(rule =>
        rule.kind === "fishing-source"
        && (rule.item === "CalamityMod/SeaSpiritAmulet"
            || rule.items?.includes("CalamityMod/SeaSpiritAmulet"))),
      "Observed Sea Spirit Amulet fishing must not retain a manual fishing source");
    }
    const sparklingEmpressObserved = snapshot.fishing?.some(record =>
      record.targetType === "item"
      && record.target === "CalamityMod/SparklingEmpress");
    if (sparklingEmpressObserved) {
      const [mod, item] = "CalamityMod/SparklingEmpress".split("/");
      const entry = profile.entries.find(value =>
        (value.itemGroups ?? []).flat().some(reference =>
          reference.mod === mod && reference.item === item));
      assert((entry?.fishingSources ?? []).length > 0,
        "Sparkling Empress must retain its runtime fishing source when it is present in the snapshot");
    }
    assert(migration?.pendingRules.some(rule =>
      rule.id === "shady-salesman-source"),
    "Unobserved Shady Salesman availability must retain its manual fallback");
    const profileItems = new Set(profile.entries.flatMap(entry =>
      (entry.itemGroups ?? []).flat().map(item => `${item.mod}/${item.item}`)));
    const allProfileItems = new Set(
      [...profile.entries, ...(profile.combatBuffs ?? [])].flatMap(entry =>
        (entry.itemGroups ?? []).flat().map(item => `${item.mod}/${item.item}`)));
    const explicitlyExcluded = new Set(
      agentRules.rules
        .filter(rule => rule.kind === "item-override" && rule.override?.exclude)
        .flatMap(rule => rule.items ?? (rule.item ? [rule.item] : [])));
    for (const item of snapshot.items.filter(item =>
      item.id.startsWith("CalamityMod/")
      && report.generation?.paths?.[item.id]
      && !explicitlyExcluded.has(item.id)
      && ((item.accessory
              && !item.vanity
              && item.createTile < 0
              && item.sourceNamespace?.split(".").includes("Accessories"))
          || (item.consumable
              && item.maxStack === 1
              && item.sourceNamespace?.split(".").includes("PermanentBoosters"))))) {
      assert(allProfileItems.has(item.id),
        `${item.id} is acquired combat equipment but was excluded from the profile`);
    }
    for (const item of [
      "CalamityMod/AcrobaticBobber",
      "CalamityMod/AlluringBait",
      "CalamityMod/EnchantedPearl",
      "CalamityMod/FeralBobber",
      "CalamityMod/SunkenSinker",
      "CalamityMod/SupremeBaitTackleBoxFishingStation",
      "CalamityMod/VolcanicSinker",
      "CalamityMod/WulfrumBobber"
    ]) {
      assert(!profileItems.has(item), `${item} is fishing utility and must be excluded`);
    }
    assert(profileItems.has("CalamityMod/FishStocks"),
      "Fish Stocks provides combat stats and must remain in the combat profile");
    for (const itemId of ["CalamityMod/CoinofDeceit", "CalamityMod/ScuttlersJewel"]) {
      const [mod, item] = itemId.split("/");
      const entry = profile.entries.find(value =>
        (value.itemGroups ?? []).flat().some(reference =>
          reference.mod === mod && reference.item === item));
      assert(entry?.classes.includes("rogue"),
        `${itemId} must remain available to rogue recommendations`);
    }
    const inkBomb = profile.entries.find(value =>
      (value.itemGroups ?? []).flat().some(reference =>
        reference.mod === "CalamityMod" && reference.item === "InkBomb"));
    assert.deepEqual(inkBomb?.classes, ["rogue"],
      "Ink Bomb must remain a rogue accessory");
    const stageOf = itemId => {
      const [mod, item] = itemId.split("/");
      return profile.entries.find(entry =>
        (entry.itemGroups ?? []).flat().some(reference =>
          reference.mod === mod && reference.item === item))
        ?.evaluations?.[0]?.stageId;
    };
    for (const [itemId, stageId] of Object.entries({
      "CalamityMod/LuxorsGift": "start",
      "CalamityMod/ContaminatedBile": "start",
      "CalamityMod/GacruxianMollusk": "wall-of-flesh",
      "CalamityMod/UrsaSergeant": "wall-of-flesh",
      "CalamityMod/SeaSpiritAmulet": "desert-scourge",
      "CalamityMod/DepthCharm": "skeletron",
      "CalamityMod/AnechoicPlating": "skeletron",
      "CalamityMod/IronBoots": "skeletron",
      "CalamityMod/BlackAnurian": "skeletron",
      "CalamityMod/AeroStone": "wall-of-flesh",
      "CalamityMod/ElectrolyteGelPack": "slime-god",
      "CalamityMod/StarlightFuelCell": "astrum-aureus",
      "CalamityMod/PhantomHeart": "polterghast"
    })) {
      const [mod, item] = itemId.split("/");
      const entry = [...profile.entries, ...(profile.combatBuffs ?? [])].find(value =>
        (value.itemGroups ?? []).flat().some(reference =>
          reference.mod === mod && reference.item === item));
      assert.equal(entry?.evaluations?.[0]?.stageId ?? entry?.stageId, stageId,
        `${itemId} has an incorrect availability stage`);
    }
    for (const [itemId, stageId] of Object.entries({
      "Terraria/Trimarang": "desert-scourge"
    })) {
      assert.equal(stageOf(itemId), stageId,
        `${itemId} must follow its earliest available source`);
    }
    assert.equal(stageOf("Terraria/Katana"), "start",
      "Katana's exact default-world rule must retain its pre-boss Travelling Merchant source");
    assert.equal(report.generation?.paths?.["Terraria/Shroomerang"]?.stage, "start",
      "Shroomerang must be available from pre-Hardmode Mushroom Chests");
    assert.equal(report.generation?.paths?.["Terraria/LivingFireBlock"]?.stage, "wall-of-flesh",
      "Automatic Living Fire Block drop evidence must override the legacy milestone catalog");
    assert.equal(report.generation?.paths?.["CalamityMod/FlarewingBow"]?.stage, "wall-of-flesh",
      "Flarewing Bow must follow its machine-proven Hardmode ingredient path");
    const gacruxianMollusk = profile.entries.find(entry =>
      (entry.itemGroups ?? []).flat().some(reference =>
        reference.mod === "CalamityMod" && reference.item === "GacruxianMollusk"));
    assert(gacruxianMollusk?.fishingSources?.some(source =>
      source.conditions?.some(condition =>
        JSON.stringify(condition).includes(
          "Mods.CalamityMod.Biomes.AstralInfectionBiome.DisplayName"))),
    "Gacruxian Mollusk must display its Astral legendary fishing source");
    for (const [itemId, stageId] of Object.entries({
      "CalamityMod/Swordsplosion": "moon-lord",
      "CalamityMod/BlunderBooster": "moon-lord",
      "CalamityMod/MadAlchemistsCocktailGlove": "moon-lord",
      "CalamityMod/OrnateShield": "twins",
      "CalamityMod/DaedalusHeadMelee": "twins"
    })) {
      assert.equal(stageOf(itemId), stageId,
        `${itemId} must include alternate sources and required crafting stations`);
    }
    for (const itemId of ["Terraria/WormScarf", "Terraria/BrainOfConfusion"]) {
      const entry = profile.entries.find(value =>
        (value.itemGroups ?? []).flat().some(reference =>
          reference.mod === "Terraria" && reference.item === itemId.slice(9)));
      assert(entry?.classes.includes("rogue"),
        `${itemId} is a generic accessory and must remain available to rogue`);
    }
    for (const [item, stageId] of Object.entries({
      "Terraria/Blindfold": "start",
      "CalamityMod/OpalStriker": "world-evil",
      "CalamityMod/Prismalline": "wall-of-flesh",
      "CalamityMod/PlagueReaperMask": "golem",
      "CalamityMod/OntologicalDespoiler": "ceaseless-void",
      "CalamityMod/Supernova": "exo-mechs"
    })) {
      assert.equal(stageOf(item), stageId, `${item} must follow its latest recipe dependency`);
    }
    for (const utilityItem of [
      "Terraria/LuckyCoin",
      "Terraria/DiscountCard",
      "Terraria/MechanicalLens"
    ]) {
      assert.equal(stageOf(utilityItem), undefined,
        `${utilityItem} has no current combat effect and must remain excluded`);
    }
    const heartOfDarkness = profile.entries.find(entry =>
      (entry.itemGroups ?? []).flat().some(reference =>
        reference.mod === "CalamityMod" && reference.item === "HeartofDarkness"));
    assert.equal(heartOfDarkness?.evaluations?.[0]?.stageId, "king-slime",
      "Heart of Darkness must remain available from the earliest Revengeance boss bag");
    assert.deepEqual(heartOfDarkness?.classes,
      ["melee", "ranged", "magic", "summoner", "rogue"],
      "Heart of Darkness rage generation benefits every combat class");
    assert.equal(
      profile.combatBuffs.find(entry =>
        (entry.itemGroups ?? []).flat().some(reference =>
          reference.mod === "Terraria" && reference.item === "RestorationPotion"))
        ?.stageId,
      "start",
      "Restoration Potion must be available from naturally growing Glowing Mushrooms");
    const seaSpiritAmulet = profile.entries.find(entry =>
      (entry.itemGroups ?? []).flat().some(reference =>
        reference.mod === "CalamityMod" && reference.item === "SeaSpiritAmulet"));
    assert((seaSpiritAmulet?.fishingSources?.length ?? 0) > 0,
      "Sea Spirit Amulet must retain a visible fishing source");
  }
  const snapshotVersions = new Map(snapshot.mods.map(mod => [mod.name, mod.version]));
  for (const required of support.requiredMods ?? []) {
    assert(required.version, `${modName}: required mod '${required.name}' has no supported version`);
    assert(snapshotVersions.has(required.name), `${modName}: '${required.name}' is missing from snapshot`);
  }
  const allowed = new Set(["Terraria", ...(support.contentMods ?? [modName])]);
  for (const item of snapshot.items) assert(allowed.has(modOf(item.id)), item.id);
  for (const npc of snapshot.npcs) assert(allowed.has(modOf(npc.id)), npc.id);
  for (const recipe of snapshot.recipes) {
    assert(allowed.has(modOf(recipe.result)), recipe.result);
    assert(recipe.ingredients.every(value => allowed.has(modOf(value.item))));
    assert(recipe.stations.every(value => allowed.has(modOf(value))));
  }
  for (const drop of snapshot.drops) {
    assert(allowed.has(modOf(drop.item)), drop.item);
    assert(allowed.has(modOf(drop.source)), drop.source);
  }
  for (const shop of snapshot.shops) {
    assert(allowed.has(modOf(shop.item)), shop.item);
    assert(allowed.has(modOf(shop.npc)), shop.npc);
  }
}

const aaDirectory = path.join(modsRoot, "AAModClassic");
for (const name of requiredFiles) {
  assert(fs.existsSync(path.join(aaDirectory, name)), `AAModClassic/${name} is missing`);
}
const aaSupport = readJson(path.join(aaDirectory, "support.json"));
const aaSnapshot = readJson(path.join(aaDirectory, "snapshot.json"));
const aaAgentRules = readJson(path.join(aaDirectory, "agent-rules.json"));
const aaRecommendations = readJson(path.join(aaDirectory, "recommendations.json"));
const aaProfile = readJson(path.join(aaDirectory, "profile.json"));
const aaReport = readJson(path.join(aaDirectory, "report.json"));
assert.equal(aaSupport.targetMod, "AAModClassic");
assert.equal(aaSnapshot.targetMod, "AAModClassic");
assert.equal(aaSnapshot.profileId, aaSupport.id);
assert.equal(aaProfile.id, aaSupport.id);
assert(aaSupport.stages.length >= 40, "AAModClassic progression stages are incomplete");
assert(aaRecommendations.entries.length >= 1000,
  "AAModClassic class-setup recommendations are incomplete");
assert.equal(aaReport.audit.errors.length, 0);
const aaReview = readJson(path.join(aaDirectory, "review.json"));
assert(aaReview.issues.every(issue =>
  issue.kind === "unassigned-combat-item" || issue.kind === "unresolved-condition"),
  "AAModClassic review contains an unexpected source or pipeline error");
assert.equal(
  aaReport.ready,
  aaReport.review.total === 0
    && (aaReport.generation.profileItemSourceGapCount ?? 0) === 0,
  "AAModClassic readiness must reflect review and profile source gaps");
assert.equal(aaReport.audit.sourceCoverage.uncovered
  .filter(entry => entry.source.startsWith("AAModClassic/"))
  .length, 0, "AAModClassic has uncovered mod NPC or shop sources");
const aaStage = id => aaSupport.stages.find(stage => stage.id === id);
const aaModStages = aaSupport.stages.filter(stage => stage.iconMod === "AAModClassic");
assert(aaModStages.every(stage =>
  stage.name.key?.startsWith("Mods.AAModClassic.")
  && stage.name["en-US"]
  && stage.name["ru-RU"]),
"Every AAModClassic stage must use the mod's live localization with built-in fallbacks");
const aaEntry = itemName => aaProfile.entries.find(entry =>
  entry.itemGroups.some(group => group.some(item => item.item === itemName)));
const aaBuff = itemName => aaProfile.combatBuffs.find(entry =>
  entry.itemGroups.some(group => group.some(item => item.item === itemName)));
const aaItemStage = itemName =>
  aaEntry(itemName)?.evaluations?.[0]?.stageId ?? aaBuff(itemName)?.stageId;
const aaArmorSetClasses = itemNames => itemNames
  .map(itemName => new Set(aaEntry(itemName)?.classes ?? []))
  .reduce((classIds, itemClassIds) =>
    new Set([...classIds].filter(classId => itemClassIds.has(classId))));
const aaAllClasses = aaProfile.classes.map(profileClass => profileClass.id);
const aaAncientGoldSet = [
  "AncientGoldHelmet",
  "AncientGoldChestplate",
  "AncientGoldLeggings"
];
for (const itemName of aaAncientGoldSet) {
  assert.equal(aaEntry(itemName)?.evaluations?.[0]?.stageId, "start",
    `AAModClassic: ${itemName} must be present at Start for the complete Ancient Gold set`);
  assert.deepEqual(aaEntry(itemName)?.classes, aaAllClasses,
    `AAModClassic: ${itemName} must apply to every class in the Ancient Gold set`);
}
const aaRecoveredRecipeItems = [
  ["JungleReaper", ["melee"], "recipe:Terraria/GoldBar"],
  ["KappaFins", aaAllClasses, "recipe:AAModClassic/ShadowBand+Terraria/Flipper"],
  ["KappaGear", aaAllClasses, "recipe:AAModClassic/KappaFins+Terraria/TigerClimbingGear"]
];
for (const [itemName, expectedClasses, expectedVia] of aaRecoveredRecipeItems) {
  assert.equal(aaEntry(itemName)?.evaluations?.[0]?.stageId, "start",
    `AAModClassic: ${itemName} must resolve at Start from its recipe requirements`);
  assert.deepEqual(aaEntry(itemName)?.classes, expectedClasses,
    `AAModClassic: ${itemName} has incorrect classes`);
  assert.equal(aaReport.generation.paths[`AAModClassic/${itemName}`]?.via, expectedVia,
    `AAModClassic: ${itemName} must be recovered through its recipe, not a forced item stage`);
}
for (const itemName of ["KappaFins", "KappaGear"]) {
  const recipe = aaSnapshot.recipes.find(value => value.result === `AAModClassic/${itemName}`);
  assert(recipe?.conditions?.some(condition =>
    condition.description === "In Unoffifical worlds"),
  `AAModClassic: ${itemName} must preserve the Unofficial-world availability condition`);
}
for (const itemName of ["WarTable", "BewitchingTable"]) {
  assert.deepEqual(aaBuff(itemName)?.classes, aaAllClasses,
    `AAModClassic: ${itemName} must benefit every profile class`);
}
assert.deepEqual(aaBuff("SharpeningStation")?.classes, ["melee", "summoner"],
  "AAModClassic: Sharpening Station must benefit melee and summoner");
const aaSagittariusArmorSets = [
  ["Raider", ["RaiderHelmet", "RaiderChestplate", "RaiderLeggings"], aaAllClasses],
  ["Blazing", ["BlazingHelmet", "BlazingChestplate", "BlazingLeggings"], ["melee"]],
  ["Doomite", ["DoomiteHelmet", "DoomiteChestplate", "DoomiteLeggings"], aaAllClasses],
  ["Abyssal", ["AbyssalHelmet", "AbyssalChestplate", "AbyssalLeggings"], ["ranged"]],
  ["Dynaskull", ["DynaskullHelmet", "DynaskullChestplate", "DynaskullLeggings"], ["ranged"]],
  ["Atlantean", ["AtlanteanHelmet", "AtlanteanChestplate", "AtlanteanLeggings"], ["magic"]]
];
for (const [setName, itemNames, expectedClasses] of aaSagittariusArmorSets) {
  assert.deepEqual([...aaArmorSetClasses(itemNames)], expectedClasses,
    `AAModClassic: ${setName} armor has incorrect full-set classes`);
}
const aaSagittariusArmorItems = aaProfile.entries
  .filter(entry => entry.category === "Armor"
    && entry.evaluations[0]?.stageId === "sagittarius")
  .flatMap(entry => entry.itemGroups.flat())
  .filter(reference => reference.mod === "AAModClassic")
  .map(reference => reference.item);
assert.deepEqual(
  [...new Set(aaSagittariusArmorItems)].sort(),
  aaSagittariusArmorSets.flatMap(([, itemNames]) => itemNames).sort(),
  "AAModClassic: every Sagittarius armor item must be covered by a complete detected set");
assert.deepEqual(
  aaSagittariusArmorSets
    .filter(([, , classIds]) => classIds.includes("melee"))
    .map(([setName]) => setName),
  ["Raider", "Blazing", "Doomite"],
  "AAModClassic: melee Sagittarius overview must contain three complete sets and no fragments");
assert(!aaProfile.entries.some(entry => entry.category === "Support"),
  "AAModClassic must not invent a support-equipment category from zero-damage class items");
for (const itemName of [
  "WorldGlobe",
  "TreeGlobe",
  "MoonGlobe",
  "ConfettiGun"
]) {
  assert(!aaEntry(itemName), `${itemName} is not combat equipment and must not enter the profile`);
}
assert.equal(aaEntry("FlameVortexStaff")?.category, "Weapon",
  "Flame Vortex Staff is a combat summon and must remain in the profile");
assert.equal(aaEntry("CoinGun")?.category, "Weapon",
  "Authoritatively classified zero-damage vanilla weapons must remain weapons");
for (const [itemName, prerequisite] of Object.entries({
  CandyCorn: "Terraria/CandyCornRifle",
  ExplosiveJackOLantern: "Terraria/JackOLanternLauncher",
  Stake: "Terraria/StakeLauncher"
})) {
  assert.equal(aaEntry(itemName)?.evaluations[0]?.stageId, "plantera",
    `${itemName} must follow its exact machine-readable launcher prerequisite`);
  assert.deepEqual(
    aaReport.generation?.paths?.[`Terraria/${itemName}`]?.evidence?.prerequisites,
    [prerequisite],
    `${itemName} must not infer its inventory dependency from display text`);
  assert(!aaReview.issues.some(issue =>
    issue.kind === "unresolved-condition"
    && issue.affected?.some(value => value.item === `Terraria/${itemName}`)),
  `${itemName} has a machine-readable shop dependency and must leave review`);
}
assert.equal(aaStage("grips-of-chaos")?.unlock?.key, "downedGrips");
assert.equal(aaStage("equinox-worms")?.unlock?.key, "downedEquinox");
assert.equal(aaStage("sisters-of-discord")?.unlock?.key, "downedSisters");
assert.deepEqual(aaStage("feudal-fungus")?.name, {
  key: "Mods.AAModClassic.NPCs.FeudalFungus.DisplayName",
  "en-US": "Feudal Fungus",
  "ru-RU": "Грибной феодал"
});
assert.equal(aaStage("grips-of-chaos")?.name?.key,
  "Mods.AAModClassic.BossChecklist.GripsOfChaos.Name");
assert.equal(aaStage("equinox-worms")?.name?.key,
  "Mods.AAModClassic.BossChecklist.EquinoxWorms.Name");
assert.equal(aaStage("sisters-of-discord")?.name?.key,
  "Mods.AAModClassic.BossChecklist.SistersOfDiscord.Name");
assert(aaStage("akuma")?.dropSources?.includes("AAModClassic/AkumaAHead"));
assert(aaStage("yamata")?.dropSources?.includes("AAModClassic/YamataABody"));
assert(aaStage("zero")?.dropSources?.includes("AAModClassic/ZeroA"));
assert(aaStage("shen-doragon")?.dropSources?.includes("AAModClassic/ShenDoragonA"));
assert(aaSupport.stages.findIndex(stage => stage.id === "queen-bee")
  < aaSupport.stages.findIndex(stage => stage.id === "deerclops"));
assert(aaSupport.stages.findIndex(stage => stage.id === "deerclops")
  < aaSupport.stages.findIndex(stage => stage.id === "skeletron"));
assert.equal(aaSupport.events.find(event => event.eventCategory === "BloodMoon")?.stageId, "start");
assert.deepEqual(
  aaSupport.events.find(event => event.id === "old-ones-army-1"),
  {
    id: "old-ones-army-1",
    stageId: "world-evil",
    eventCategory: "OldOnesArmy",
    enemies: ["Terraria/DD2DarkMageT1"]
  },
  "AAModClassic must preserve the earliest Old One's Army path for War Table");
for (const [itemName, stageId] of Object.entries({
  EnergyConduit: "golem",
  OldOneCharm: "world-evil",
  AmberSaber: "skeletron",
  AmberGreatsword: "skeletron",
  FossilBoneslinger: "skeletron",
  Equinox: "sisters-of-discord",
  LuckyCalmingPotion: "skeletron",
  LuckyEndurancePotion: "skeletron",
  LuckyIronskinPotion: "skeletron",
  LuckyLifeforcePotion: "skeletron",
  LuckyRagePotion: "skeletron",
  LuckyRegenerationPotion: "skeletron",
  LuckySummoningPotion: "skeletron",
  LuckySwiftnessPotion: "skeletron",
  LuckyThornsPotion: "skeletron",
  LuckyWrathPotion: "skeletron",
  RoninPotion: "grips-of-chaos"
})) {
  assert.equal(aaItemStage(itemName), stageId,
    `${itemName} must follow its verified AAModClassic acquisition gate`);
}
assert.equal(aaReport.generation.paths["AAModClassic/DynaskullFossil"]?.stage, "skeletron",
  "Dynaskull Fossil must floor every dependent recipe at Skeletron");
for (const itemName of [
  "HoppingHoodlumHelmet",
  "HoppingHoodlumChestplate",
  "HoppingHoodlumLeggings"
]) {
  assert.deepEqual(aaEntry(itemName)?.classes, ["melee", "summoner"],
    `${itemName} must remain visible to the complete melee and summoner set`);
}
for (const itemName of [
  "GlowingMushiumHelmet",
  "GlowingMushiumChestplate",
  "GlowingMushiumLeggings"
]) {
  assert.deepEqual(aaEntry(itemName)?.classes, ["magic"],
    `${itemName} must follow the hidden ManaRegenEffect class`);
}
const developerWingRule = aaAgentRules.rules.find(rule =>
  rule.id === "aamodclassic-developer-bag-wing-roots");
const developerWings = [
  "AvesWings",
  "BigEWings",
  "BigEWingsS",
  "BlazenWings",
  "CharlieWings",
  "GibsWings",
  "GroxWings",
  "MoonWings"
];
assert.equal(developerWingRule?.stageId, "wall-of-flesh",
  "Developer wings must not be staged before their Main.hardMode guard");
assert.deepEqual(
  developerWingRule?.items,
  developerWings.map(itemName => `AAModClassic/${itemName}`),
  "Every developer-bag wing variant must be covered by the Hardmode rule");
for (const itemName of developerWings) {
  assert.equal(aaEntry(itemName)?.evaluations[0]?.stageId, "wall-of-flesh",
    `${itemName} must remain gated by Hardmode`);
}
assert(!aaAgentRules.rules.some(rule => rule.id === "vanilla-blood-moon-sources"),
  "Pre-Hardmode Blood Moon fishing enemies must follow the automatic event stage");
assert(!aaAgentRules.rules.some(rule => rule.id === "vanilla-hardmode-blood-moon-source"),
  "Dreadnautilus progression must come from the shared vanilla source catalog");
assert.equal(aaReport.generation.paths["AAModClassic/TheDragonsBreath"]?.stage,
  "wall-of-flesh");
for (const itemName of ["AleisterStaff", "FuryForger", "GameRaider"]) {
  assert.equal(aaReport.generation.paths[`AAModClassic/${itemName}`]?.stage,
    "plantera",
    `${itemName} must follow its item-specific Large Letter shop gate`);
  assert.equal(aaReport.generation.paths[`AAModClassic/${itemName}`]?.via,
    "shop:AAModClassic/LargeLetter");
}
for (const itemName of [
  "BladeOfNight",
  "ConflagrateStaff",
  "CursedSickle",
  "Demise",
  "DuckstepLauncher",
  "Ethereal",
  "ExtravagantLongsword",
  "GentlemansRapier",
  "GibsFemur",
  "MagicAcorn",
  "MobianBuster",
  "Placeholder",
  "PoniumStaff",
  "Prismeow",
  "ScytheOfTheGrimReaper",
  "SkrallStaff",
  "Skullshot",
  "SockStaff",
  "SoulSiphon",
  "StormRifle",
  "TimeTeller",
  "TitanAxe",
  "UmbralReaper"
]) {
  assert.equal(aaReport.generation.paths[`AAModClassic/${itemName}`]?.stage,
    "moon-lord",
    `${itemName} must follow its item-specific Large Letter shop gate`);
  assert.equal(aaReport.generation.paths[`AAModClassic/${itemName}`]?.via,
    "shop:AAModClassic/LargeLetter");
}
for (const itemName of ["PygmyNecklace", "HerculesBeetle"]) {
  assert.equal(aaReport.generation.paths[`Terraria/${itemName}`]?.stage,
    "plantera",
    `${itemName} must follow its item-specific Witch Doctor shop gate`);
}
assert.deepEqual(aaReport.generation.paths["AAModClassic/BloodyMary"], {
  stage: "start",
  via: "npc:Terraria/Drippler",
  eventCategory: "BloodMoon",
  customEventName: "",
  eventIcon: ""
});
assert.deepEqual(aaReport.generation.paths["Terraria/BloodRainBow"], {
  stage: "start",
  via: "npc:Terraria/ZombieMerman",
  eventCategory: "BloodMoon",
  customEventName: "",
  eventIcon: ""
});
for (const itemName of ["SpectreBoots", "LightningBoots", "FrostsparkBoots", "FairyBoots"]) {
  assert.equal(aaEntry(itemName)?.eventCategory, null,
    `${itemName} must not inherit Goblin Army metadata through a recipe`);
}
assert.deepEqual(aaReport.generation.paths["AAModClassic/TerraShard"], {
  stage: "world-evil",
  via: "npc:AAModClassic/PurityCrawler"
});
assert.equal(aaReport.generation.paths["AAModClassic/HarmonyShortsword"]?.stage,
  "world-evil");
assert.equal(aaReport.generation.paths["AAModClassic/SwimmingHydra"]?.stage, "start");
assert.equal(aaReport.generation.paths["AAModClassic/SwimmingHydra"]?.via, "fishing");
assert.deepEqual(aaBuff("Honeyfin")?.fishingSources, [{
  conditions: [{
    key: "Mods.ProgressionJournal.UI.FishingLiquidCondition",
    args: [{
      join: [{
        key: "Mods.ProgressionJournal.UI.FishingLiquidHoney"
      }]
    }]
  }]
}],
  "Fishing sources must survive when a caught item is classified as a combat buff");
assert.equal(aaReport.generation.paths["AAModClassic/GoblinSlayersChestplate"]?.stage, "start");
assert.equal(aaReport.generation.paths["AAModClassic/GoblinSlayersChestplate"]?.via,
  "shop:AAModClassic/GoblinSlayer");
assert(aaAgentRules.rules
  .filter(rule => rule.id.startsWith("class-setups-availability-"))
  .every(rule => rule.availabilityEvidence === false));
const aaManualStageItems = new Set(aaAgentRules.rules
  .filter(rule => rule.kind === "item-stage" && rule.availabilityEvidence !== false)
  .flatMap(rule => rule.items ?? [rule.item]));
for (const item of [
  "AAModClassic/BugSwatter",
  "AAModClassic/BloodyMary",
  "AAModClassic/CthulhusBlade",
  "AAModClassic/GoblinSlayersChestplate",
  "AAModClassic/EnergyCell",
  "AAModClassic/LaserRifle",
  "AAModClassic/TheDragonsBreath",
  "AAModClassic/FuryForger",
  "AAModClassic/SwimmingHydra",
  "AAModClassic/TerraShard",
  "Terraria/CandyCorn",
  "Terraria/ExplosiveJackOLantern",
  "Terraria/Stake"
]) {
  assert(!aaManualStageItems.has(item), `${item} must resolve from acquisition evidence`);
}

for (const [itemName, stageId] of Object.entries({
  ChaosBustershot: "plantera",
  ChaosChain: "plantera",
  ChaosChestplate: "plantera",
  ChaosHelmetMage: "plantera",
  ChaosHelmetMelee: "plantera",
  ChaosHelmetRanged: "plantera",
  ChaosHelmetSummoner: "plantera",
  ChaosJavelin: "plantera",
  ChaosLeggings: "plantera",
  ChaosRitual: "plantera",
  ChaosWings: "plantera",
  ChaosYari: "plantera",
  Ikari: "shen-doragon",
  PerfectChaos: "shen-doragon",
  PerfectChaosBustershot: "shen-doragon",
  PerfectChaosChain: "shen-doragon",
  PerfectChaosJavelin: "shen-doragon",
  PerfectChaosRitual: "shen-doragon",
  PerfectChaosYari: "shen-doragon",
  BoneArrow: "start",
  ReaperArrow: "plantera",
  TerraArrow: "plantera",
  PulseBow: "skeletron-prime",
  ApollosWrath: "skeletron-prime",
  SlapHand: "wall-of-flesh",
  SlapBone: "shen-doragon",
  M79Round: "start"
})) {
  assert.equal(aaEntry(itemName)?.evaluations?.[0]?.stageId, stageId,
    `AAModClassic: ${itemName} must follow its recovered acquisition chain`);
}

const fargoSupport = readJson(path.join(modsRoot, "FargowiltasSouls", "support.json"));
assert(fargoSupport.requiredMods.some(mod => mod.name === "FargowiltasSouls"));
assert(fargoSupport.requiredMods.some(mod => mod.name === "Fargowiltas"));
const fargoModStages = fargoSupport.stages.filter(stage => stage.iconMod === "FargowiltasSouls");
assert.equal(fargoModStages.length, 19);
for (const npc of ["Escarghost", "Tyrantlion", "DragonSnatcher"]) {
  const stage = fargoModStages.find(entry => entry.iconNpc === npc);
  assert.equal(stage.unlock.key, `Downed${npc}`);
  assert.deepEqual(stage.dropSources, [`FargowiltasSouls/${npc}`]);
}
assert.equal(fargoModStages.find(stage => stage.id === "lifelight").iconNpc, "Lifelight");
assert(fargoModStages.every(stage =>
  stage.name.key === `Mods.FargowiltasSouls.NPCs.${stage.iconNpc}.DisplayName`
  && typeof stage.name["en-US"] === "string"
  && typeof stage.name["ru-RU"] === "string"),
"Fargo's Souls stages must use live mod localization keys with built-in fallbacks");
assert.deepEqual(
  fargoModStages.find(stage => stage.id === "cursed-coffin")?.name,
  {
    key: "Mods.FargowiltasSouls.NPCs.CursedCoffin.DisplayName",
    "en-US": "Cursed Coffin",
    "ru-RU": "Скверный Саркофаг"
  });
assert.deepEqual(
  fargoModStages.find(stage => stage.id === "shadow-champion")?.name,
  {
    key: "Mods.FargowiltasSouls.NPCs.ShadowChampion.DisplayName",
    "en-US": "Champion of Death",
    "ru-RU": "Чемпион Смерти"
  });
assert.deepEqual(
  fargoModStages.find(stage => stage.id === "cosmos-champion")?.name,
  {
    key: "Mods.FargowiltasSouls.NPCs.CosmosChampion.DisplayName",
    "en-US": "Eridanus, Champion of Cosmos",
    "ru-RU": "Эридан, чемпион Космоса"
  });

const redemptionSupport = readJson(path.join(modsRoot, "Redemption", "support.json"));
const redemptionModStages = redemptionSupport.stages.filter(stage => stage.iconMod === "Redemption");
assert(redemptionModStages.every(stage =>
  !stage.name.key
  && typeof stage.name["en-US"] === "string"
  && typeof stage.name["ru-RU"] === "string"),
"Redemption stages without built-in Russian localization must use the copied Project tRU names");
assert.equal(redemptionModStages.find(stage => stage.id === "fowl-emperor")?.name["ru-RU"],
  "Кудашный император");
assert.equal(redemptionModStages.find(stage => stage.id === "nebuleus")?.name["ru-RU"],
  "Небулеус, Ангел космоса");

const testSupport = {
  id: "test",
  stages: [{ id: "start" }, { id: "boss" }]
};
const validRule = {
  format: "ProgressionJournalAgentRules",
  version: 1,
  profileId: "test",
  rules: [
    {
      id: "verified-item",
      kind: "item-stage",
      item: "Test/Sword",
      stageId: "boss",
      sourceUrl: "https://example.invalid/wiki/Sword",
      sourceVersion: "revision-1",
      checkedAt: "2026-06-13",
      reason: "The official source states that the sword is unlocked after the boss."
    },
    {
      id: "recommendation-only-item",
      kind: "item-stage",
      availabilityEvidence: false,
      item: "Test/GuideSword",
      stageId: "boss",
      sourceUrl: "https://example.invalid/wiki/Class_Setups",
      sourceVersion: "revision-1",
      checkedAt: "2026-06-13",
      reason: "The guide recommends this item but does not prove its acquisition stage."
    },
    {
      id: "verified-sources",
      kind: "source-stage",
      sources: ["Test/EnemyA", "Test/EnemyB"],
      stageId: "boss",
      sourceUrl: "https://example.invalid/source/Enemies",
      sourceVersion: "revision-1",
      checkedAt: "2026-06-13",
      reason: "The official source gives both enemies the same progression gate."
    },
    {
      id: "verified-overrides",
      kind: "item-override",
      items: ["Test/HelmetA", "Test/HelmetB"],
      override: { classes: ["melee"] },
      sourceUrl: "https://example.invalid/source/Helmets",
      sourceVersion: "revision-1",
      checkedAt: "2026-06-15",
      reason: "Both helmets have the same class-specific equip effect."
    },
    {
      id: "verified-fishing",
      kind: "fishing-source",
      item: "Test/Amulet",
      conditions: [{ "en-US": "In test water", "ru-RU": "В тестовой воде" }],
      sourceUrl: "https://example.invalid/source/Fishing",
      sourceVersion: "revision-1",
      checkedAt: "2026-06-15",
      reason: "The item is returned by the custom fishing hook in this biome."
    },
    {
      id: "verified-world-source",
      kind: "world-source",
      item: "Test/WorldBlade",
      stageId: "boss",
      sourceName: "Buried Test Chest",
      sourceReference: "Test/BuriedTestChest",
      sourceUrl: "https://example.invalid/source/WorldGeneration",
      sourceVersion: "revision-1",
      checkedAt: "2026-08-12",
      reason: "The item is placed in the named chest during world generation."
    }
  ],
  ignoredItems: [],
  ignoredIssues: []
};
const shopRule = {
  ...validRule.rules[0],
  kind: "condition-stage",
  stageId: "boss",
  sources: ["shop"],
  sourceIds: ["Test/Shop"],
  anyConditionKeys: ["Test.First", "Test.Second"]
};
const alternatives = normalizeAgentRules({ ...validRule, rules: [shopRule] }, testSupport);
assert.deepEqual(alternatives.problems, []);
assert.deepEqual(alternatives.assignments.conditionStages.map(rule => rule.conditionKeys),
  [["Test.First"], ["Test.Second"]]);
assert(alternatives.assignments.conditionStages.every(rule =>
  rule.sourceIds[0] === "Test/Shop" && rule.sources[0] === "shop" && rule.stageId === "boss"));
assert(normalizeAgentRules({
  ...validRule, rules: [{ ...shopRule, conditionKeys: ["Test.Composite"] }]
}, testSupport).problems.length > 0);

const normalized = normalizeAgentRules(validRule, testSupport);
assert.deepEqual(normalized.problems, []);
assert.equal(normalized.assignments.itemStages["Test/Sword"], "boss");
assert.equal(normalized.assignments.itemStages["Test/GuideSword"], undefined);
assert.equal(normalized.assignments.sourceStages["Test/EnemyA"], "boss");
assert.equal(normalized.assignments.sourceStages["Test/EnemyB"], "boss");
assert.deepEqual(normalized.assignments.itemOverrides["Test/HelmetA"], { classes: ["melee"] });
assert.deepEqual(normalized.assignments.itemOverrides["Test/HelmetB"], { classes: ["melee"] });
assert.deepEqual(normalized.assignments.fishingSources["Test/Amulet"], [{
  conditions: [{ "en-US": "In test water", "ru-RU": "В тестовой воде" }]
}]);
assert.equal(normalized.assignments.itemStages["Test/WorldBlade"], "boss");
assert.deepEqual(normalized.assignments.worldGenSources, [{
  item: "Test/WorldBlade",
  sourceName: "Buried Test Chest",
  sourceReference: "Test/BuriedTestChest",
  sourceItem: "",
  dropRate: 1,
  stackMin: 1,
  stackMax: 1,
  showDropRate: false,
  conditions: []
}]);
const migration = applyConfirmedAvailabilityChecks(
  {
    fishing: [{
      targetType: "item",
      target: "Test/Amulet",
      earliestStageIndex: 1
    }],
    npcAvailability: [
      { npc: "Test/EnemyA", observed: true, earliestStageIndex: 1 },
      { npc: "Test/EnemyB", observed: true, earliestStageIndex: 1 }
    ]
  },
  testSupport,
  normalized.assignments,
  normalized.availabilityChecks);
assert.equal(migration.confirmed, 3);
assert.equal(migration.pending, 0);
assert.equal(normalized.assignments.sourceStages["Test/EnemyA"], undefined);
assert.equal(normalized.assignments.sourceStages["Test/EnemyB"], undefined);
assert.equal(normalized.assignments.fishingSources["Test/Amulet"], undefined);
const mismatchedMigration = applyConfirmedAvailabilityChecks(
  {
    fishing: [],
    npcAvailability: [
      { npc: "Test/EnemyA", observed: true, earliestStageIndex: 0 }
    ]
  },
  testSupport,
  { sourceStages: { "Test/EnemyA": "boss" }, fishingSources: {} },
  [{
    id: "wrong-stage",
    kind: "npc-source",
    target: "Test/EnemyA",
    expectedStageId: "boss"
  }]);
assert.equal(mismatchedMigration.confirmed, 0);
assert.equal(mismatchedMigration.mismatched, 1);
const runtimeCoverage = auditRuntimeSourceCoverage(
  {
    items: [{ id: "Test/Blade" }],
    npcs: [{ id: "Test/Enemy" }, { id: "Test/Merchant" }],
    drops: [{
      sourceType: "npc",
      source: "Test/Enemy",
      item: "Test/Blade"
    }, {
      sourceType: "npc",
      source: "Test/Merchant",
      item: "Test/Blade"
    }],
    shops: [{
      npc: "Test/Merchant",
      item: "Test/Blade"
    }],
    fishing: [],
    npcAvailability: [
      {
        npc: "Test/Enemy",
        kind: "spawn",
        observed: true,
        earliestStageIndex: 0
      },
      {
        npc: "Test/Merchant",
        kind: "town",
        observed: false,
        earliestStageIndex: -1
      }
    ]
  },
  {
    stages: [{ id: "start" }],
    events: [{
      id: "test-shop-event",
      stageId: "start",
      shops: ["Test/Merchant"]
    }]
  });
assert.deepEqual(runtimeCoverage.errors, []);
assert.equal(runtimeCoverage.observedSpawnCount, 1);
assert.equal(runtimeCoverage.spawnCount, 1);
assert.equal(runtimeCoverage.observed[0]?.source, "Test/Enemy");
assert.equal(runtimeCoverage.declared[0]?.source, "Test/Merchant");
assert.deepEqual(runtimeCoverage.uncovered, []);
const emptyRuntimeCoverage = auditRuntimeSourceCoverage(
  {
    items: [],
    npcs: [{ id: "Test/Enemy" }],
    drops: [],
    shops: [],
    fishing: [],
    npcAvailability: [{
      npc: "Test/Enemy",
      kind: "spawn",
      observed: false,
      earliestStageIndex: -1
    }]
  },
  { stages: [{ id: "start" }] });
assert(emptyRuntimeCoverage.errors.some(error =>
  error.includes("ordinary NPC runtime probe produced 0 observations")));
const invalid = normalizeAgentRules({
  ...validRule,
  rules: [{ kind: "item-stage", item: "Test/Sword", stageId: "boss" }]
}, testSupport);
assert(invalid.problems.some(problem => problem.includes("sourceUrl")));
assert(invalid.problems.some(problem => problem.includes("checkedAt")));

const vanillaSourceSupport = {
  initialStations: [],
  events: [
    { stageId: "goblin-stage", eventCategory: "GoblinArmy" },
    { stageId: "start", eventCategory: "BloodMoon" },
    { stageId: "plantera", eventCategory: "FrostMoon" }
  ],
  stages: [
    { id: "start", unlock: { type: "always" } },
    { id: "goblin-stage", unlock: { type: "vanilla-flag", key: "downedBoss1" } },
    { id: "world-evil", unlock: { type: "vanilla-flag", key: "downedBoss2" } },
    { id: "dungeon", unlock: { type: "vanilla-flag", key: "downedBoss3" } },
    { id: "hardmode", unlock: { type: "vanilla-flag", key: "hardMode" } },
    { id: "destroyer", unlock: { type: "vanilla-flag", key: "downedMechBoss1" } },
    { id: "skeletron-prime", unlock: { type: "vanilla-flag", key: "downedMechBoss3" } },
    { id: "plantera", unlock: { type: "vanilla-flag", key: "downedPlantBoss" } }
  ]
};
const vanillaSources = applyVanillaSourceCatalog(vanillaSourceSupport, {
  recipes: [{
    result: "Terraria/FireGauntlet",
    ingredients: [{ item: "Test/LateMaterial", stack: 1 }],
    stations: [],
    conditions: []
  }],
  npcAvailability: [
    ["Terraria/Skeleton", "spawn", 0],
    ["Terraria/Harpy", "spawn", 0],
    ["Terraria/VampireBat", "spawn", 4],
    ["Terraria/DD2Bartender", "town", 2],
    ["Terraria/ArmsDealer", "town", 0],
    ["Terraria/SkeletonMerchant", "town", 0],
    ["Terraria/Cyborg", "town", 7]
  ].map(([npc, kind, earliestStageIndex]) => ({
    npc,
    kind,
    observed: true,
    earliestStageIndex
  })),
  shops: []
});
const vanillaSourcesWithoutEventStages = applyVanillaSourceCatalog({
  ...vanillaSourceSupport,
  events: []
});
assert(vanillaSourcesWithoutEventStages.stages[0]
  .include.includes("Terraria/TinkerersWorkshop"));
assert(vanillaSourcesWithoutEventStages.stages[0]
  .shops.includes("Terraria/GoblinTinkerer"));
assert(vanillaSources.initialStations.includes("Terraria/DemonAltar"));
assert(vanillaSources.initialStations.includes("Terraria/Hellforge"));
assert(vanillaSources.initialStations.includes("Terraria/Tombstones"));
assert(vanillaSources.initialItems.includes("Terraria/PinkGel"));
const flower = "Terraria/AbigailsFlower";
const flowerSnapshot = { items: [{ id: flower }], drops: [] };
assert.deepEqual(applyVanillaSourceCatalog(vanillaSourceSupport, flowerSnapshot).worldGenSources,
  [{ item: flower, sourceReference: flower }]);
for (const sourceType of ["tile", "world"]) {
  const observed = applyVanillaSourceCatalog(vanillaSourceSupport, {
    ...flowerSnapshot,
    drops: [{ sourceType, source: flower, item: flower }]
  });
  assert(!observed.worldGenSources?.some(source => source.item === flower),
    "An observed Abigail's Flower source must take precedence over the fallback");
}
assert(vanillaSources.initialItems.includes("Terraria/AbigailsFlower"));
assert(vanillaSources.initialItems.includes("Terraria/Sunflower"));
assert(vanillaSources.initialItems.includes("Terraria/Seed"));
assert(vanillaSources.initialItems.includes("Terraria/JungleRose"));
assert(vanillaSources.initialItems.includes("Terraria/GlowingMushroom"));
assert(vanillaSources.initialItems.includes("Terraria/Shroomerang"));
assert(vanillaSources.initialItems.includes("Terraria/EbonstoneBlock"));
assert(vanillaSources.initialItems.includes("Terraria/CrimstoneBlock"));
assert(!vanillaSources.initialItems.includes("Terraria/Grapes"),
  "Hardmode enemy drops must not be treated as initially available");
assert(vanillaSources.initialVisibleItems.includes("Terraria/Shroomerang"));
assert(vanillaSources.initialVisibleItems.includes("Terraria/AbigailsFlower"));
assert(vanillaSources.initialVisibleItems.includes("Terraria/Sunflower"));
assert(vanillaSources.initialVisibleItems.includes("Terraria/Seed"));
for (const fruit of [
  "Apple",
  "Apricot",
  "Grapefruit",
  "Lemon",
  "Peach",
  "Cherry",
  "Plum",
  "BlackCurrant",
  "Elderberry",
  "BloodOrange",
  "Rambutan",
  "Mango",
  "Pineapple",
  "Banana",
  "Coconut",
  "Pomegranate",
  "SpicyPepper"
]) {
  assert(vanillaSources.initialItems.includes(`Terraria/${fruit}`),
    `${fruit} must be available before Hardmode`);
  assert(vanillaSources.initialVisibleItems.includes(`Terraria/${fruit}`),
    `${fruit} must be visible before Hardmode`);
}
assert(!vanillaSources.initialItems.includes("Terraria/Dragonfruit"));
assert(!vanillaSources.initialItems.includes("Terraria/Starfruit"));
assert(vanillaSources.stages.find(stage => stage.id === "hardmode")
  .include.includes("Terraria/Dragonfruit"));
assert(vanillaSources.stages.find(stage => stage.id === "hardmode")
  .include.includes("Terraria/Starfruit"));
assert(vanillaSources.stages.find(stage => stage.id === "start")
  .enemies.includes("Terraria/WindyBalloon"));
for (const itemId of [
  "Terraria/Arkhalis",
  "Terraria/RedsYoyo",
  "Terraria/ValkyrieYoyo"
]) {
  assert(vanillaSources.stages.find(stage => stage.id === "hardmode")
    .include.includes(itemId));
  assert.equal(vanillaSources.itemStageFloors[itemId], "hardmode");
}
assert.equal(vanillaSources.itemOverrides["Terraria/FirstFractal"]?.exclude, true);
assert.equal(vanillaSources.itemOverrides["Terraria/SkeletonBow"]?.exclude, true);
assert(vanillaSources.stages[0].enemies?.includes("Terraria/GiantWormHead"));
assert(vanillaSources.stages[0].shops?.includes("Terraria/TravellingMerchant"));
assert(!vanillaSources.stages[0].enemies?.includes("Terraria/Skeleton"));
assert(!vanillaSources.stages.find(stage => stage.id === "world-evil")
  .shops?.includes("Terraria/DD2Bartender"));
assert(!vanillaSources.conditionUnlocks?.some(rule =>
  rule.sourceIds?.includes("Terraria/DD2Bartender")));
assert(!vanillaSources.stages.find(stage => stage.id === "start")
  .shops?.includes("Terraria/ArmsDealer"));
assert(!vanillaSources.stages.find(stage => stage.id === "start")
  .shops?.includes("Terraria/SkeletonMerchant"));
assert(!vanillaSources.stages.find(stage => stage.id === "start")
  .enemies?.includes("Terraria/Harpy"));
assert(vanillaSources.stages.find(stage => stage.id === "goblin-stage")
  .include.includes("Terraria/TinkerersWorkshop"));
assert(vanillaSources.stages.find(stage => stage.id === "start")
  .enemies.includes("Terraria/ZombieMerman"));
assert(vanillaSources.events.find(event => event.eventCategory === "BloodMoon")
  .enemies.includes("Terraria/ZombieMerman"));
assert(vanillaSources.stages.find(stage => stage.id === "start")
  .enemies.includes("Terraria/GoblinScout"));
assert(vanillaSources.events.find(event => event.eventCategory === "BloodMoon")
  .enemies.includes("Terraria/Clown"));
assert.equal(vanillaSources.sourceStageFloors["Terraria/Clown"], "hardmode");
assert(vanillaSources.stages.find(stage => stage.id === "dungeon")
  .stations.includes("Terraria/AlchemyTable"));
assert(vanillaSources.stages.find(stage => stage.id === "hardmode")
  .include.includes("Terraria/AdamantiteForge"));
assert(vanillaSources.stages.find(stage => stage.id === "hardmode")
  .include.includes("Terraria/FinWings"));
assert(vanillaSources.stages.find(stage => stage.id === "hardmode")
  .include.includes("Terraria/RainbowDye"));
assert.equal(vanillaSources.sourceStageFloors["Terraria/BloodNautilus"], "hardmode");
assert(vanillaSources.stages.find(stage => stage.id === "hardmode")
  .enemies.includes("Terraria/BloodNautilus"));
assert(vanillaSources.stages.find(stage => stage.id === "hardmode")
  .enemies?.includes("Terraria/SnowmanGangsta"));
assert(!vanillaSources.stages.find(stage => stage.id === "hardmode")
  .enemies?.includes("Terraria/VampireBat"));
assert(vanillaSources.stages.find(stage => stage.id === "destroyer")
  .enemies?.includes("Terraria/Vampire"));
assert(vanillaSources.stages.find(stage => stage.id === "skeletron-prime")
  .enemies?.includes("Terraria/Reaper"));
assert(!vanillaSources.stages.find(stage => stage.id === "plantera")
  .enemies?.includes("Terraria/Reaper"));
assert(!vanillaSources.stages.find(stage => stage.id === "plantera")
  .shops?.includes("Terraria/Cyborg"));
assert(vanillaSources.stages.find(stage => stage.id === "plantera")
  .enemies?.includes("Terraria/Lihzahrd"));
assert(vanillaSources.stages.find(stage => stage.id === "plantera")
  .enemies?.includes("Terraria/LihzahrdCrawler"));
assert(vanillaSources.stages.find(stage => stage.id === "plantera")
  .enemies?.includes("Terraria/FlyingSnake"));
assert(vanillaSources.stages.find(stage => stage.id === "plantera")
  .enemies?.includes("Terraria/Mothron"));
assert(!vanillaSources.stages.find(stage => stage.id === "plantera")
  .enemies?.includes("Terraria/SnowmanGangsta"));
assert(!vanillaSources.stages.find(stage => stage.id === "destroyer")
  ?.include?.includes("Terraria/FireGauntlet"));
assert.equal(vanillaSources.itemStageFloors["Terraria/FireGauntlet"], undefined);
assert(vanillaSources.stages.find(stage => stage.id === "world-evil")
  .include.includes("Terraria/MeteoriteBar"));
assert.equal(vanillaSources.itemStageFloors["Terraria/MeteoriteBar"], "world-evil");
assert.equal(vanillaSources.itemStageFloors["Terraria/FinWings"], "hardmode");
assert.equal(vanillaSources.stationStageFloors["Terraria/AlchemyTable"], "dungeon");

const prefixedConditionSnapshot = {
  format: "ProgressionJournalSnapshot",
  version: 4,
  items: [{
    id: "Test/ConditionWeapon",
    name: "Condition Weapon",
    damageClass: "Magic",
    damage: 10,
    defense: 0,
    headSlot: -1,
    bodySlot: -1,
    legSlot: -1,
    accessory: false,
    vanity: false,
    ammo: 0,
    useAmmo: 0,
    buffType: 0,
    buffTime: 0,
    consumable: false,
    potion: false,
    healLife: 0,
    healMana: 0,
    food: false,
    flask: false,
    maxStack: 1,
    createTile: -1,
    placedTile: "",
    createWall: -1,
    pick: 0,
    axe: 0,
    hammer: 0,
    mountType: -1,
    shoot: 1,
    sentry: false,
    sourceNamespace: "",
    classEffects: []
  }],
  npcs: [],
  recipes: [],
  shops: [],
  drops: [{
    sourceType: "npc",
    source: "Terraria/Harpy",
    item: "Test/ConditionWeapon",
    rate: 1,
    stackMin: 1,
    stackMax: 1,
    conditions: [{
      type: "Test.Condition",
      description: "Предметы: After defeating the Eye of Cthulhu"
    }]
  }],
  fishing: [],
  npcAvailability: [{
    npc: "Terraria/Harpy",
    kind: "spawn",
    observed: true,
    earliestStageIndex: 1,
    earliestStageName: "Eye",
    conditions: []
  }]
};
const prefixedConditionSupport = {
  id: "test.conditions",
  contentMods: ["Test"],
  classes: [{ id: "magic", damageClassNames: ["Magic"] }],
  conditionUnlocks: [{
    stageId: "eye",
    sources: ["drop"],
    conditionDescriptions: ["After defeating the Eye of Cthulhu"]
  }],
  stages: [
    { id: "start", name: { "en-US": "Start" }, unlock: { type: "always" } },
    { id: "eye", name: { "en-US": "Eye" }, unlock: { type: "vanilla-flag", key: "downedBoss1" } }
  ]
};
const prefixedConditionResult = generateProfile(
  prefixedConditionSnapshot,
  prefixedConditionSupport);
assert.equal(
  prefixedConditionResult.report.paths["Test/ConditionWeapon"]?.stage,
  "eye",
  "localized item-condition prefixes must not break stage matching");

const conditionAlgebraItem = (id, values = {}) => ({
  id,
  name: values.name ?? id.split("/").pop(),
  damageClass: values.damageClass ?? "Generic",
  damage: values.damage ?? 0,
  defense: 0,
  headSlot: -1,
  bodySlot: -1,
  legSlot: -1,
  accessory: false,
  vanity: false,
  ammo: values.ammo ?? 0,
  useAmmo: values.useAmmo ?? 0,
  buffType: values.buffType ?? 0,
  buffTime: 0,
  consumable: values.consumable ?? false,
  potion: false,
  healLife: 0,
  healMana: 0,
  food: values.food ?? false,
  flask: false,
  maxStack: values.maxStack ?? 1,
  createTile: -1,
  placedTile: "",
  createWall: -1,
  pick: 0,
  axe: 0,
  hammer: 0,
  mountType: -1,
  shoot: values.shoot ?? 0,
  sentry: false,
  sourceNamespace: values.sourceNamespace ?? "",
  classEffects: values.classEffects ?? []
});
const conditionAlgebraSnapshot = {
  format: "ProgressionJournalSnapshot",
  version: 4,
  items: [
    conditionAlgebraItem("Test/HardmodeWeapon", { damageClass: "Magic", damage: 20, shoot: 1 }),
    conditionAlgebraItem("Test/AllMechWeapon", { damageClass: "Melee", damage: 30, shoot: 1 }),
    conditionAlgebraItem("Test/NailGun", { name: "Гвоздемет", damageClass: "Ranged", damage: 40, shoot: 1 }),
    conditionAlgebraItem("Test/Nail", { name: "Гвоздь", damageClass: "Ranged", ammo: 1 }),
    conditionAlgebraItem("Test/HybridBlade", { damageClass: "MeleeRangedDamageClass", damage: 50, shoot: 1 }),
    conditionAlgebraItem("Test/ModeWeapon", { damageClass: "Magic", damage: 15, shoot: 1 }),
    conditionAlgebraItem("Test/NeverWeapon", { damageClass: "Ranged", damage: 15, shoot: 1 }),
    conditionAlgebraItem("Test/Food", { name: "Food", food: true, consumable: true, maxStack: 30 })
  ],
  npcs: [
    { id: "Test/Enemy" },
    { id: "Test/PlanteraEnemy" },
    { id: "Test/Merchant" }
  ],
  recipes: [],
  shops: [{
    npc: "Test/Merchant",
    shop: "TestShop",
    item: "Test/Nail",
    observed: true,
    earliestStageIndex: 0,
    conditions: [{ type: "Terraria.Condition", description: "Когда в инвентаре находится Гвоздемет" }]
  }],
  drops: [{
    sourceType: "npc",
    source: "Test/Enemy",
    item: "Test/HardmodeWeapon",
    rate: 1,
    conditions: [{ type: "Terraria.GameContent.ItemDropRules.Conditions+IsHardmode", description: "" }]
  }, {
    sourceType: "npc",
    source: "Test/Enemy",
    item: "Test/AllMechWeapon",
    rate: 1,
    conditions: [{ type: "Terraria.GameContent.ItemDropRules.Conditions+DownedAllMechBosses", description: "" }]
  }, {
    sourceType: "npc",
    source: "Test/Enemy",
    item: "Test/ModeWeapon",
    rate: 1,
    conditions: [{ type: "FargowiltasSouls.Core.ItemDropRules.Conditions.EModeDropCondition", description: "[i:FargowiltasSouls/Masochist] Шанс выпадения в режиме Вечность" }]
  }, {
    sourceType: "npc",
    source: "Test/Enemy",
    item: "Test/NeverWeapon",
    rate: 1,
    conditions: [{ type: "Terraria.GameContent.ItemDropRules.Conditions+NeverTrue", description: null }]
  }, {
    sourceType: "npc",
    source: "Test/PlanteraEnemy",
    item: "Test/NailGun",
    rate: 1,
    conditions: []
  }],
  fishing: [],
  npcAvailability: [{
    npc: "Test/Enemy",
    kind: "spawn",
    observed: true,
    earliestStageIndex: 0,
    earliestStageName: "Start",
    conditions: []
  }, {
    npc: "Test/PlanteraEnemy",
    kind: "spawn",
    observed: true,
    earliestStageIndex: 4,
    earliestStageName: "Plantera",
    conditions: []
  }, {
    npc: "Test/Merchant",
    kind: "town",
    observed: true,
    earliestStageIndex: 0,
    earliestStageName: "Start",
    conditions: []
  }]
};
const conditionAlgebraSupport = {
  id: "test.condition-algebra",
  contentMods: ["Test"],
  classes: [
    { id: "melee", damageClassNames: ["Melee"] },
    { id: "ranged", damageClassNames: ["Ranged"] },
    { id: "magic", damageClassNames: ["Magic"] }
  ],
  stages: [
    { id: "start", unlock: { type: "always" }, enemies: ["Test/Enemy"], shops: ["Test/Merchant"], include: ["Test/HybridBlade"] },
    { id: "wall-of-flesh", unlock: { type: "vanilla-flag", key: "hardMode" } },
    { id: "destroyer", unlock: { type: "vanilla-flag", key: "downedMechBoss1" } },
    { id: "skeletron-prime", unlock: { type: "vanilla-flag", key: "downedMechBoss3" } },
    { id: "plantera", unlock: { type: "vanilla-flag", key: "downedPlantBoss" }, enemies: ["Test/PlanteraEnemy"] }
  ]
};
const conditionAlgebraResult = generateProfile(
  conditionAlgebraSnapshot,
  conditionAlgebraSupport);
assert.equal(
  generatedStageOfProfile(conditionAlgebraResult.profile, "Test/HardmodeWeapon"),
  "wall-of-flesh",
  "IsHardmode conditions must become a progression gate");
assert.equal(
  generatedStageOfProfile(conditionAlgebraResult.profile, "Test/AllMechWeapon"),
  "skeletron-prime",
  "DownedAllMechBosses conditions must become an all-mechs gate");
assert.equal(
  generatedStageOfProfile(conditionAlgebraResult.profile, "Test/Nail"),
  "start",
  "Observed shops must trust earliestStageIndex instead of parsing inventory text");
assert.equal(
  generatedStageOfProfile(conditionAlgebraResult.profile, "Test/ModeWeapon"),
  "start",
  "Difficulty mode drop conditions must not block default availability");
assert.deepEqual(
  conditionAlgebraResult.profile.entries.find(entry =>
    (entry.itemGroups ?? []).flat().some(item => `${item.mod}/${item.item}` === "Test/HybridBlade"))?.classes,
  ["melee", "ranged"],
  "Hybrid damage classes must keep all confirmed classes");
assert(conditionAlgebraResult.review.issues.some(issue =>
  issue.kind === "unassigned-combat-item" && issue.item === "Test/Food"),
"Unassigned content-mod buff items must be surfaced for manual review");
assert(!conditionAlgebraResult.review.issues.some(issue =>
  issue.kind === "unassigned-combat-item" && issue.item === "Test/NeverWeapon"),
"NeverTrue-only items must not be reviewed as assignable combat equipment");

const ignore = fs.readFileSync(path.join(root, "build.txt"), "utf8");
for (const name of requiredFiles.filter(name => name !== "profile.json")) {
  assert(ignore.includes(`Profiles/Mods/*/${name}`), `${name} is not excluded from .tmod`);
}
assert(!ignore.includes("Profiles/Mods/*/profile.json"));
assert(ignore.includes("Tools/*"));
assert(ignore.includes("*.user"));
assert(ignore.includes("*.md"));
const registry = fs.readFileSync(
  path.join(root, "Data", "Profiles", "JournalProfileRegistry.cs"),
  "utf8");
assert(registry.includes('path.StartsWith("Profiles/Mods/"'));
assert(registry.includes('path.EndsWith("/profile.json"'));
assert(!registry.includes("Profiles/Builtin/"));
const unlockRegistry = fs.readFileSync(
  path.join(root, "Data", "Profiles", "JournalProfileUnlockRegistry.cs"), "utf8");
const flagEvaluation = unlockRegistry.slice(
  unlockRegistry.indexOf("private static bool TryResolveModFlag("),
  unlockRegistry.indexOf("internal static void PrepareModFlags("));
assert(registry.includes("JournalProfileUnlockRegistry.PrepareModFlags(Profiles.Values.Where(IsAvailable))")
  && flagEvaluation.includes("ModFlagResolvers.TryGetValue")
  && !/GetLoadableTypes|BindModFlags|FindModFlagResolver/.test(flagEvaluation),
"Stage buttons must read prebound mod flags without scanning assemblies when the journal opens");
const exporter = fs.readFileSync(
  path.join(root, "Commands", "ExportProgressionSnapshotCommand.cs"),
  "utf8");
const modEntryPoint = fs.readFileSync(path.join(root, "ProgressionJournal.cs"), "utf8");
const inputPlayer = fs.readFileSync(
  path.join(root, "Systems", "JournalInputPlayer.cs"),
  "utf8");
const builder = fs.readFileSync(path.join(root, "Tools", "BuildModProfiles.mjs"), "utf8");
assert(exporter.includes('public override string Usage => "/pjexport [mod name]"'));
assert(modEntryPoint.includes("ExportActiveSnapshotKeybind")
  && modEntryPoint.includes("Directory.Exists(SourceFolder)")
  && modEntryPoint.includes('ExportActiveSnapshotKeybindName, "None"')
  && inputPlayer.includes("ExportActiveDevelopmentSnapshot")
  && exporter.includes("internal static void ExportActiveDevelopmentSnapshot")
  && exporter.includes("JournalProfileRegistry.Active"),
"Development snapshot hotkey must be source-only, unbound by default, and export only the active profile");
assert(!exporter.includes("ExportAllDevelopmentSnapshots")
  && !inputPlayer.includes("ExportAllDevelopmentSnapshots"),
"Snapshot export must never batch profiles from different mod environments");
assert(exporter.includes("TryResolveLoadedMod")
  && exporter.includes("DisplayNameClean")
  && exporter.includes("JournalProfileIds.Vanilla")
  && exporter.includes("creating a development support scaffold")
  && exporter.includes("classes = progressionTemplate.Document.Classes")
  && exporter.includes("stages = progressionTemplate.Document.Stages"),
"New mods must bootstrap from vanilla stages without requiring an existing profile or internal-name lookup");
assert(englishLocalizationSource.includes("Keybinds:")
  && englishLocalizationSource.includes("ExportActiveSnapshot.DisplayName:")
  && russianLocalizationSource.includes("Keybinds:")
  && russianLocalizationSource.includes("ExportActiveSnapshot.DisplayName:"),
"The development snapshot keybind must have English and Russian labels");
assert(exporter.includes('Path.Combine(directory, "snapshot.json")'));
assert(exporter.includes("ResolveTransitiveDependencies(targetMod)"));
assert(exporter.includes('!mod.Name.Equals("ModLoader"'));
assert(exporter.includes(".Prepend(targetMod)"),
  "Development support scaffolds must list the target mod before its dependencies");
assert(builder.includes("rule.sources ?? (rule.source ? [rule.source] : [])"));
assert(builder.includes("rule.items ?? (rule.item ? [rule.item] : [])"));
assert(exporter.includes("File.Move(temporaryPath, path, overwrite: true)"));
assert(exporter.includes("EnvironmentMods = ModLoader.Mods"));
assert(
  exporter.includes("result[property.Name] = property.Value.GetString() ?? string.Empty"),
  "English vanilla item names must tolerate duplicate localization keys",
);

console.log("Mod profile pipeline tests: OK");

function generatedStageOfProfile(profile, itemId) {
  const [mod, item] = itemId.split("/");
  const entry = [...profile.entries, ...(profile.combatBuffs ?? [])].find(value =>
    (value.itemGroups ?? []).flat().some(reference =>
      reference.mod === mod && reference.item === item));
  return entry?.evaluations?.[0]?.stageId ?? entry?.stageId;
}

function modOf(reference) {
  return reference.split("/", 1)[0];
}
