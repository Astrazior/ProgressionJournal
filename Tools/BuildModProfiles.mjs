import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import {
  generateProfile,
  readJson,
  writeJson
} from "./ProfileGeneratorCore.mjs";
import { resolveSnapshotStageIndex } from "./SnapshotStageResolver.mjs";
import {
  accumulatePositiveProbeEvidence,
  buildKnowledgeBase,
  createSnapshotView
} from "./KnowledgeBase.mjs";
import { applyVanillaSourceCatalog } from "./VanillaSourceCatalog.mjs";

const root = path.resolve(import.meta.dirname, "..");
const modsRoot = path.join(root, "Profiles", "Mods");
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = spawnSync(
    process.execPath,
    [path.join(import.meta.dirname, "BuildModProfilesSafely.mjs"), ...process.argv.slice(2)],
    { cwd: root, stdio: "inherit" });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

export function buildModProfile(modName, options = {}) {
  const directory = path.join(modsRoot, modName);
  const outputDirectory = options.outputDirectory ?? directory;
  const supportPath = path.join(directory, "support.json");
  if (!fs.existsSync(supportPath)) {
    throw new Error(`Missing Profiles/Mods/${modName}/support.json.`);
  }

  const support = readJson(supportPath);
  validateSupport(support, modName);
  const exportedSnapshot = readRequiredJson(directory, "snapshot.json");
  validateSnapshot(exportedSnapshot, support);
  const previousKnowledge = options.resetProbeEvidence
    ? null
    : readOptionalJson(directory, "knowledge.json", null);
  const accumulatedEvidence = accumulatePositiveProbeEvidence(
    exportedSnapshot,
    previousKnowledge,
    support.stages ?? []);
  const knowledge = buildKnowledgeBase(accumulatedEvidence.snapshot);
  const snapshot = createSnapshotView(knowledge);
  const agentRules = readOptionalJson(
    directory,
    "agent-rules.json",
    emptyAgentRules(support.id));
  const recommendations = readOptionalJson(directory, "recommendations.json", null);
  const { assignments, availabilityChecks, evidence, problems } =
    normalizeAgentRules(agentRules, support);
  if (problems.length > 0) {
    throw new Error(`Invalid agent-rules.json:\n- ${problems.join("\n- ")}`);
  }
  const legacyAssignments = structuredClone(assignments);
  const availabilityMigration = applyConfirmedAvailabilityChecks(
    snapshot,
    support,
    assignments,
    availabilityChecks);

  const manifest = {
    ...support,
    wikiSource: support.recommendationSource ?? support.wikiSource,
    wikiStageMap: support.recommendationStageMap ?? support.wikiStageMap
  };
  const { profile, report: generationReport, review } = generateProfile(
    knowledge,
    manifest,
    recommendations,
    assignments);
  if (availabilityMigration.confirmed > 0) {
    const legacyProfile = generateProfile(
      knowledge,
      manifest,
      recommendations,
      legacyAssignments).profile;
    availabilityMigration.stageComparison =
      compareProfileStages(legacyProfile, profile);
  }
  const effectiveAssignments = structuredClone(assignments);
  for (const entry of generationReport.manualAvailabilityPriority?.suppressed?.itemStages ?? []) {
    delete effectiveAssignments.itemStages[entry.value];
  }
  for (const entry of generationReport.manualAvailabilityPriority?.suppressed?.sourceStages ?? []) {
    delete effectiveAssignments.sourceStages[entry.value];
  }
  for (const entry of generationReport.manualAvailabilityPriority?.suppressed?.stationStages ?? []) {
    delete effectiveAssignments.stationStages[entry.value];
  }
  const audit = auditProfile(
    profile,
    generationReport,
    support,
    snapshot,
    effectiveAssignments);
  const report = {
    format: "ProgressionJournalModProfileReport",
    version: 1,
    targetMod: support.targetMod,
    profileId: support.id,
    generatedAtUtc: new Date().toISOString(),
    snapshot: {
      version: snapshot.version,
      generatedAtUtc: snapshot.generatedAtUtc,
      targetMod: snapshot.targetMod ?? support.targetMod,
      mods: snapshot.mods ?? [],
      accumulatedProbeEvidence: accumulatedEvidence.report
    },
    agentRules: {
      rules: agentRules.rules?.length ?? 0,
      ignoredItems: agentRules.ignoredItems?.length ?? 0,
      ignoredIssues: agentRules.ignoredIssues?.length ?? 0,
      evidence,
      availabilityMigration
    },
    review: review.summary,
    audit,
    ready: audit.errors.length === 0
      && review.summary.total === 0
      && generationReport.profileItemSourceGapCount === 0,
    generation: generationReport
  };
  const itemAudit = createItemAudit(snapshot, profile, generationReport, support);
  const sourceGaps = createSourceGapReport(snapshot, generationReport, support);
  const excludedNoncombatItems = createExcludedNoncombatReport(
    snapshot,
    generationReport,
    support);

  fs.mkdirSync(outputDirectory, { recursive: true });
  writeJson(path.join(outputDirectory, "profile.json"), profile);
  writeJson(path.join(outputDirectory, "knowledge.json"), knowledge);
  writeJson(path.join(outputDirectory, "review.json"), review);
  writeJson(path.join(outputDirectory, "report.json"), report);
  writeJson(path.join(outputDirectory, "item-audit.json"), itemAudit);
  writeJson(path.join(outputDirectory, "source-gaps.json"), sourceGaps);
  writeJson(
    path.join(outputDirectory, "excluded-noncombat-items.json"),
    excludedNoncombatItems);

  const state = report.ready ? "READY" : "needs review";
  console.log(
    `${modName}: ${profile.entries.length} equipment, `
    + `${profile.combatBuffs.length} buffs, ${review.summary.total} review, ${state}`);
  console.log(
    `  Items: ${itemAudit.summary.snapshotItems} snapshot, `
    + `${itemAudit.summary.profileItemReferences} profile references; `
    + `${itemAudit.summary.profileSourceGaps} profile source gaps; `
    + `${itemAudit.summary.unresolvedAvailability} unresolved, `
    + `${itemAudit.summary.unavailableCombat} unavailable, `
    + `${itemAudit.summary.noAcquisitionPath} without acquisition path`);
  console.log(
    `  NPC runtime: spawn ${audit.sourceCoverage.observedSpawnCount}`
    + `/${audit.sourceCoverage.spawnCount}, town ${audit.sourceCoverage.observedTownCount}`
    + `/${audit.sourceCoverage.townCount}; sources: ${audit.sourceCoverage.observed.length} observed, `
    + `${audit.sourceCoverage.declared.length} manual, ${audit.sourceCoverage.uncovered.length} uncovered; `
      + `probe failures: ${(snapshot.npcSpawnProbe?.failures ?? []).length}`);
  if (accumulatedEvidence.report.compatible) {
    console.log(
      `  Retained positive probe evidence: NPC ${accumulatedEvidence.report.npcAvailability}, `
      + `shops ${accumulatedEvidence.report.shops}, fishing ${accumulatedEvidence.report.fishing}`);
  }
  if (snapshot.npcSpawnProbe) {
    console.log(
      `  Probe stages: candidates ${snapshot.npcSpawnProbe.candidates}, `
      + `mod templates ${snapshot.npcSpawnProbe.modNpcTemplates}, `
      + `contexts/rate-blocked ${snapshot.npcSpawnProbe.contexts ?? 0}`
      + `/${snapshot.npcSpawnProbe.rateBlocked ?? 0}, `
      + `positive/chosen/full ${snapshot.npcSpawnProbe.positiveSpawnChance}`
      + `/${snapshot.npcSpawnProbe.chosenSpawn}/${snapshot.npcSpawnProbe.fullSpawn}, `
      + `raw observed ${snapshot.npcSpawnProbe.rawObserved}`);
    console.log(
      `  Full spawn: contexts ${snapshot.npcSpawnProbe.fullSpawnContexts ?? 0}, `
      + `attempts/successful ${snapshot.npcSpawnProbe.fullSpawnAttempts ?? 0}`
      + `/${snapshot.npcSpawnProbe.fullSpawnSuccessfulAttempts ?? 0}, `
      + `spawned instances ${snapshot.npcSpawnProbe.fullSpawnedNpcInstances ?? 0}`);
  }
}

