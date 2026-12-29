namespace ProgressionJournal.Data.Repositories;

public static partial class JournalRepository
{
    private static JournalEntry Entry(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        JournalItemGroup itemGroup,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(key, category, classes, [itemGroup], evaluations);
    }

    private static JournalEntry EventEntry(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        JournalEventCategory eventCategory,
        JournalItemGroup itemGroup,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(key, category, classes, [itemGroup], evaluations, eventCategory);
    }

    private static JournalEntry SupportEntry(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        JournalItemGroup itemGroup,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(key, category, classes, [itemGroup], evaluations, isSupportWeapon: true);
    }

    private static JournalEntry EventSupportEntry(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        JournalEventCategory eventCategory,
        JournalItemGroup itemGroup,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(key, category, classes, [itemGroup], evaluations, eventCategory, true);
    }

    private static JournalEntry Entry(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        int itemId,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(key, category, classes, [itemId], evaluations);
    }

    private static JournalEntry FishingEntry(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        int itemId,
        JournalFishingSource fishingSource,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(
            key,
            category,
            JournalClassIds.FromLegacyFlags(classes),
            [Group(itemId)],
            evaluations,
            fishingSources: [fishingSource]);
    }

    private static JournalEntry EventEntry(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        JournalEventCategory eventCategory,
        int itemId,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(key, category, classes, [itemId], evaluations, eventCategory);
    }

    private static JournalEntry FishingEventEntry(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        JournalEventCategory eventCategory,
        int itemId,
        JournalFishingSource fishingSource,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(
            key,
            category,
            JournalClassIds.FromLegacyFlags(classes),
            [Group(itemId)],
            evaluations,
            eventCategory,
            fishingSources: [fishingSource]);
    }

    private static JournalEntry SupportEntry(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        int itemId,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(key, category, classes, [itemId], evaluations, isSupportWeapon: true);
    }

    private static JournalEntry EventSupportEntry(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        JournalEventCategory eventCategory,
        int itemId,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(key, category, classes, [itemId], evaluations, eventCategory, true);
    }

    private static JournalEntry Set(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        JournalItemGroup firstGroup,
        JournalItemGroup secondGroup,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(
            key,
            category,
            classes,
            [firstGroup, secondGroup],
            evaluations,
            true);
    }

    private static JournalEntry Set(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        JournalItemGroup firstGroup,
        JournalItemGroup secondGroup,
        JournalItemGroup thirdGroup,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(
            key,
            category,
            classes,
            [firstGroup, secondGroup, thirdGroup],
            evaluations,
            true);
    }

    private static JournalEntry EventSet(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        JournalEventCategory eventCategory,
        JournalItemGroup firstGroup,
        JournalItemGroup secondGroup,
        JournalItemGroup thirdGroup,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(
            key,
            category,
            classes,
            [firstGroup, secondGroup, thirdGroup],
            evaluations,
            true,
            eventCategory);
    }

    private static JournalEntry Set(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        int firstItemId,
        int secondItemId,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(
            key,
            category,
            classes,
            [firstItemId, secondItemId],
            evaluations,
            true);
    }

    private static JournalEntry Set(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        int firstItemId,
        int secondItemId,
        int thirdItemId,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(
            key,
            category,
            classes,
            [firstItemId, secondItemId, thirdItemId],
            evaluations,
            true);
    }

    private static JournalEntry EventSet(
        string key,
        JournalItemCategory category,
        CombatClass classes,
        JournalEventCategory eventCategory,
        int firstItemId,
        int secondItemId,
        int thirdItemId,
        params StageEvaluation[] evaluations)
    {
        return new JournalEntry(
            key,
            category,
            classes,
            [firstItemId, secondItemId, thirdItemId],
            evaluations,
            true,
            eventCategory);
    }

    private static StageEvaluation Eval(ProgressionStageId stageId, RecommendationTier tier)
    {
        return new StageEvaluation(stageId, tier);
    }

    private static JournalItemGroup Group(params int[] itemIds)
    {
        return new JournalItemGroup(itemIds);
    }

    private static JournalItemGroup NamedBuffGroup(string displayNameLocalizationKey, int displayBuffId, params int[] itemIds)
    {
        return new JournalItemGroup(itemIds, displayNameLocalizationKey, displayBuffId);
    }

    private static JournalFishingSource FishingSource(params JournalLocalizedText[] conditions) =>
        JournalFishingSource.FromConditions(conditions);

    private static JournalLocalizedText FishingLiquid(string liquidLocalizationKey)
    {
        return JournalLocalizedText.FromKey(
            "Mods.ProgressionJournal.UI.FishingLiquidCondition",
            JournalLocalizedText.FromKey($"Mods.ProgressionJournal.UI.{liquidLocalizationKey}"));
    }

    private static JournalLocalizedText FishingBiome(string biomeLocalizationKey)
    {
        return JournalLocalizedText.FromKey(
            "Mods.ProgressionJournal.UI.FishingBiomeCondition",
            JournalLocalizedText.FromKey(biomeLocalizationKey));
    }

    private static JournalLocalizedText FishingBiomeDefault() =>
        FishingBiome("Mods.ProgressionJournal.UI.FishingBiomeDefault");

    private static JournalLocalizedText FishingDepth(params string[] depthLocalizationKeys)
    {
        return JournalLocalizedText.FromKey(
            "Mods.ProgressionJournal.UI.FishingDepthCondition",
            JournalLocalizedText.Join(depthLocalizationKeys.Select(static key => JournalLocalizedText.FromKey(key))));
    }

    private static JournalLocalizedText FishingProgression(ProgressionStageId stageId)
    {
        return JournalLocalizedText.FromKey(
            "Mods.ProgressionJournal.UI.FishingProgressionCondition",
            JournalLocalizedText.FromKey(ProgressionStageCatalog.Get(stageId).LocalizationKey));
    }
}