export function createItemAudit(snapshot, profile, generationReport, support) {
  const contentMods = new Set(snapshot.contentMods ?? support.contentMods ?? [support.targetMod]);
  const profileItems = new Map();
  for (const entry of profile.entries ?? []) {
    const stage = entry.evaluations?.[0]?.stageId ?? entry.stageId ?? "";
    for (const item of (entry.itemGroups ?? []).flat()) {
      profileItems.set(`${item.mod}/${item.item}`, { kind: "equipment", stage });
    }
  }
  for (const entry of profile.combatBuffs ?? []) {
    const stage = entry.stageId ?? entry.evaluations?.[0]?.stageId ?? "";
    for (const item of (entry.itemGroups ?? []).flat()) {
      profileItems.set(`${item.mod}/${item.item}`, { kind: "buff", stage });
    }
  }

  const excluded = new Map();
  for (const record of generationReport.excludedItems ?? []) {
    const existing = excluded.get(record.id) ?? { stages: new Set(), reasons: new Set() };
    if (record.stage) existing.stages.add(record.stage);
    if (record.reason) existing.reasons.add(record.reason);
    excluded.set(record.id, existing);
  }
  const unresolved = new Map(
    (generationReport.unresolvedAvailabilityItems ?? []).map(record => [record.item, record]));
  const unavailable = new Map(
    (generationReport.unavailableCombatItems ?? []).map(record => [record.item, record]));
  const sourceGapItems = new Set(
    (generationReport.profileItemSourceGaps ?? []).map(record => record.item));
  const paths = generationReport.paths ?? {};

  const items = (snapshot.items ?? [])
    .map(item => {
      const mod = item.id.includes("/") ? item.id.slice(0, item.id.indexOf("/")) : "";
      const profileItem = profileItems.get(item.id);
      const unresolvedItem = unresolved.get(item.id);
      const unavailableItem = unavailable.get(item.id);
      const excludedItem = excluded.get(item.id);
      const pathInfo = paths[item.id];
      let status = "no-acquisition-path";
      let reason = "No acquisition path was resolved.";
      let stage = pathInfo?.stage ?? "";
      let via = pathInfo?.via ?? "";

      if (profileItem) {
        status = profileItem.kind;
        reason = "Included in the generated profile.";
        stage = profileItem.stage;
      } else if (unresolvedItem) {
        status = "unresolved-availability";
        reason = "Combat item has no proven acquisition source.";
      } else if (unavailableItem) {
        status = "unavailable-combat";
        reason = "Known acquisition evidence is unavailable under the profile rules.";
      } else if (excludedItem) {
        status = "excluded";
        reason = [...excludedItem.reasons].sort().join("; ") || "Excluded by item classification.";
      } else if (pathInfo) {
        status = "acquired-non-profile";
        reason = "Acquisition path resolved, but the item is not a profile entry.";
      }

      return {
        id: item.id,
        name: item.name ?? "",
        mod,
        contentItem: mod !== "Terraria" && contentMods.has(mod),
        status,
        stage,
        via,
        reason,
        ...(sourceGapItems.has(item.id) ? { sourceGap: true } : {}),
        evidence: pathInfo?.evidence ?? null
      };
    })
    .sort((left, right) => left.id.localeCompare(right.id));
  const countStatus = status => items.filter(item => item.status === status).length;

  return {
    format: "ProgressionJournalItemAudit",
    version: 2,
    targetMod: snapshot.targetMod ?? support.targetMod,
    profileId: profile.id ?? support.id,
    generatedAtUtc: new Date().toISOString(),
    snapshotGeneratedAtUtc: snapshot.generatedAtUtc ?? "",
    summary: {
      snapshotItems: items.length,
      contentItems: items.filter(item => item.contentItem).length,
      profileEntries: (profile.entries ?? []).length,
      profileBuffEntries: (profile.combatBuffs ?? []).length,
      profileItemReferences: countStatus("equipment") + countStatus("buff"),
      equipmentReferences: countStatus("equipment"),
      buffReferences: countStatus("buff"),
      profileSourceGaps: items.filter(item => item.sourceGap).length,
      excluded: countStatus("excluded"),
      acquiredNonProfile: countStatus("acquired-non-profile"),
      unresolvedAvailability: countStatus("unresolved-availability"),
      unavailableCombat: countStatus("unavailable-combat"),
      noAcquisitionPath: countStatus("no-acquisition-path")
    },
    items
  };
}

export function createSourceGapReport(snapshot, generationReport, support) {
  const items = structuredClone(generationReport.profileItemSourceGaps ?? []);
  const runtimeCatalogIncluded = Array.isArray(snapshot.knownSourceItems);
  return {
    format: "ProgressionJournalSourceGapReport",
    version: 1,
    targetMod: snapshot.targetMod ?? support.targetMod,
    generatedAtUtc: new Date().toISOString(),
    snapshotGeneratedAtUtc: snapshot.generatedAtUtc ?? "",
    runtimeCatalogIncluded,
    note: runtimeCatalogIncluded
      ? "All runtime source catalogs exported by snapshot version 8 or newer are included."
      : "Legacy snapshot: explicit vanilla sources are included, but rerun /pjexport for full runtime catalog coverage.",
    count: items.length,
    items
  };
}

export function createExcludedNoncombatReport(snapshot, generationReport, support) {
  const itemById = new Map((snapshot.items ?? []).map(item => [item.id, item]));
  const contentMods = new Set(
    snapshot.contentMods ?? support.contentMods ?? [support.targetMod]);
  const byItem = new Map();
  for (const record of generationReport.excludedItems ?? []) {
    if (record.reason !== "not combat equipment") {
      continue;
    }
    const mod = record.id.includes("/") ? record.id.slice(0, record.id.indexOf("/")) : "";
    if (!contentMods.has(mod)) {
      continue;
    }
    const existing = byItem.get(record.id) ?? {
      item: record.id,
      displayName: itemById.get(record.id)?.name ?? record.id,
      stageIds: new Set()
    };
    if (record.stage) {
      existing.stageIds.add(record.stage);
    }
    byItem.set(record.id, existing);
  }
  const items = [...byItem.values()]
    .map(item => ({
      item: item.item,
      displayName: item.displayName,
      stageIds: [...item.stageIds]
    }))
    .sort((left, right) => left.item.localeCompare(right.item));
  return {
    format: "ProgressionJournalExcludedNoncombatReport",
    version: 1,
    targetMod: snapshot.targetMod ?? support.targetMod,
    generatedAtUtc: new Date().toISOString(),
    snapshotGeneratedAtUtc: snapshot.generatedAtUtc ?? "",
    contentMods: [...contentMods].sort(),
    count: items.length,
    items
  };
}

function validateSupport(support, directoryName) {
  assert(support.format === "ProgressionJournalModSupport", "Invalid support.json format.");
  assert(support.version === 1, `Unsupported support.json version '${support.version}'.`);
  assert(support.targetMod === directoryName,
    `support targetMod '${support.targetMod}' must match directory '${directoryName}'.`);
  assert(support.id, "support.json requires id.");
  assert(Array.isArray(support.classes) && support.classes.length > 0,
    "support.json requires classes.");
  assert(Array.isArray(support.stages) && support.stages.length > 0,
    "support.json requires an ordered stage list.");
  assert(!hasDuplicates(support.stages.map(stage => stage.id)),
    "support.json contains duplicate stage ids.");
}

function validateSnapshot(snapshot, support) {
  assert(snapshot.format === "ProgressionJournalSnapshot", "Invalid snapshot.json format.");
  assert([4, 5, 6, 7, 8, 9, 10, 11, 12].includes(snapshot.version),
    `Unsupported snapshot.json version '${snapshot.version}'.`);
  const target = snapshot.targetMod ?? support.targetMod;
  assert(target === support.targetMod,
    `Snapshot target '${target}' does not match '${support.targetMod}'.`);
  assert(snapshot.profileId === support.id,
    `Snapshot profile '${snapshot.profileId ?? ""}' does not match '${support.id}'.`);
  const loaded = new Map((snapshot.mods ?? []).map(mod => [mod.name, mod.version ?? ""]));
  for (const required of support.requiredMods ?? []) {
    assert(loaded.has(required.name),
      `Snapshot is missing required mod '${required.name}'.`);
    if (required.version) {
      assert(versionMatches(loaded.get(required.name), required.version),
        `Snapshot has ${required.name} ${loaded.get(required.name)}, expected ${required.version}.`);
    }
  }
}

export function normalizeAgentRules(document, support) {
  const problems = [];
  const evidence = [];
  const availabilityChecks = [];
  assert(document.format === "ProgressionJournalAgentRules",
    "Invalid agent-rules.json format.");
  assert(document.version === 1,
    `Unsupported agent-rules.json version '${document.version}'.`);
  assert(!document.profileId || document.profileId === support.id,
    `Agent rules profile '${document.profileId}' does not match '${support.id}'.`);
  const stages = new Set(support.stages.map(stage => stage.id));
  const assignments = {
    format: "ProgressionJournalManualAssignments",
    version: 1,
    profileId: support.id,
    itemStages: {},
    itemStageFloors: {},
    sourceStages: {},
    stationStages: {},
    conditionStages: [],
    itemOverrides: {},
    fishingSources: {},
    worldGenSources: [],
    ignoredItems: [],
    ignoredIssues: []
  };

  for (const [index, rule] of (document.rules ?? []).entries()) {
    const label = rule.id || `rules[${index}]`;
    validateEvidence(rule, label, problems);
    evidence.push(pickEvidence(rule, label));
    if (rule.availabilityEvidence === false) {
      continue;
    }
    if (rule.stageId && !stages.has(rule.stageId)) {
      problems.push(`${label}: unknown stage '${rule.stageId}'`);
      continue;
    }
    switch (rule.kind) {
      case "item-stage":
      case "item-floor":
        {
          const items = rule.items ?? (rule.item ? [rule.item] : []);
          if (items.length === 0) problems.push(`${label}: item or items is required`);
          for (const item of items) {
            requireText(item, `${label}: item`, problems);
            if (item && rule.stageId) {
              assignments.itemStages[item] = rule.stageId;
              if (rule.kind === "item-floor") {
                assignments.itemStageFloors[item] = rule.stageId;
              }
            }
          }
        }
        break;
      case "source-stage":
        {
          const sources = rule.sources ?? (rule.source ? [rule.source] : []);
          if (sources.length === 0) problems.push(`${label}: source or sources is required`);
          for (const source of sources) {
            requireText(source, `${label}: source`, problems);
            if (source && rule.stageId) {
              if (rule.verifiedSpawnVersion !== undefined) {
                const mod = support.requiredMods?.find(entry => source.startsWith(entry.name + "/"));
                if (!mod || mod.version !== rule.verifiedSpawnVersion) {
                  problems.push(`${label}: recheck spawn evidence for ${source} against the current mod version`);
                  continue;
                }
                assignments.verifiedSpawnStages ??= {};
                assignments.verifiedSpawnStages[source] = rule.stageId;
              }
              assignments.sourceStages[source] = rule.stageId;
              availabilityChecks.push({
                id: label,
                kind: "npc-source",
                target: source,
                expectedStageId: rule.stageId
              });
            }
          }
        }
        break;
      case "station-stage":
        requireText(rule.station, `${label}: station`, problems);
        if (rule.station && rule.stageId) assignments.stationStages[rule.station] = rule.stageId;
        break;
      case "condition-stage":
        if (rule.anyConditionKeys !== undefined) {
          if (!Array.isArray(rule.anyConditionKeys) || !rule.anyConditionKeys.length
              || rule.anyConditionKeys.some(key => typeof key !== "string" || !key.trim())
              || rule.conditionKeys?.length || rule.conditionTypes?.length || rule.conditionDescriptions?.length) {
            problems.push(`${label}: anyConditionKeys requires a non-empty list of keys and no other matchers`);
            break;
          }
          // A conditionKeys array matches a complete expression. Alternatives match individual keys.
          for (const key of new Set(rule.anyConditionKeys)) {
            assignments.conditionStages.push({
              stageId: rule.stageId,
              sources: rule.sources ?? ["drop", "shop", "recipe"],
              sourceIds: rule.sourceIds ?? [],
              conditionKeys: [key]
            });
          }
          break;
        }
        assignments.conditionStages.push({
          stageId: rule.stageId,
          sources: rule.sources ?? ["drop", "shop", "recipe"],
          sourceIds: rule.sourceIds ?? [],
          conditionTypes: rule.conditionTypes ?? [],
          conditionKeys: rule.conditionKeys ?? [],
          conditionDescriptions: rule.conditionDescriptions ?? []
        });
        break;
      case "item-override":
        {
          const items = rule.items ?? (rule.item ? [rule.item] : []);
          if (items.length === 0) problems.push(`${label}: item or items is required`);
          for (const item of items) {
            requireText(item, `${label}: item`, problems);
          }
          if (!rule.override || typeof rule.override !== "object") {
            problems.push(`${label}: override object is required`);
          } else {
            for (const item of items) {
              if (item) assignments.itemOverrides[item] = rule.override;
            }
          }
        }
        break;
      case "fishing-source":
        {
          const items = rule.items ?? (rule.item ? [rule.item] : []);
          if (items.length === 0) problems.push(`${label}: item or items is required`);
          if (!Array.isArray(rule.conditions) || rule.conditions.length === 0) {
            problems.push(`${label}: conditions are required`);
          }
          for (const item of items) {
            requireText(item, `${label}: item`, problems);
            if (item && Array.isArray(rule.conditions) && rule.conditions.length > 0) {
              assignments.fishingSources[item] = [
                ...(assignments.fishingSources[item] ?? []),
                { conditions: rule.conditions }
              ];
              availabilityChecks.push({
                id: label,
                kind: "fishing",
                target: item
              });
            }
          }
        }
        break;
      case "world-source":
        {
          const items = rule.items ?? (rule.item ? [rule.item] : []);
          if (items.length === 0) problems.push(`${label}: item or items is required`);
          requireText(rule.sourceReference, `${label}: sourceReference`, problems);
          for (const item of items) {
            requireText(item, `${label}: item`, problems);
            if (!item || !rule.sourceReference) continue;
            if (rule.stageId) assignments.itemStages[item] = rule.stageId;
            assignments.worldGenSources.push({
              item,
              sourceName: rule.sourceName ?? "",
              sourceReference: rule.sourceReference,
              sourceItem: rule.sourceItem ?? "",
              dropRate: rule.dropRate ?? 1,
              stackMin: rule.stackMin ?? 1,
              stackMax: rule.stackMax ?? 1,
              showDropRate: rule.showDropRate ?? false,
              conditions: rule.conditions ?? []
            });
          }
        }
        break;
      default:
        problems.push(`${label}: unsupported kind '${rule.kind}'`);
    }
  }

  for (const [index, ignored] of (document.ignoredItems ?? []).entries()) {
    const label = ignored.id || `ignoredItems[${index}]`;
    validateEvidence(ignored, label, problems);
    const items = ignored.items ?? (ignored.item ? [ignored.item] : []);
    if (items.length === 0) problems.push(`${label}: item or items is required`);
    for (const item of items) {
      requireText(item, `${label}: item`, problems);
      if (item) assignments.ignoredItems.push(item);
    }
    evidence.push(pickEvidence(ignored, label));
  }
  for (const [index, ignored] of (document.ignoredIssues ?? []).entries()) {
    const label = ignored.id || `ignoredIssues[${index}]`;
    validateEvidence(ignored, label, problems);
    requireText(ignored.issueId, `${label}: issueId`, problems);
    if (ignored.issueId) assignments.ignoredIssues.push(ignored.issueId);
    evidence.push(pickEvidence(ignored, label));
  }

  return { assignments, availabilityChecks, evidence, problems };
}

export function applyConfirmedAvailabilityChecks(
  snapshot,
  support,
  assignments,
  checks) {
  const stageIds = support.stages.map(stage => stage.id);
  const npcAvailability = new Map(
    (snapshot.npcAvailability ?? []).map(record => [record.npc, record]));
  const shopsByNpc = new Map();
  for (const shop of snapshot.shops ?? []) {
    if (!shopsByNpc.has(shop.npc)) shopsByNpc.set(shop.npc, []);
    shopsByNpc.get(shop.npc).push(shop);
  }
  const fishing = new Set(
    (snapshot.fishing ?? [])
      .filter(record => record.targetType === "item" && record.earliestStageIndex >= 0)
      .map(record => record.target));
  const confirmed = [];
  const pending = [];
  const mismatched = [];

  for (const check of checks) {
    if (check.kind === "fishing") {
      if (fishing.has(check.target)) {
        delete assignments.fishingSources[check.target];
        confirmed.push(check);
      } else {
        pending.push(check);
      }
      continue;
    }

    const observation = npcAvailability.get(check.target);
    if (!observation?.observed || observation.earliestStageIndex < 0) {
      pending.push(check);
      continue;
    }
    if (observation.kind === "town"
        && (shopsByNpc.get(check.target) ?? []).some(shop => !shop.observed)) {
      pending.push(check);
      continue;
    }

    const actualStageIndex = resolveSnapshotStageIndex(
      observation,
      support.stages,
      `availability check ${check.id}`);
    const actualStageId = stageIds[actualStageIndex] ?? "";
    if (actualStageId !== check.expectedStageId) {
      mismatched.push({ ...check, actualStageId });
      continue;
    }

    delete assignments.sourceStages[check.target];
    confirmed.push({ ...check, actualStageId });
  }

  return {
    confirmed: confirmed.length,
    pending: pending.length + mismatched.length,
    mismatched: mismatched.length,
    confirmedRules: confirmed,
    pendingRules: [...pending, ...mismatched]
  };
}

function compareProfileStages(legacyProfile, automaticProfile) {
  const collect = profile => new Map(
    [...(profile.entries ?? []), ...(profile.combatBuffs ?? [])]
      .flatMap(entry => (entry.itemGroups ?? []).flat().map(item => [
        `${item.mod}/${item.item}`,
        entry.evaluations?.[0]?.stageId ?? entry.stageId ?? ""
      ])));
  const legacyStages = collect(legacyProfile);
  const automaticStages = collect(automaticProfile);
  const moved = [];
  for (const [item, expectedStageId] of legacyStages) {
    const actualStageId = automaticStages.get(item);
    if (actualStageId !== expectedStageId) {
      moved.push({ item, expectedStageId, actualStageId: actualStageId ?? "" });
    }
  }
  if (moved.length > 0) {
    throw new Error(
      "Removing confirmed legacy availability moved generated items:\n- "
      + moved.map(value =>
        `${value.item}: '${value.expectedStageId}' -> '${value.actualStageId || "missing"}'`)
        .join("\n- "));
  }
  return { compared: legacyStages.size, moved: 0 };
}

function validateEvidence(value, label, problems) {
  requireText(value.sourceUrl, `${label}: sourceUrl`, problems);
  if (value.sourceUrl) {
    try {
      const url = new URL(value.sourceUrl);
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        problems.push(`${label}: sourceUrl must use http or https`);
      }
    } catch {
      problems.push(`${label}: sourceUrl is invalid`);
    }
  }
  requireText(value.sourceVersion, `${label}: sourceVersion`, problems);
  requireText(value.reason, `${label}: reason`, problems);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value.checkedAt ?? "")) {
    problems.push(`${label}: checkedAt must be YYYY-MM-DD`);
  }
}

function pickEvidence(value, id) {
  return {
    id,
    sourceUrl: value.sourceUrl,
    sourceVersion: value.sourceVersion,
    checkedAt: value.checkedAt,
    reason: value.reason
  };
}

function auditProfile(
  profile,
  generationReport,
  support,
  snapshot,
  manualAssignments = null) {
  const errors = [];
  const warnings = [];
  const stageIds = new Set(profile.stages.map(stage => stage.id));
  const allowedMods = new Set(["Terraria", ...(support.contentMods ?? [support.targetMod])]);
  validateLocalized(profile.name, "profile name", errors);
  if (hasDuplicates(profile.stages.map(stage => stage.id))) errors.push("duplicate stage id");
  if (hasDuplicates(profile.entries.map(entry => entry.key))) errors.push("duplicate entry key");
  for (const stage of profile.stages) {
    validateLocalized(stage.name, `stage '${stage.id}' name`, errors);
  }
  for (const entry of profile.entries) {
    for (const evaluation of entry.evaluations ?? []) {
      if (!stageIds.has(evaluation.stageId)) {
        errors.push(`entry '${entry.key}' uses unknown stage '${evaluation.stageId}'`);
      }
    }
  }
  for (const [item, acquisition] of Object.entries(generationReport.paths ?? {})) {
    const foreign = [...(acquisition.via ?? "").matchAll(
      /([A-Za-z0-9_]+)\/[A-Za-z0-9_]+/g)]
      .map(match => match[1])
      .filter(mod => !allowedMods.has(mod));
    if (foreign.length > 0) {
      errors.push(`${item} has foreign acquisition path through ${[...new Set(foreign)].join(", ")}`);
    }
  }
  if ((generationReport.staleRules ?? []).length > 0) {
    warnings.push(`${generationReport.staleRules.length} support or agent references are stale`);
  }
  if ((generationReport.wikiAvailabilityCorrections ?? []).length > 0) {
    warnings.push(
      `${generationReport.wikiAvailabilityCorrections.length} recommendations precede proven availability and were suppressed`);
  }
  if ((generationReport.profileItemSourceGaps ?? []).length > 0) {
    warnings.push(
      `${generationReport.profileItemSourceGaps.length} profile items have no acquisition source data`);
  }
  const contentMods = new Set(snapshot.contentMods ?? support.contentMods ?? [support.targetMod]);
  for (const item of snapshot.items ?? []) {
    const mod = item.id.split("/", 1)[0];
    if (mod !== "Terraria" && !contentMods.has(mod)) {
      errors.push(`snapshot contains foreign item '${item.id}'`);
      break;
    }
  }
  const sourceCoverage = auditRuntimeSourceCoverage(
    snapshot,
    applyVanillaSourceCatalog(support, snapshot),
    manualAssignments);
  errors.push(...sourceCoverage.errors);
  const probeFailures = snapshot.npcSpawnProbe?.failures ?? [];
  if (probeFailures.length > 0) {
    warnings.push(`${probeFailures.length} NPC runtime probe operations failed`);
  }
  if (sourceCoverage.uncovered.length > 0) {
    warnings.push(
      `${sourceCoverage.uncovered.length} NPC drop or shop sources have neither a runtime observation nor an assigned stage`);
  }
  return { errors, warnings, sourceCoverage };
}

export function auditRuntimeSourceCoverage(
  snapshot,
  manifest,
  manualAssignments = null) {
  const errors = [];
  const npcIds = new Set((snapshot.npcs ?? []).map(npc => npc.id));
  const itemIds = new Set((snapshot.items ?? []).map(item => item.id));
  const availability = new Map();
  for (const record of snapshot.npcAvailability ?? []) {
    if (!npcIds.has(record.npc)) {
      errors.push(`NPC availability references unknown NPC '${record.npc}'`);
    }
    if (availability.has(record.npc)) {
      errors.push(`duplicate NPC availability for '${record.npc}'`);
    }
    availability.set(record.npc, record);
  }
  for (const npc of npcIds) {
    if (!availability.has(npc)) {
      errors.push(`missing NPC availability for '${npc}'`);
    }
  }
  const spawnRecords = [...availability.values()].filter(record => record.kind === "spawn");
  const townRecords = [...availability.values()].filter(record => record.kind === "town");
  const observedSpawnCount = spawnRecords.filter(record => record.observed === true).length;
  const observedTownCount = townRecords.filter(record => record.observed === true).length;
  if (spawnRecords.length > 0 && observedSpawnCount === 0) {
    errors.push(
      `ordinary NPC runtime probe produced 0 observations out of ${spawnRecords.length}; `
      + "rerun /pjexport and inspect npcSpawnProbe.failures");
  }

  const declaredDrops = new Set(
    (manifest.stages ?? []).flatMap(stage => [
      ...(stage.dropSources ?? []),
      ...(stage.enemies ?? [])
    ]));
  const declaredContainers = new Set(
    (manifest.stages ?? []).flatMap(stage => stage.containers ?? []));
  const declaredShops = new Set(
    (manifest.stages ?? []).flatMap(stage => stage.shops ?? []));
  for (const event of manifest.events ?? []) {
    for (const source of [
      ...(event.dropSources ?? []),
      ...(event.enemies ?? []),
      ...(event.shops ?? [])
    ]) {
      declaredDrops.add(source);
    }
    for (const shop of event.shops ?? []) {
      declaredShops.add(shop);
    }
    for (const container of event.containers ?? []) {
      declaredContainers.add(container);
    }
  }
  for (const source of Object.keys(manifest.sourceStageFloors ?? {})) {
    declaredDrops.add(source);
    declaredShops.add(source);
  }
  for (const source of Object.keys(manualAssignments?.sourceStages ?? {})) {
    declaredDrops.add(source);
    declaredShops.add(source);
  }
  const declaredNpcSources = new Set([...declaredDrops, ...declaredShops]);

  const sourceKinds = new Map();
  const addSource = (source, kind) => {
    const kinds = sourceKinds.get(source) ?? new Set();
    kinds.add(kind);
    sourceKinds.set(source, kinds);
  };
  for (const drop of snapshot.drops ?? []) {
    if (!itemIds.has(drop.item)) {
      errors.push(`drop references unknown item '${drop.item}'`);
    }
    if (drop.sourceType === "npc") {
      if (!npcIds.has(drop.source)) {
        errors.push(`drop references unknown NPC '${drop.source}'`);
      }
      addSource(drop.source, "drop");
    } else if (["container", "world-container"].includes(drop.sourceType)
        && !itemIds.has(drop.source)
        && !declaredContainers.has(drop.source)) {
      errors.push(`container drop references unknown item '${drop.source}'`);
    }
  }
  for (const shop of snapshot.shops ?? []) {
    if (!npcIds.has(shop.npc)) {
      errors.push(`shop references unknown NPC '${shop.npc}'`);
    }
    if (!itemIds.has(shop.item)) {
      errors.push(`shop references unknown item '${shop.item}'`);
    }
    addSource(shop.npc, "shop");
  }
  for (const catchRecord of snapshot.fishing ?? []) {
    const known = catchRecord.targetType === "npc"
      ? npcIds.has(catchRecord.target)
      : catchRecord.targetType === "item" && itemIds.has(catchRecord.target);
    if (!known) {
      errors.push(
        `fishing references unknown ${catchRecord.targetType} '${catchRecord.target}'`);
    }
  }
  for (const transform of snapshot.shimmerTransforms ?? []) {
    if (!itemIds.has(transform.input)) {
      errors.push(`shimmer transform references unknown input item '${transform.input}'`);
    }
    if (!itemIds.has(transform.output)) {
      errors.push(`shimmer transform references unknown output item '${transform.output}'`);
    }
  }

  const observed = [];
  const declared = [];
  const uncovered = [];
  for (const [source, kinds] of sourceKinds) {
    const record = availability.get(source);
    const runtimeCovered = record?.observed === true;
    const assigned = declaredNpcSources.has(source);
    const result = {
      source,
      kinds: [...kinds].sort(),
      availabilityKind: record?.kind ?? "",
      earliestStageIndex: record?.earliestStageIndex ?? -1
    };
    if (runtimeCovered) observed.push(result);
    else if (assigned) declared.push(result);
    else uncovered.push(result);
  }
  const sortSources = values => values.sort((left, right) =>
    left.source.localeCompare(right.source));
  return {
    npcCount: npcIds.size,
    availabilityCount: availability.size,
    spawnCount: spawnRecords.length,
    observedSpawnCount,
    townCount: townRecords.length,
    observedTownCount,
    fishingCount: (snapshot.fishing ?? []).length,
    shimmerTransformCount: (snapshot.shimmerTransforms ?? []).length,
    dropSourceCount: new Set(
      (snapshot.drops ?? [])
        .filter(drop => drop.sourceType === "npc")
        .map(drop => drop.source)).size,
    shopSourceCount: new Set(
      (snapshot.shops ?? []).map(shop => shop.npc)).size,
    globalDropCount: (snapshot.drops ?? [])
      .filter(drop => drop.sourceType === "global").length,
    observed: sortSources(observed),
    declared: sortSources(declared),
    uncovered: sortSources(uncovered),
    errors: [...new Set(errors)].sort()
  };
}

function validateLocalized(value, label, errors) {
  if (!value?.["en-US"] || !value?.["ru-RU"]) {
    errors.push(`${label} requires en-US and ru-RU`);
  }
}

function readRequiredJson(directory, name) {
  const file = path.join(directory, name);
  if (!fs.existsSync(file)) throw new Error(`Missing ${name}.`);
  return readJson(file);
}

function readOptionalJson(directory, name, fallback) {
  const file = path.join(directory, name);
  return fs.existsSync(file) ? readJson(file) : fallback;
}

function emptyAgentRules(profileId) {
  return {
    format: "ProgressionJournalAgentRules",
    version: 1,
    profileId,
    rules: [],
    ignoredItems: [],
    ignoredIssues: []
  };
}

function versionMatches(actual, expected) {
  return actual === expected || actual.startsWith(`${expected}.`) || expected.startsWith(`${actual}.`);
}

function hasDuplicates(values) {
  return new Set(values.map(value => value.toLowerCase())).size !== values.length;
}

function requireText(value, label, problems) {
  if (typeof value !== "string" || value.trim().length === 0) {
    problems.push(`${label} is required`);
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
